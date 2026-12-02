import { db, knowledgeArticlesTable } from "@workspace/db";
import { sql } from "drizzle-orm";
import type { OrgContext } from "../middlewares/tenancy";
import { visibleKnowledgeArticles } from "./knowledgeAccess";
import { fuzzyBodyMatch, priceEvidenceBoost, resolveKnowledgeSpelling, searchScope, searchTsQuery } from "./knowledgeSpelling";
import { ensureKnowledgeSectionIndex, sectionSearchExpressions } from "./knowledgeSectionIndex";

export async function searchKnowledgeArticles(ctx: OrgContext, query: string, category?: string) {
  await ensureKnowledgeSectionIndex(ctx);
  const spelling = await resolveKnowledgeSpelling(ctx, query, category);
  const text = query.toLowerCase();
  const tsQuery = searchTsQuery(spelling.terms);
  const correctedBoost = spelling.corrected.length
    ? sql`CASE WHEN search_vector @@ ${searchTsQuery(spelling.corrected)} THEN 2.0 ELSE 0 END`
    : sql`0`;
  const section = sectionSearchExpressions(
    spelling.terms.filter(t => !spelling.corrected.length || spelling.apply(t) === t),
    spelling.fuzzy, spelling.apply(text),
  );
  const sectionMatch = sql`EXISTS (SELECT 1 FROM knowledge_search_units u
    WHERE u.article_id = knowledge_articles.id AND u.organization_id = ${ctx.organizationId}
      AND ${section.match})`;
  const sectionScore = sql`coalesce((SELECT max(${section.score}) FROM knowledge_search_units u
    WHERE u.article_id = knowledge_articles.id AND u.organization_id = ${ctx.organizationId}
      AND ${section.match}), 0)`;
  // Keep metadata substring matching for browsing, alongside indexed body
  // lexemes (including numeric terms). Only summaries leave the database.
  const metadataMatch = sql`(strpos(lower(title), ${text}) > 0 OR
    strpos(lower(summary), ${text}) > 0 OR strpos(lower(source), ${text}) > 0 OR
    strpos(lower(category), ${text}) > 0)`;
  const { id, title, source, category: articleCategory, summary, groupKey, updatedAt } = knowledgeArticlesTable;
  const rows = await db.select({ id, title, source, category: articleCategory, summary, groupKey, updatedAt })
    .from(knowledgeArticlesTable)
    .where(sql`${searchScope(ctx, category)} AND (
      ${metadataMatch} OR ${spelling.terms.length ? sql`${sectionMatch} OR search_vector @@ ${tsQuery}` : sql`false`}
      OR ${fuzzyBodyMatch(spelling.fuzzy)}
    )`)
    .orderBy(sql`${sectionScore} + (CASE WHEN ${metadataMatch} THEN 3 ELSE 0 END) + ${correctedBoost} + ${priceEvidenceBoost(query, spelling.terms)} +
      ${spelling.terms.length ? sql`ts_rank_cd(search_vector, ${tsQuery}, 32)` : sql`0`}
      + word_similarity(${spelling.apply(query.toLowerCase())}, search_text) * 0.2 DESC`, title, id);
  return { articles: visibleKnowledgeArticles(ctx, rows).map(row => ({
    ...row, updatedAt: row.updatedAt.toISOString(),
  })), correctedWords: spelling.correctedWords };
}
