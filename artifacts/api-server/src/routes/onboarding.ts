import { Router, type IRouter, type Response } from "express";
import {
  db,
  onboardingTable,
  organizationsTable,
  companyTable,
  valuesTable,
  meetingsTable,
  rolesTable,
  playbooksTable,
  knowledgeArticlesTable,
  knowledgeChunksTable,
  type Onboarding,
  type OnboardingQuestion,
  type OnboardingPosition,
} from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  SubmitOnboardingBasicsBody,
  SubmitOnboardingPositionsBody,
  GenerateOnboardingBody,
} from "@workspace/api-zod";
import { getOrg } from "../middlewares/tenancy";
import {
  generateQuestionnaire,
  generateRoleQuestions,
  generateProfile,
  generateRoles,
  generatePlaybooks,
  generateArticles,
  buildAnswerContext,
  type GeneratedPlaybook,
  type GeneratedArticle,
} from "../lib/onboardingAI";

const router: IRouter = Router();

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

function newId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

function serialize(row: Onboarding, status: string) {
  return {
    status,
    step: row.step,
    industry: row.industry,
    companyName: row.companyName,
    size: row.size,
    questions: row.questions,
    answers: row.answers,
    positions: row.positions,
    roleQuestions: row.roleQuestions,
    roleAnswers: row.roleAnswers,
  };
}

/** Loads (or lazily creates) the onboarding row for an organization. */
async function loadOrCreate(organizationId: number): Promise<Onboarding> {
  const [existing] = await db
    .select()
    .from(onboardingTable)
    .where(eq(onboardingTable.organizationId, organizationId));
  if (existing) return existing;
  const [created] = await db
    .insert(onboardingTable)
    .values({ organizationId })
    .onConflictDoNothing({ target: onboardingTable.organizationId })
    .returning();
  if (created) return created;
  const [row] = await db
    .select()
    .from(onboardingTable)
    .where(eq(onboardingTable.organizationId, organizationId));
  return row!;
}

async function setOrgStatus(organizationId: number, status: string) {
  await db
    .update(organizationsTable)
    .set({ onboardingStatus: status })
    .where(eq(organizationsTable.id, organizationId));
}

function requireOwner(role: string, res: Response): boolean {
  if (role !== "owner") {
    res
      .status(403)
      .json({ error: "Only the organization owner can run onboarding." });
    return false;
  }
  return true;
}

router.get("/onboarding", async (req, res) => {
  const { organizationId, organization } = getOrg(req);
  const row = await loadOrCreate(organizationId);
  res.json(serialize(row, organization.onboardingStatus));
});

router.post("/onboarding/basics", async (req, res) => {
  const { organizationId, role } = getOrg(req);
  if (!requireOwner(role, res)) return;
  const body = SubmitOnboardingBasicsBody.parse(req.body);
  const industry = body.industry.trim();
  const companyName = (body.companyName ?? "").trim();
  const size = (body.size ?? "").trim();

  await loadOrCreate(organizationId);

  let questions: OnboardingQuestion[];
  try {
    questions = await generateQuestionnaire({ industry, companyName, size });
  } catch (err) {
    console.error("onboarding basics generation failed", err);
    res.status(502).json({ error: "Could not generate questions. Try again." });
    return;
  }

  const [row] = await db
    .update(onboardingTable)
    .set({
      industry,
      companyName,
      size,
      questions,
      step: 2,
      updatedAt: new Date(),
    })
    .where(eq(onboardingTable.organizationId, organizationId))
    .returning();
  await setOrgStatus(organizationId, "in_progress");
  res.json(serialize(row!, "in_progress"));
});

router.post("/onboarding/positions", async (req, res) => {
  const { organizationId, role } = getOrg(req);
  if (!requireOwner(role, res)) return;
  const body = SubmitOnboardingPositionsBody.parse(req.body);

  const current = await loadOrCreate(organizationId);
  const positions: OnboardingPosition[] = body.positions
    .map((title) => title.trim())
    .filter((title) => title.length > 0)
    .map((title) => ({ id: newId("pos"), title }));

  if (positions.length === 0) {
    res.status(400).json({ error: "List at least one position." });
    return;
  }

  let roleQuestions: Record<string, OnboardingQuestion[]>;
  try {
    roleQuestions = await generateRoleQuestions(
      {
        industry: current.industry,
        companyName: current.companyName,
        size: current.size,
      },
      positions,
    );
  } catch (err) {
    console.error("onboarding role-question generation failed", err);
    res
      .status(502)
      .json({ error: "Could not generate role questions. Try again." });
    return;
  }

  const [row] = await db
    .update(onboardingTable)
    .set({
      answers: body.answers,
      positions,
      roleQuestions,
      step: 3,
      updatedAt: new Date(),
    })
    .where(eq(onboardingTable.organizationId, organizationId))
    .returning();
  res.json(serialize(row!, "in_progress"));
});

// Splits article body text into reasonably sized chunks for the knowledge base.
function chunkBody(body: string): { heading: string; content: string }[] {
  const paragraphs = body
    .split(/\n{2,}/)
    .map((p) => p.replace(/\s+\n/g, "\n").trim())
    .filter((p) => p.length >= 20);
  const chunks: { heading: string; content: string }[] = [];
  let buf = "";
  for (const p of paragraphs) {
    if ((buf + "\n\n" + p).length > 1200 && buf) {
      chunks.push({ heading: "", content: buf.trim() });
      buf = p;
    } else {
      buf = buf ? `${buf}\n\n${p}` : p;
    }
  }
  if (buf.trim().length >= 20) chunks.push({ heading: "", content: buf.trim() });
  return chunks;
}

function playbookBody(p: GeneratedPlaybook): string {
  const steps = p.steps.map((s, i) => `${i + 1}. ${s}`).join("\n");
  return `${p.description}\n\nSteps:\n${steps}`.trim();
}

async function ingestArticle(
  tx: Tx,
  organizationId: number,
  article: GeneratedArticle,
  chunks: { heading: string; content: string }[],
) {
  const [created] = await tx
    .insert(knowledgeArticlesTable)
    .values({
      organizationId,
      title: article.title,
      source: article.source,
      category: article.category,
      groupKey: article.groupKey,
      summary: article.summary,
      body: article.body,
    })
    .returning();
  if (created && chunks.length) {
    await tx.insert(knowledgeChunksTable).values(
      chunks.map((c, i) => ({
        organizationId,
        articleId: created.id,
        heading: c.heading,
        content: c.content,
        ordinal: i,
      })),
    );
  }
}

router.post("/onboarding/generate", async (req, res) => {
  const { organizationId, role } = getOrg(req);
  if (!requireOwner(role, res)) return;
  const body = GenerateOnboardingBody.parse(req.body);

  // Re-run guard: once onboarding is complete the org owns editable content;
  // regenerating would clobber it. The wizard is also gated away in that case.
  const { organization } = getOrg(req);
  if (organization.onboardingStatus === "complete") {
    res
      .status(409)
      .json({ error: "Onboarding is already complete for this organization." });
    return;
  }

  const current = await loadOrCreate(organizationId);

  // Persist role answers immediately so progress is never lost.
  await db
    .update(onboardingTable)
    .set({ roleAnswers: body.roleAnswers, updatedAt: new Date() })
    .where(eq(onboardingTable.organizationId, organizationId));

  const context = buildAnswerContext({
    basics: {
      industry: current.industry,
      companyName: current.companyName,
      size: current.size,
    },
    questions: current.questions,
    answers: current.answers,
    positions: current.positions,
    roleQuestions: current.roleQuestions,
    roleAnswers: body.roleAnswers,
  });

  let profile, roles, playbooks, articles;
  try {
    [profile, roles, playbooks, articles] = await Promise.all([
      generateProfile(context),
      generateRoles(context),
      generatePlaybooks(context),
      generateArticles(context),
    ]);
  } catch (err) {
    console.error("onboarding content generation failed", err);
    res
      .status(502)
      .json({ error: "Content generation failed. Please try again." });
    return;
  }

  const orgName =
    profile.company.name.trim() ||
    current.companyName.trim() ||
    "My Company";

  // All writes happen atomically. Prior onboarding-generated artifacts are
  // cleared first so re-runs (double-click, retry after timeout, partial
  // failure while still in_progress) never accumulate duplicates.
  await db.transaction(async (tx) => {
    await tx
      .delete(knowledgeChunksTable)
      .where(eq(knowledgeChunksTable.organizationId, organizationId));
    await tx
      .delete(knowledgeArticlesTable)
      .where(eq(knowledgeArticlesTable.organizationId, organizationId));
    await tx
      .delete(playbooksTable)
      .where(eq(playbooksTable.organizationId, organizationId));
    await tx
      .delete(rolesTable)
      .where(eq(rolesTable.organizationId, organizationId));
    await tx
      .delete(meetingsTable)
      .where(eq(meetingsTable.organizationId, organizationId));
    await tx
      .delete(valuesTable)
      .where(eq(valuesTable.organizationId, organizationId));

    // Company profile (one row per org).
    const [existingCompany] = await tx
      .select()
      .from(companyTable)
      .where(eq(companyTable.organizationId, organizationId));
    if (existingCompany) {
      await tx
        .update(companyTable)
        .set({
          name: orgName,
          mission: profile.company.mission,
          vision: profile.company.vision,
          targetMarket: profile.company.targetMarket,
        })
        .where(eq(companyTable.organizationId, organizationId));
    } else {
      await tx.insert(companyTable).values({
        organizationId,
        name: orgName,
        mission: profile.company.mission,
        vision: profile.company.vision,
        targetMarket: profile.company.targetMarket,
      });
    }
    await tx
      .update(organizationsTable)
      .set({ name: orgName })
      .where(eq(organizationsTable.id, organizationId));

    if (profile.values.length) {
      await tx.insert(valuesTable).values(
        profile.values.map((v) => ({
          organizationId,
          title: v.title,
          description: v.description,
        })),
      );
    }

    if (profile.meetings.length) {
      await tx.insert(meetingsTable).values(
        profile.meetings.map((m) => ({
          organizationId,
          title: m.title,
          cadence: m.cadence,
          agenda: m.agenda,
          owner: m.owner,
          groupKey: m.groupKey,
        })),
      );
    }

    if (roles.length) {
      await tx.insert(rolesTable).values(
        roles.map((r) => ({
          organizationId,
          title: r.title,
          holder: r.holder,
          department: r.department,
          reportsTo: r.reportsTo,
          responsibilities: r.responsibilities,
          kpis: r.kpis,
          groupKey: r.groupKey,
        })),
      );
    }

    if (playbooks.length) {
      await tx.insert(playbooksTable).values(
        playbooks.map((p) => ({
          organizationId,
          title: p.title,
          category: p.category,
          description: p.description,
          steps: p.steps,
          owner: p.owner,
          groupKey: p.groupKey,
          updatedAt: new Date(),
        })),
      );
    }

    // Ingest generated articles + every playbook into the knowledge base so
    // the assistant can cite them.
    for (const a of articles) {
      await ingestArticle(tx, organizationId, a, chunkBody(a.body));
    }
    for (const p of playbooks) {
      const body = playbookBody(p);
      await ingestArticle(
        tx,
        organizationId,
        {
          title: p.title,
          source: "Playbook",
          category: p.category,
          groupKey: p.groupKey,
          summary: p.description,
          body,
        },
        chunkBody(body),
      );
    }

    await tx
      .update(onboardingTable)
      .set({ step: 4, updatedAt: new Date() })
      .where(eq(onboardingTable.organizationId, organizationId));
    await tx
      .update(organizationsTable)
      .set({ onboardingStatus: "complete" })
      .where(eq(organizationsTable.id, organizationId));
  });

  res.json({
    status: "complete",
    counts: {
      roles: roles.length,
      playbooks: playbooks.length,
      meetings: profile.meetings.length,
      values: profile.values.length,
      articles: articles.length + playbooks.length,
    },
  });
});

export default router;
