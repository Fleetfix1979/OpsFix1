// Explicit, one-time upgrade for already-installed short page guides.
// Dry run: pnpm --filter @workspace/api-server upgrade:ec-manuals
// Apply:   pnpm --filter @workspace/api-server upgrade:ec-manuals --apply
// Never called at startup. Edited or otherwise non-pristine articles are skipped.
import { db, organizationsTable, knowledgeArticlesTable, knowledgeChunksTable } from "@workspace/db";
import { and, asc, eq, sql } from "drizzle-orm";
import { createHash } from "node:crypto";
import { STELLAR_EC_MANUALS, expandedEcArticle, sectionChunks } from "./applyStellarEcCraneManuals";

// Guard for the earlier page extraction installed during development before
// visual review of the cylinder tables. Only this exact unedited version can
// be replaced by an explicit --apply run, never by startup.
const earlierIndexedVersions: Record<number, { body: string; chunks: string }> = {
  0: {
    body: "b3af3bd685de44a989387ace302f3ca731d4d5ff1f35836fb9eee43d9a150571",
    chunks: "6c3c584f5c2502655298980ad0c6e6d7389a384a9081c5d1ce465f75c894aafe",
  },
  1: {
    body: "4da88cd563885fb1affc563b004ddb01ef61a594d89cff0766cfec1aac6f7a72",
    chunks: "691ac6c1b1173a4bc92278e6df2b9fc1f5c598d21c3abbfcb3b3e2a1b08e77a3",
  },
};
const sha = (value: string) => createHash("sha256").update(value).digest("hex");

const apply = process.argv.slice(2).includes("--apply");
if (process.argv.slice(2).some((arg) => arg !== "--apply")) {
  throw new Error("Only --apply is supported; omit it for dry run.");
}

const [organization] = await db.select({ id: organizationsTable.id })
  .from(organizationsTable).where(eq(organizationsTable.domain, "obryanautorepair.com"));
if (!organization) throw new Error("O'Bryan organization not found; no manual articles changed.");

for (const [index, original] of STELLAR_EC_MANUALS.entries()) {
  const result = await db.transaction(async (tx) => {
    // Match the startup seed's lock so a concurrent seed cannot change this
    // article between inspection and writing.
    await tx.execute(sql`select pg_advisory_xact_lock(${organization.id}, hashtext(${original.title}))`);
    const [current] = await tx.select().from(knowledgeArticlesTable).where(and(
      eq(knowledgeArticlesTable.organizationId, organization.id),
      eq(knowledgeArticlesTable.title, original.title),
    )).limit(1);
    if (!current) return "missing (startup will install on next boot)";
    const { article, chunks } = expandedEcArticle(index);
    if (current.body === article.body) return "already indexed";

    const existing = await tx.select().from(knowledgeChunksTable).where(and(
      eq(knowledgeChunksTable.organizationId, organization.id),
      eq(knowledgeChunksTable.articleId, current.id),
    )).orderBy(asc(knowledgeChunksTable.ordinal));
    const expected = sectionChunks(original);
    const previousChunks = existing.map(({ heading, content }) => ({ heading, content }));
    const earlier = earlierIndexedVersions[index];
    const earlierIndexed = !!earlier
      && existing.every((chunk, i) => chunk.ordinal === i)
      && sha(current.body) === earlier.body
      && sha(JSON.stringify(previousChunks)) === earlier.chunks;
    const pristine = current.source === original.source
      && current.category === original.category
      && current.groupKey === (original.groupKey ?? null)
      && current.summary === original.summary
      && (earlierIndexed || (current.body === original.body
        && existing.length === expected.length
        && existing.every((chunk, i) => chunk.ordinal === i
          && chunk.heading === expected[i]?.heading
          && chunk.content === expected[i]?.content)));
    if (!pristine) return "skipped: article or chunks differ from original seed (preserving edits)";
    if (!apply) return `ready: ${chunks.length} page/guide chunks`;
    await tx.update(knowledgeArticlesTable).set({ body: article.body, updatedAt: new Date() })
      .where(and(eq(knowledgeArticlesTable.organizationId, organization.id), eq(knowledgeArticlesTable.id, current.id)));
    await tx.delete(knowledgeChunksTable).where(and(
      eq(knowledgeChunksTable.organizationId, organization.id),
      eq(knowledgeChunksTable.articleId, current.id),
    ));
    await tx.insert(knowledgeChunksTable).values(chunks.map((chunk, ordinal) => ({
      ...chunk, organizationId: organization.id, articleId: current.id, ordinal,
    })));
    return `indexed ${chunks.length} page/guide chunks`;
  });
  process.stdout.write(`${original.title}: ${result}\n`);
}