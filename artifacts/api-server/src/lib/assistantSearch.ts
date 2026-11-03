import { sql } from "drizzle-orm";
import { db, knowledgeArticlesTable } from "@workspace/db";
import { knowledgeScopeFilter, visibleKnowledgeArticles } from "./knowledgeAccess";
import { tokenize, retrievalConcepts, type ScoredChunk } from "./assistantRetrieval";
import type { OrgContext } from "../middlewares/tenancy";

/** Expression indexes are maintained by PostgreSQL on every document save.
 * Creating them indexes existing documents once, without rewriting any content.
 * Only six authorized documents, each with its best passage, leave the DB.
 */
export async function searchAssistantDocuments(ctx: OrgContext, question: string, groupKey?: string | null) {
  const terms = [...new Set([...tokenize(question), ...retrievalConcepts(question)])].slice(0, 40);
  if (!terms.length) return [];
  const tsQuery = terms.map(t => t.replace(/[^a-z0-9]/g, "")).filter(Boolean).join(" | ");
  const text = question.toLowerCase().slice(0, 1000);
  const vector = sql`(setweight(to_tsvector('english', title), 'A') ||
    setweight(to_tsvector('english', summary), 'B') ||
    setweight(to_tsvector('english', body), 'C'))`;
  const trigram = sql`lower(title || ' ' || summary || ' ' || body)`;
  const scope = knowledgeScopeFilter(ctx) ?? sql`true`;
  const result = await db.execute(sql`
    WITH matched AS MATERIALIZED (
      SELECT id, title, source, category, group_key, body,
        ts_rank_cd(${vector}, to_tsquery('english', ${tsQuery})) +
        word_similarity(${text}, ${trigram}) * 0.2 +
        CASE WHEN group_key = ${groupKey ?? null} THEN 0.02 ELSE 0 END AS score
      FROM ${knowledgeArticlesTable}
      WHERE organization_id = ${ctx.organizationId} AND ${scope}
        AND (${vector} @@ to_tsquery('english', ${tsQuery}) OR ${trigram} %> ${text})
      ORDER BY score DESC, id ASC LIMIT 6
    )
    SELECT m.id AS "articleId", m.title, m.source, m.category, m.group_key AS "groupKey",
      coalesce(c.heading, '') AS heading,
      CASE WHEN length(m.body) <= 10000 THEN m.body
        ELSE coalesce(c.content, left(m.body, 10000)) END AS content,
      m.score, m.score AS "termScore"
    FROM matched m
    LEFT JOIN LATERAL (
      SELECT string_agg(heading, ' / ' ORDER BY ordinal) AS heading,
        string_agg(left(content, 5000), E'\\n\\n' ORDER BY ordinal) AS content FROM (
        SELECT heading, content, ordinal FROM knowledge_chunks
        WHERE article_id = m.id AND organization_id = ${ctx.organizationId}
        ORDER BY ts_rank_cd(to_tsvector('english', heading || ' ' || content),
          to_tsquery('english', ${tsQuery})) DESC, ordinal ASC, id ASC LIMIT 3
      ) passages
    ) c ON true
    ORDER BY m.score DESC, m.id ASC
  `);
  return visibleKnowledgeArticles(ctx, result.rows as ScoredChunk[]);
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
