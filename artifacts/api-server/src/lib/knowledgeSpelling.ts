import { db, knowledgeArticlesTable } from "@workspace/db";
import { sql } from "drizzle-orm";
import type { OrgContext } from "../middlewares/tenancy";
import { tokenize } from "./assistantRetrieval";
import { knowledgeScopeFilter } from "./knowledgeAccess";

const PRICE_INTENT = /\b(retail|pric(?:e|es|ing)|fees?|rates?|charg(?:e|es|ing)|costs?)\b/i;
const PRICE_TERMS = "fee | price | rate | charge | cost";

export function searchTerms(query: string) {
  // Amounts and part numbers are exact evidence, not spelling candidates.
  return [...new Set([...tokenize(query), ...(query.match(/\b[0-9]+\b/g) ?? [])])].slice(0, 40);
}

export function searchTsQuery(terms: string[]) {
  return sql`to_tsquery('english', ${terms.join(" | ")})`;
}

export function priceEvidenceBoost(query: string, terms: string[]) {
  const subjects = terms.filter(term => /^[a-z]{3,32}$/.test(term) && !PRICE_INTENT.test(term));
  if (!PRICE_INTENT.test(query) || !subjects.length) return sql`0`;
  const phrases = sql`to_tsquery('english', ${`(${subjects.join(" | ")}) <-> (${PRICE_TERMS})`})`;
  // A pricing standard with actual amounts should outrank a general FAQ that
  // repeats the fee's name. Evidence only affects rank, never answer content.
  return sql`CASE WHEN search_vector @@ ${phrases} THEN (
    SELECT least(coalesce(sum(CASE WHEN amounts.n >= 2 THEN 3.0 WHEN amounts.n = 1 THEN 0.45 ELSE 0 END), 0), 8)
    FROM regexp_split_to_table(body, E'\\n+|[.!?][[:space:]]+') AS s(line)
    CROSS JOIN LATERAL (
      SELECT count(DISTINCT r.amount[1]) AS n
      FROM regexp_matches(s.line, '[$][[:space:]]*([0-9]+(?:,[0-9]{3})*(?:[.][0-9]{2})?)', 'g') AS r(amount)
    ) amounts
    WHERE to_tsvector('english', s.line) @@ ${phrases}
  ) ELSE 0 END`;
}

// Optimal string alignment: insertion, deletion, substitution, and a single
// adjacent transposition all cost one edit.
export function spellingDistance(a: string, b: string): number {
  const rows = [Array.from({ length: b.length + 1 }, (_, i) => i)];
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(row[j - 1]! + 1, rows[i - 1]![j]! + 1,
        rows[i - 1]![j - 1]! + Number(a[i - 1] !== b[j - 1]));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        row[j] = Math.min(row[j]!, rows[i - 2]![j - 2]! + 1);
      }
    }
    rows.push(row);
  }
  return rows[a.length]![b.length]!;
}

export function searchScope(ctx: OrgContext, category?: string) {
  return sql`organization_id = ${ctx.organizationId}
    AND (${knowledgeScopeFilter(ctx) ?? sql`true`})
    ${category ? sql`AND category = ${category}` : sql``}`;
}

export async function resolveKnowledgeSpelling(ctx: OrgContext, query: string, category?: string) {
  const terms = searchTerms(query);
  // Do not independently rewrite parts of hyphenated/slashed identifiers.
  // Keep their original components available for ordinary indexed matching.
  const standalone = new Set((query.toLowerCase().match(/[a-z0-9]+(?:[-/][a-z0-9]+)*/g) ?? [])
    .filter(word => /^[a-z]{4,32}$/.test(word)));
  const candidates = terms.filter(t => standalone.has(t)).slice(0, 16);
  const replacements = new Map<string, string>();
  const missing: string[] = [];
  if (candidates.length) {
    const inputs = sql.join(candidates.map(word => sql`(${word}::text)`), sql`, `);
    const scope = searchScope(ctx, category);
    // Probe each term, not the entire question. Many generic matches for
    // "retail" must not hide the fact that "currier" matched no article.
    const unknown = await db.execute<{ word: string }>(sql`
      SELECT input.word FROM (VALUES ${inputs}) AS input(word)
      WHERE NOT EXISTS (
        SELECT 1 FROM ${knowledgeArticlesTable}
        WHERE ${scope} AND search_vector @@ plainto_tsquery('english', input.word)
      )
    `);
    missing.push(...unknown.rows.map(row => row.word));
    if (missing.length) {
      const typos = sql.join(missing.map(word => sql`(${word}::text)`), sql`, `);
      // Unstemmed vocabulary comes only from titles and bodies this requester
      // could read. No dictionary, shared cache, or hidden article can suggest
      // a correction. The trigram prefilter keeps edit-distance work bounded.
      const suggestions = await db.execute<{
        typo: string; word: string; titles: number; documents: number; similarity: number;
      }>(sql`
        WITH vocab AS MATERIALIZED (
          SELECT lexeme.word, count(*)::int AS documents,
            count(*) FILTER (WHERE lexeme.word = ANY(doc.title_words))::int AS titles
          FROM (
            SELECT tsvector_to_array(to_tsvector('simple', title)) AS title_words,
              tsvector_to_array(to_tsvector('simple', title || ' ' || body)) AS words
            FROM ${knowledgeArticlesTable} WHERE ${scope}
          ) doc
          CROSS JOIN LATERAL unnest(doc.words) lexeme(word)
          WHERE lexeme.word ~ '^[a-z]{3,34}$'
          GROUP BY lexeme.word
        )
        SELECT input.word AS typo, candidate.word, candidate.documents,
          candidate.titles, candidate.similarity
        FROM (VALUES ${typos}) AS input(word)
        CROSS JOIN LATERAL (
          SELECT word, documents, titles, similarity(input.word, word) AS similarity
          FROM vocab
          WHERE abs(length(word) - length(input.word)) <= 2
            AND similarity(input.word, word) >= 0.25
          ORDER BY similarity DESC, titles DESC, documents DESC, word
          LIMIT 48
        ) candidate
      `);
      const plausible = suggestions.rows.map(row => ({
        ...row, distance: spellingDistance(row.typo, row.word),
        score: row.similarity + Math.log2(1 + row.titles) * 0.14 + Math.log2(1 + row.documents) * 0.05,
      })).filter(row => row.distance === 1 ||
        (row.distance === 2 && row.typo.length >= 7 && row.similarity >= 0.32 &&
          (row.titles >= 2 || row.documents >= 3)));
      const priceEvidence = new Map<string, number>();
      if (plausible.length && PRICE_INTENT.test(query)) {
        // Let the corpus disambiguate close spellings in a pricing question.
        // E.g. "carrier" is closer to "currier", but the corpus uses
        // "courier fee". Require repeated phrase evidence, not just a broad
        // document containing unrelated references to prices.
        const words = [...new Set(plausible.map(row => row.word))];
        const values = sql.join(words.map(word => sql`(${word}::text)`), sql`, `);
        const usage = await db.execute<{ word: string; documents: number }>(sql`
          SELECT input.word, (
            SELECT count(*)::int FROM ${knowledgeArticlesTable}
            WHERE ${scope} AND search_vector @@ to_tsquery('english',
              input.word || ${` <-> (${PRICE_TERMS})`})
          ) AS documents
          FROM (VALUES ${values}) AS input(word)
        `);
        for (const row of usage.rows) priceEvidence.set(row.word, row.documents);
      }
      for (const typo of missing) {
        const ranked = plausible.filter(row => row.typo === typo)
          .map(row => ({ ...row, contextual: (priceEvidence.get(row.word) ?? 0) >= 2 }))
          .sort((a, b) => Number(b.contextual) - Number(a.contextual) ||
            a.distance - b.distance || b.score - a.score || a.word.localeCompare(b.word));
        const best = ranked[0];
        const next = ranked[1];
        if (best && (!next || (best.contextual && !next.contextual) ||
          next.distance > best.distance || best.score - next.score >= 0.10)) {
          replacements.set(typo, best.word);
        }
      }
    }
  }

  const corrected = [...new Set(terms.flatMap(t => replacements.get(t) ?? []))];
  return {
    terms: [...new Set([...terms, ...corrected])],
    corrected,
    correctedWords: corrected.length ? corrected.join(", ") : undefined,
    apply: (text: string) => text.replace(/[a-z0-9]+(?:[-/][a-z0-9]+)*/gi, word => replacements.get(word.toLowerCase()) ?? word),
    // For uncertain words allow stronger trigram matches without presenting a
    // guess as a correction. Numeric and mixed part identifiers stay exact.
    fuzzy: missing.filter(word => !replacements.has(word)).slice(0, 4),
  };
}

export function fuzzyBodyMatch(terms: string[]) {
  return terms.length ? sql`(${sql.join(terms.map(term => sql`search_text %>> ${term}`), sql` OR `)})` : sql`false`;
}
