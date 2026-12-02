import { db, knowledgeArticlesTable, knowledgeChunksTable, knowledgeSearchUnitsTable } from "@workspace/db";
import { and, eq, sql } from "drizzle-orm";
import type { OrgContext } from "../middlewares/tenancy";
import { knowledgeScopeFilter } from "./knowledgeAccess";
import { SECTION_INDEX_VERSION, splitKnowledgeSections } from "./knowledgeSections";
import { searchTsQuery } from "./knowledgeSpelling";

const fingerprint = sql`md5(title || E'\\n' || summary || E'\\n' || body ||
  coalesce((SELECT string_agg(c.heading || E'\\n' || c.content, E'\\n' ORDER BY c.ordinal, c.id)
    FROM knowledge_chunks c WHERE c.article_id = knowledge_articles.id
      AND c.organization_id = knowledge_articles.organization_id), '') ||
  ${SECTION_INDEX_VERSION})`;

/** Refresh only derived rows for changed, authorized documents. A whole-entry
 * unit (ordinal 0) also records the source fingerprint. Existing article/chunk
 * rows are NEVER rewritten, including during first-use backfill. */
export async function ensureKnowledgeSectionIndex(ctx: OrgContext) {
  const stale = sql`organization_id = ${ctx.organizationId}
    AND (${knowledgeScopeFilter(ctx) ?? sql`true`})
    AND NOT EXISTS (
      SELECT 1 FROM knowledge_search_units u
      WHERE u.article_id = knowledge_articles.id
        AND u.organization_id = ${ctx.organizationId} AND u.ordinal = 0
        AND u.fingerprint = ${fingerprint}
    )`;
  const probe = await db.select({ id: knowledgeArticlesTable.id }).from(knowledgeArticlesTable)
    .where(stale).limit(1);
  if (!probe.length) return;
  await db.transaction(async tx => {
    // Serialize index refreshes across servers; recheck after acquiring the lock.
    await tx.execute(sql`SELECT pg_advisory_xact_lock(73126, ${ctx.organizationId})`);
    const changed = await tx.select({
      id: knowledgeArticlesTable.id, title: knowledgeArticlesTable.title,
      summary: knowledgeArticlesTable.summary, body: knowledgeArticlesTable.body,
      fingerprint: fingerprint.as("fingerprint"),
    }).from(knowledgeArticlesTable).where(stale);
    for (const article of changed) {
      const authoredChunks = await tx.select({ heading: knowledgeChunksTable.heading, content: knowledgeChunksTable.content })
        .from(knowledgeChunksTable).where(and(
          eq(knowledgeChunksTable.organizationId, ctx.organizationId),
          eq(knowledgeChunksTable.articleId, article.id),
        ));
      await tx.delete(knowledgeSearchUnitsTable).where(and(
        eq(knowledgeSearchUnitsTable.organizationId, ctx.organizationId),
        eq(knowledgeSearchUnitsTable.articleId, article.id),
      ));
      const units = [
        { heading: article.title, content: `${article.summary}\n${article.body}` },
        ...splitKnowledgeSections(article.body),
        ...authoredChunks.filter(c => c.heading.trim()),
      ];
      // Batch large manuals to stay below PostgreSQL's parameter limit.
      for (let start = 0; start < units.length; start += 100) {
        await tx.insert(knowledgeSearchUnitsTable).values(units.slice(start, start + 100).map((unit, i) => ({
          organizationId: ctx.organizationId, articleId: article.id,
          ordinal: start + i, fingerprint: String(article.fingerprint), ...unit,
        })));
      }
    }
  });
}

/** Heading coverage, not sheer document length, dominates search rank.
 * Original AND corrected terms remain searchable; caller supplies corrected
 * terms for coverage so one typo does not dilute the exact heading match. */
export function sectionSearchExpressions(terms: string[], fuzzy: string[], text: string) {
  const query = searchTsQuery(terms);
  const coverage = terms.length ? sql`(
    SELECT count(*)::float / ${terms.length} FROM unnest(ARRAY[${sql.join(terms.map(t => sql`${t}`), sql`, `)}]::text[]) AS term(word)
    WHERE u.heading_vector @@ plainto_tsquery('english', term.word)
  )` : sql`0`;
  const headingScore = sql`CASE WHEN (${coverage}) >= 0.75 AND ${terms.length} >= 2
    THEN 20 + (${coverage}) * 10 ELSE (${coverage}) * 6 END`;
  const match = sql`(u.search_vector @@ ${query} OR u.search_text %> ${text}
    ${fuzzy.length ? sql`OR ${sql.join(fuzzy.map(t => sql`u.search_text %>> ${t}`), sql` OR `)}` : sql``})`;
  const score = sql`${headingScore} + ts_rank_cd(u.search_vector, ${query}, 32)
    + word_similarity(${text}, u.search_text) * 0.2`;
  return { match, score, headingScore };
}
