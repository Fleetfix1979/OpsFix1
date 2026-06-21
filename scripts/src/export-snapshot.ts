import fs from "node:fs";
import path from "node:path";
import {
  db,
  pool,
  companyTable,
  valuesTable,
  goalsTable,
  memosTable,
  rolesTable,
  meetingsTable,
  projectsTable,
  tasksTable,
  knowledgeArticlesTable,
  knowledgeChunksTable,
  playbooksTable,
  organizationsTable,
} from "@workspace/db";
import { eq } from "drizzle-orm";

const ORG_DOMAIN = "obryanautorepair.com";

async function main() {
  const [org] = await db
    .select()
    .from(organizationsTable)
    .where(eq(organizationsTable.domain, ORG_DOMAIN));
  if (!org) throw new Error(`No org with domain ${ORG_DOMAIN} in this database`);
  const orgId = org.id;

  const where = <T extends { organizationId: typeof organizationsTable.id }>(
    t: any,
  ) => db.select().from(t).where(eq(t.organizationId, orgId));

  const pick = (o: any, keys: string[]) =>
    Object.fromEntries(keys.map((k) => [k, o[k]]));

  const company = (await where(companyTable))[0] ?? null;
  const values = await where(valuesTable);
  const goals = await where(goalsTable);
  const memos = await where(memosTable);
  const roles = await where(rolesTable);
  const meetings = await where(meetingsTable);
  const projects = await where(projectsTable);
  const tasks = await where(tasksTable);
  const articles = await where(knowledgeArticlesTable);
  const chunks = await where(knowledgeChunksTable);
  const playbooks = await where(playbooksTable);

  const snapshot = {
    company: company && pick(company, ["name", "mission", "vision", "targetMarket"]),
    values: values.map((r: any) => pick(r, ["title", "description"])),
    goals: goals.map((r: any) =>
      pick(r, ["title", "description", "horizon", "progress"]),
    ),
    memos: memos.map((r: any) =>
      pick(r, ["title", "body", "author", "category", "pinned"]),
    ),
    roles: roles.map((r: any) =>
      pick(r, [
        "title",
        "holder",
        "department",
        "reportsTo",
        "groupKey",
        "responsibilities",
        "kpis",
      ]),
    ),
    meetings: meetings.map((r: any) =>
      pick(r, ["title", "cadence", "owner", "groupKey", "nextDate", "agenda"]),
    ),
    projects: projects.map((r: any) => ({
      oldId: r.id,
      ...pick(r, ["name", "description", "status", "owner", "dueDate"]),
    })),
    tasks: tasks.map((r: any) => ({
      oldProjectId: r.projectId,
      ...pick(r, ["title", "done", "assignee"]),
    })),
    articles: articles.map((r: any) => ({
      oldId: r.id,
      ...pick(r, ["title", "source", "category", "groupKey", "summary", "body"]),
    })),
    chunks: chunks.map((r: any) => ({
      oldArticleId: r.articleId,
      ...pick(r, ["heading", "content", "ordinal"]),
    })),
    playbooks: playbooks.map((r: any) => ({
      oldKnowledgeArticleId: r.knowledgeArticleId,
      ...pick(r, [
        "title",
        "category",
        "owner",
        "groupKey",
        "description",
        "steps",
      ]),
    })),
  };

  const outFile = path.resolve(
    process.cwd(),
    "../artifacts/api-server/src/restore/obryan-snapshot.json",
  );
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, JSON.stringify(snapshot, null, 2));

  console.log("Wrote", outFile, "bytes:", fs.statSync(outFile).size);
  console.log("Counts:", {
    company: company ? 1 : 0,
    values: values.length,
    goals: goals.length,
    memos: memos.length,
    roles: roles.length,
    meetings: meetings.length,
    projects: projects.length,
    tasks: tasks.length,
    articles: articles.length,
    chunks: chunks.length,
    playbooks: playbooks.length,
  });
  console.log(
    "Playbooks w/ article link:",
    playbooks.filter((p: any) => p.knowledgeArticleId).length,
  );
  await pool.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
