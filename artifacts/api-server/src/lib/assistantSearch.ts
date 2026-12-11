import { sql } from "drizzle-orm";
import { db, knowledgeArticlesTable } from "@workspace/db";
import { knowledgeScopeFilter, visibleKnowledgeArticles } from "./knowledgeAccess";
import { retrievalConcepts, type ScoredChunk } from "./assistantRetrieval";
import { fuzzyBodyMatch, priceEvidenceBoost, resolveKnowledgeSpelling, searchTsQuery } from "./knowledgeSpelling";
import type { OrgContext } from "../middlewares/tenancy";
import { ensureKnowledgeSectionIndex, sectionSearchExpressions } from "./knowledgeSectionIndex";

/** Generated search columns/indexes are maintained on every document save.
 * Adding them indexes existing documents once, without changing any content.
 * Only six authorized documents, each with its best passage, leave the DB.
 */
export async function searchAssistantDocuments(ctx: OrgContext, question: string, groupKey?: string | null) {
  return (await retrieveAssistantDocuments(ctx, question, groupKey)).chunks;
}

export async function retrieveAssistantDocuments(ctx: OrgContext, question: string, groupKey?: string | null) {
  await ensureKnowledgeSectionIndex(ctx);
  const spelling = await resolveKnowledgeSpelling(ctx, question);
  const correctedQuestion = spelling.apply(question);
  const terms = [...new Set([...spelling.terms, ...retrievalConcepts(correctedQuestion)])];
  if (!terms.length) return { chunks: [], spelling };
  const tsQuery = searchTsQuery(terms);
  const correctedBoost = spelling.corrected.length
    ? sql`CASE WHEN search_vector @@ ${searchTsQuery(spelling.corrected)} THEN 2.0 ELSE 0 END`
    : sql`0`;
  const text = correctedQuestion.toLowerCase().slice(0, 1000);
  const vector = sql`search_vector`;
  const trigram = sql`search_text`;
  const scope = knowledgeScopeFilter(ctx) ?? sql`true`;
  const section = sectionSearchExpressions(
    spelling.terms.filter(t => !spelling.corrected.length || spelling.apply(t) === t),
    spelling.fuzzy, text,
  );
  const result = await db.execute(sql`
    WITH matched AS MATERIALIZED (
      SELECT id, title, source, category, group_key, body,
        coalesce(s.section_score, 0) +
        ts_rank_cd(${vector}, ${tsQuery}, 32) + ${correctedBoost} + ${priceEvidenceBoost(question, terms)} +
        word_similarity(${text}, ${trigram}) * 0.2 +
        CASE WHEN group_key = ${groupKey ?? null} THEN 0.02 ELSE 0 END AS score,
        s.heading, s.content, s.heading_score
      FROM ${knowledgeArticlesTable}
      LEFT JOIN LATERAL (
        SELECT u.heading, u.content, ${section.score} AS section_score,
          ${section.headingScore} AS heading_score
        FROM knowledge_search_units u
        WHERE u.article_id = knowledge_articles.id AND u.organization_id = ${ctx.organizationId}
          AND ${section.match}
        ORDER BY section_score DESC, u.ordinal ASC LIMIT 1
      ) s ON true
      WHERE organization_id = ${ctx.organizationId} AND ${scope}
        AND (s.section_score IS NOT NULL OR ${vector} @@ ${tsQuery} OR ${trigram} %> ${text} OR ${fuzzyBodyMatch(spelling.fuzzy)})
      ORDER BY score DESC, id ASC LIMIT 6
    )
    SELECT m.id AS "articleId", m.title, m.source, m.category, m.group_key AS "groupKey",
      coalesce(m.heading, c.heading, '') AS heading,
      CASE WHEN length(m.body) <= 10000 THEN m.body
        WHEN m.heading_score >= 27.5 THEN left(m.content, 16000)
        ELSE coalesce(c.content, left(m.content, 16000), left(m.body, 10000)) END AS content,
      m.score, m.score AS "termScore", coalesce(m.heading_score, 0) AS "headingScore"
    FROM matched m
    LEFT JOIN LATERAL (
      SELECT string_agg(heading, ' / ' ORDER BY ordinal) AS heading,
        string_agg(left(content, 5000), E'\\n\\n' ORDER BY ordinal) AS content FROM (
        SELECT heading, content, ordinal FROM knowledge_chunks
        WHERE article_id = m.id AND organization_id = ${ctx.organizationId}
        ORDER BY ts_rank_cd(to_tsvector('english', heading || ' ' || content),
          ${tsQuery}) DESC, ordinal ASC, id ASC LIMIT 3
      ) passages
    ) c ON true
    ORDER BY m.score DESC, m.id ASC
  `);
  return { chunks: visibleKnowledgeArticles(ctx, result.rows as ScoredChunk[]).map(c => ({
    ...c, score: Number(c.score), termScore: Number(c.termScore), headingScore: Number(c.headingScore),
  })), spelling };
}

export type AssistantCandidate = {
  articleId: number;
  title: string;
  source: string;
  category: string;
  groupKey: string | null;
  score: number;
};

/** Article-level match set for conversational narrowing (assistantNarrowing):
 * every entry the question plausibly matches, metadata only, scored with the
 * same signals as document retrieval. Capped well above the direct-answer
 * limit so broad questions can be counted and grouped, never dumped.
 */
export async function retrieveAssistantCandidates(
  ctx: OrgContext,
  question: string,
  groupKey?: string | null,
): Promise<AssistantCandidate[]> {
  await ensureKnowledgeSectionIndex(ctx);
  const spelling = await resolveKnowledgeSpelling(ctx, question);
  const correctedQuestion = spelling.apply(question);
  const terms = [...new Set([...spelling.terms, ...retrievalConcepts(correctedQuestion)])];
  if (!terms.length) return [];
  const tsQuery = searchTsQuery(terms);
  const text = correctedQuestion.toLowerCase().slice(0, 1000);
  const scope = knowledgeScopeFilter(ctx) ?? sql`true`;
  const result = await db.execute(sql`
    SELECT id AS "articleId", title, source, category, group_key AS "groupKey",
      ts_rank_cd(search_vector, ${tsQuery}, 32) +
      word_similarity(${text}, search_text) * 0.2 +
      CASE WHEN group_key = ${groupKey ?? null} THEN 0.02 ELSE 0 END AS score
    FROM ${knowledgeArticlesTable}
    WHERE organization_id = ${ctx.organizationId} AND ${scope}
      AND (search_vector @@ ${tsQuery} OR search_text %> ${text} OR ${fuzzyBodyMatch(spelling.fuzzy)})
    ORDER BY score DESC, id ASC LIMIT 60
  `);
  return visibleKnowledgeArticles(ctx, result.rows as AssistantCandidate[]).map((c) => ({
    ...c,
    score: Number(c.score),
  }));
}

/** Metadata only: edits/deletions/new sources invalidate completed answers and
 * old conversation context. No document text is loaded to compute this version.
 */
export async function assistantCorpusVersion(ctx: OrgContext) {
  const result = await db.execute(sql`
    SELECT md5(coalesce(string_agg(id::text || ':' || updated_at::text || ':' ||
      coalesce(group_key, ''), ',' ORDER BY id), '')) AS version
    FROM ${knowledgeArticlesTable}
    WHERE organization_id = ${ctx.organizationId}
      AND ${knowledgeScopeFilter(ctx) ?? sql`true`}
  `);
  return String(result.rows[0]?.version ?? "");
}
