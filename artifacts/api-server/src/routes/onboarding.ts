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
import { eq, and } from "drizzle-orm";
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
  fetchWebsiteText,
  fetchWebsiteProfile,
  prefillAnswersFromWebsite,
  suggestPositionsFromWebsite,
} from "../lib/onboardingAI";
import { ingestArticle, ingestPlaybook } from "../lib/knowledgeIngest";

const router: IRouter = Router();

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
    website: row.website,
    logoUrl: row.logoUrl,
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
  const website = (body.website ?? "").trim();

  await loadOrCreate(organizationId);

  const basics = { industry, companyName, size };

  let questions: OnboardingQuestion[];
  try {
    questions = await generateQuestionnaire(basics);
  } catch (err) {
    console.error("onboarding basics generation failed", err);
    res.status(502).json({ error: "Could not generate questions. Try again." });
    return;
  }

  // If a website was provided, use it to pre-fill answers and suggest positions.
  // Any failure here is non-fatal; the owner just fills things in manually.
  let answers: Record<string, string> = {};
  let positions: OnboardingPosition[] = [];
  let logoUrl = "";
  if (website) {
    try {
      const { text: siteText, logoUrl: siteLogo } =
        await fetchWebsiteProfile(website);
      logoUrl = siteLogo;
      if (siteText) {
        const [draftAnswers, suggested] = await Promise.all([
          prefillAnswersFromWebsite(basics, siteText, questions),
          suggestPositionsFromWebsite(basics, siteText),
        ]);
        answers = draftAnswers;
        positions = suggested.map((title) => ({ id: newId("pos"), title }));
      }
    } catch (err) {
      console.error("onboarding website pre-fill failed (non-fatal)", err);
    }
  }

  const [row] = await db
    .update(onboardingTable)
    .set({
      industry,
      companyName,
      size,
      website,
      logoUrl,
      questions,
      answers,
      positions,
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

  const basics = {
    industry: current.industry,
    companyName: current.companyName,
    size: current.size,
  };

  let roleQuestions: Record<string, OnboardingQuestion[]>;
  try {
    roleQuestions = await generateRoleQuestions(basics, positions);
  } catch (err) {
    console.error("onboarding role-question generation failed", err);
    res
      .status(502)
      .json({ error: "Could not generate role questions. Try again." });
    return;
  }

  // Pre-fill role answers from the website (re-fetched here). Non-fatal.
  let roleAnswers: Record<string, string> = {};
  if (current.website) {
    try {
      const siteText = await fetchWebsiteText(current.website);
      if (siteText) {
        const allRoleQuestions = Object.values(roleQuestions).flat();
        roleAnswers = await prefillAnswersFromWebsite(
          basics,
          siteText,
          allRoleQuestions,
        );
      }
    } catch (err) {
      console.error("onboarding role pre-fill failed (non-fatal)", err);
    }
  }

  const [row] = await db
    .update(onboardingTable)
    .set({
      answers: body.answers,
      positions,
      roleQuestions,
      roleAnswers,
      step: 3,
      updatedAt: new Date(),
    })
    .where(eq(onboardingTable.organizationId, organizationId))
    .returning();
  res.json(serialize(row!, "in_progress"));
});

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
          // Keep an existing logo if one was already set (e.g. uploaded), else
          // fall back to the logo auto-detected from the website.
          logoUrl: existingCompany.logoUrl || current.logoUrl,
        })
        .where(eq(companyTable.organizationId, organizationId));
    } else {
      await tx.insert(companyTable).values({
        organizationId,
        name: orgName,
        mission: profile.company.mission,
        vision: profile.company.vision,
        targetMarket: profile.company.targetMarket,
        logoUrl: current.logoUrl,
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

    // Ingest generated articles + every playbook into the knowledge base so
    // the assistant can cite them.
    for (const a of articles) {
      await ingestArticle(tx, organizationId, {
        title: a.title,
        source: a.source,
        category: a.category,
        groupKey: a.groupKey,
        summary: a.summary,
        body: a.body,
      });
    }
    for (const p of playbooks) {
      const [row] = await tx
        .insert(playbooksTable)
        .values({
          organizationId,
          title: p.title,
          category: p.category,
          description: p.description,
          steps: p.steps,
          owner: p.owner,
          groupKey: p.groupKey,
          updatedAt: new Date(),
        })
        .returning();
      if (!row) continue;
      const articleId = await ingestPlaybook(tx, organizationId, {
        title: p.title,
        category: p.category,
        description: p.description,
        steps: p.steps,
        groupKey: p.groupKey,
      });
      if (articleId !== null) {
        await tx
          .update(playbooksTable)
          .set({ knowledgeArticleId: articleId })
          .where(
            and(
              eq(playbooksTable.id, row.id),
              eq(playbooksTable.organizationId, organizationId),
            ),
          );
      }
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
