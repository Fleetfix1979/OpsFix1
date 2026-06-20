import fs from "node:fs";
import path from "node:path";
import {
  db,
  pool,
  knowledgeArticlesTable,
  knowledgeChunksTable,
  organizationsTable,
  playbooksTable,
} from "@workspace/db";
import { and, eq } from "drizzle-orm";

const ORG_DOMAIN = "obryanautorepair.com";

const ASSETS = path.resolve(process.cwd(), "../attached_assets");

type Source = {
  file: string;
  title: string;
  source: string;
  category: string;
  groupKey: string | null;
  summary: string;
};

const SOURCES: Source[] = [
  {
    file: "SOP_PLAYBOOK_-_OPERATIONAL_GUIDELINE_(2)_1781965011329.pdf",
    title: "Company SOP & Operational Guidelines",
    source: "Master SOP Playbook",
    category: "Company-Wide",
    groupKey: null,
    summary:
      "The master operational guideline covering company-wide standards, the tech stack, daily workflow, and the rules every O'Bryan team member follows.",
  },
  {
    file: "managers_full_playbook_1781973088668.pdf",
    title: "Managers Operations Playbook",
    source: "Managers Playbook",
    category: "Management",
    groupKey: "management",
    summary:
      "Front-of-house and parts leadership standards: Store Manager, Service Manager, and Parts Manager duties, financial targets, emergency blueprints, and legal procedures.",
  },
  {
    file: "parts_standards_1781971596227.pdf",
    title: "Parts Manager Standards",
    source: "Parts Manager Standards",
    category: "Management",
    groupKey: "management",
    summary:
      "Sourcing arbitrage, margin protection, the sub-$30 matrix, Effective Labor Rate protection, Gross Profit Per Hour, and warranty-tier sourcing for the Parts Manager.",
  },
  {
    file: "Pasted-Here-is-the-expanded-and-finalized-O-Bryan-Solutions-Ma_1781970785183.txt",
    title: "Technician Master Operational Playbook",
    source: "Technician Playbook",
    category: "Technicians",
    groupKey: "technicians",
    summary:
      "The technician's full playbook: board discipline, self-estimating and the 3Cs protocol, repair priority levels, research stack (ProDemand, Identifix, JPRO, Cummins Insite), and testing discipline.",
  },
  {
    file: "Pasted-6-Outside-Sales-Commercial-Fleet-Framework-CrimpFix-Sol_1781972224227.txt",
    title: "Outside Sales & Commercial Fleet Framework",
    source: "Outside Sales Framework",
    category: "Sales",
    groupKey: "sales",
    summary:
      "CrimpFix Solutions commercial fleet acquisition: target sectors, gatekeeper bypass, on-site lead activation, and the wet-torque hydraulic hose standard.",
  },
  {
    file: "Discovery,_Expectations,_Accountability_1781973022547.pdf",
    title: "Discovery, Expectations & Accountability",
    source: "Accountability Framework",
    category: "Accountability",
    groupKey: "management",
    summary:
      "The manager coaching framework for underperforming areas: Discovery (Unwilling or Untrained), Expectation Setting, and Accountability — with sign-off per area.",
  },
];

async function extractPdf(buf: Buffer): Promise<string> {
  const mod: any = await import("pdf-parse");
  const PDFParse = mod.PDFParse;
  const parser = new PDFParse({ data: new Uint8Array(buf) });
  const result = await parser.getText();
  return result?.text ?? "";
}

function cleanText(raw: string): string {
  return raw
    .replace(/\r/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\u00a0/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .split("\n")
    .map((l) => l.replace(/[ \t]{2,}/g, " ").trimEnd())
    .join("\n")
    .trim();
}

function isHeading(line: string): boolean {
  const t = line.trim();
  if (!t) return false;
  if (/^#{1,6}\s+/.test(t)) return true;
  if (t.length > 72) return false;
  if (/[.,;:?]$/.test(t)) return false;
  if (/^[-*•\d]/.test(t)) return false;
  const words = t.split(/\s+/);
  if (words.length > 9) return false;
  const letters = t.replace(/[^A-Za-z]/g, "");
  if (letters.length < 3) return false;
  const isAllCaps = t === t.toUpperCase() && /[A-Z]/.test(t);
  const isTitleish =
    words.filter((w) => /^[A-Z0-9(]/.test(w)).length >= Math.ceil(words.length * 0.6);
  return isAllCaps || isTitleish;
}

type Chunk = { heading: string; content: string };

function chunkText(text: string): Chunk[] {
  const lines = text.split("\n");
  const chunks: Chunk[] = [];
  let heading = "";
  let buf: string[] = [];

  const flush = () => {
    const content = buf.join("\n").trim();
    if (content.length >= 20) chunks.push({ heading, content });
    buf = [];
  };

  for (const line of lines) {
    if (isHeading(line)) {
      flush();
      heading = line.trim().replace(/^#{1,6}\s+/, "");
      continue;
    }
    buf.push(line);
    if (buf.join("\n").length > 1300 && line.trim() === "") flush();
  }
  flush();
  return chunks;
}

function deriveSummary(fallback: string, chunks: Chunk[]): string {
  for (const c of chunks) {
    const para = c.content.replace(/\s+/g, " ").trim();
    if (para.length > 60) return para.slice(0, 280);
  }
  return fallback;
}

async function main() {
  const [org] = await db
    .select()
    .from(organizationsTable)
    .where(eq(organizationsTable.domain, ORG_DOMAIN));
  if (!org) {
    throw new Error(
      `Organization with domain ${ORG_DOMAIN} not found. Run the seed script first.`,
    );
  }
  const orgId = org.id;

  console.log("Clearing knowledge base for organization...");
  // Null out any existing playbook -> article links first so the wipe below
  // cannot leave playbooks pointing at deleted articles.
  await db
    .update(playbooksTable)
    .set({ knowledgeArticleId: null })
    .where(eq(playbooksTable.organizationId, orgId));
  await db
    .delete(knowledgeChunksTable)
    .where(eq(knowledgeChunksTable.organizationId, orgId));
  await db
    .delete(knowledgeArticlesTable)
    .where(eq(knowledgeArticlesTable.organizationId, orgId));

  for (const src of SOURCES) {
    const full = path.join(ASSETS, src.file);
    if (!fs.existsSync(full)) {
      console.warn(`  ! missing: ${src.file} — skipping`);
      continue;
    }
    const buf = fs.readFileSync(full);
    let raw = "";
    if (src.file.toLowerCase().endsWith(".pdf")) {
      raw = await extractPdf(buf);
    } else {
      raw = buf.toString("utf8");
    }
    const text = cleanText(raw);
    const chunks = chunkText(text);
    const summary = src.summary || deriveSummary(src.summary, chunks);

    const [article] = await db
      .insert(knowledgeArticlesTable)
      .values({
        organizationId: orgId,
        title: src.title,
        source: src.source,
        category: src.category,
        groupKey: src.groupKey,
        summary,
        body: text,
      })
      .returning();

    if (chunks.length) {
      await db.insert(knowledgeChunksTable).values(
        chunks.map((c, i) => ({
          organizationId: orgId,
          articleId: article.id,
          heading: c.heading,
          content: c.content,
          ordinal: i,
        })),
      );
    }
    console.log(
      `  + ${src.title} — ${chunks.length} chunks (${text.length} chars)`,
    );
  }

  // Mirror the standard-answers playbook into the knowledge base so the
  // assistant can cite it. The playbook row itself is created by the seed
  // script; here we create its linked article + chunk and back-link it.
  const qa = {
    title: "How We Answer the Most Common Questions",
    source: "Playbook",
    category: "Team Expectations",
    description:
      "Standard answers the owner gives to the questions the team asks most often. When you are unsure how to respond to one of these, default to the answer below.",
    steps: [
      'If you find yourself asking "what do you want me to do?" - talk to your shop lead or service manager first. They set the priorities for the work in front of you.',
      "If a vehicle needs additional work, put it on the ticket. The owner reviews it and calls the customer. Document the needed work so it can be approved - never sit on it.",
      "If you are stuck on a decision, 1-3-1 it: bring 1 clearly defined problem, 3 possible solutions, and 1 recommendation. Do not bring a problem without options.",
      "Lead with solutions, not rebuttals. Before explaining why something cannot be done, find a way it can. Bring the fix, not the excuse.",
    ],
  };
  const qaBody = `${qa.description}\n\nSteps:\n${qa.steps
    .map((s, i) => `${i + 1}. ${s}`)
    .join("\n")}`;
  const [qaArticle] = await db
    .insert(knowledgeArticlesTable)
    .values({
      organizationId: orgId,
      title: qa.title,
      source: qa.source,
      category: qa.category,
      groupKey: null,
      summary: qa.description,
      body: qaBody,
    })
    .returning();
  await db.insert(knowledgeChunksTable).values({
    organizationId: orgId,
    articleId: qaArticle.id,
    heading: "",
    content: qaBody,
    ordinal: 0,
  });
  await db
    .update(playbooksTable)
    .set({ knowledgeArticleId: qaArticle.id })
    .where(
      and(
        eq(playbooksTable.organizationId, orgId),
        eq(playbooksTable.title, qa.title),
      ),
    );
  console.log(`  + ${qa.title} — 1 chunk (playbook-derived)`);

  console.log("Knowledge ingest complete.");
  await pool.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
