import { createHash } from "node:crypto";
import { tokenize, type ScoredChunk } from "./assistantRetrieval";
import { groundedReferences } from "./assistantAnswerContract";

// Bump whenever prompts, coverage, retrieval, model settings or response
// interpretation change. Old negative coverage decisions must never replay.
export const GROUNDING_VERSION = "grounding-v2-recovery-2026-11";

export function sourceEvidence(chunks: ScoredChunk[]) {
  return chunks.map(c => ({
    articleId: c.articleId,
    score: Number(c.score),
    fingerprint: createHash("sha256")
      .update(JSON.stringify([c.title, c.source, c.heading, c.content, c.groupKey]))
      .digest("hex"),
  }));
}

const normalizeIntent = (text: string) => text.normalize("NFKC").toLowerCase()
  .replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();

// Only explicit, authored SEARCH TERMS entries count as aliases. A phrase
// appearing incidentally in another procedure is not proof of coverage.
export function exactIntentMatch(question: string, source: ScoredChunk) {
  const query = normalizeIntent(question);
  if (!query || tokenize(question).length < 2) return false;
  const aliases: string[] = [];
  let inTerms = false;
  for (const line of source.content.split("\n")) {
    const marker = line.match(/^\s*(?:#{1,6}\s*|\d+[.)]\s*)?(?:\*\*)?SEARCH TERMS(?:\*\*)?\s*(?:—|–|:|-)?\s*(.*)$/i);
    if (marker) {
      inTerms = true;
      aliases.push(...marker[1]!.split(/[,;|]/));
    } else if (inTerms && /^\s*(?:#{1,6}\s|\d+[.)]\s)/.test(line)) {
      inTerms = false;
    } else if (inTerms && line.trim()) {
      aliases.push(...line.replace(/^\s*[-*]\s*/, "").split(/[,;|]/));
    }
  }
  return aliases.some(alias => normalizeIntent(alias) === query);
}

export function strongestMatch(question: string, chunks: ScoredChunk[]) {
  const exact = chunks.filter(c => exactIntentMatch(question, c));
  // Conflicting exact aliases are not a verified, unambiguous intent.
  if (new Set(exact.map(c => c.articleId)).size === 1) {
    return { source: exact[0]!, exact: true };
  }
  if (exact.length) return null;
  const terms = [...new Set(tokenize(question))];
  if (terms.length < 2) return null;
  const source = chunks.find(c => {
    const text = new Set(tokenize(`${c.title} ${c.content}`));
    return terms.every(term => text.has(term));
  });
  return source ? { source, exact: false } : null;
}

type Generate = (sources: ScoredChunk[], retry: boolean) => Promise<string>;

/** Keep candidate text private until citations/coverage have been validated. */
export async function recoverGroundedAnswer(
  question: string,
  chunks: ScoredChunk[],
  generate: Generate,
) {
  let failure: string | null = null;
  const strong = strongestMatch(question, chunks);
  // An unambiguous authored alias selects its procedure instead of presenting
  // competing legacy instructions to the model alongside the direct match.
  const initialSources = strong?.exact ? [strong.source] : chunks;
  try {
    const answer = await generate(initialSources, false);
    const checked = groundedReferences(answer, initialSources.length);
    if (!checked.reason) return { answer, sources: initialSources, references: checked.references, mode: "generated", failure: null };
    failure = checked.reason;
  } catch {
    failure = "generation_error";
  }
  if (strong) {
    try {
      const answer = await generate([strong.source], true);
      const checked = groundedReferences(answer, 1);
      if (!checked.reason) return {
        answer, sources: [strong.source], references: checked.references, mode: "recovered", failure,
      };
      failure += `:${checked.reason}`;
    } catch {
      failure += ":generation_error";
    }
    if (strong.exact) {
      return {
        answer: `I found a matching company standard, but could not generate a validated summary. The following is a verbatim source excerpt; read the full standard for context. [1]\n\n${strong.source.content}`,
        sources: [strong.source], references: [1], mode: "verbatim", failure,
      };
    }
    return {
      answer: "I found potentially relevant company documentation, but could not generate a validated answer from it. This is not a finding that no standard exists. Open the source below to review the documented requirements. [1]",
      sources: [strong.source], references: [1], mode: "unresolved", failure,
    };
  }
  return { answer: "", sources: chunks, references: [], mode: "fallback", failure };
}
