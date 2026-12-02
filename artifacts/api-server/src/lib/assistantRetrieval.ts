export type AssistantChunk = {
  articleId: number;
  title: string;
  source: string;
  category: string;
  groupKey: string | null;
  heading: string;
  content: string;
};

export type ScoredChunk = AssistantChunk & { score: number; termScore: number; headingScore?: number };

export function isReferentialQuestion(question: string) {
  return /\b(it|that|they|them|those|this|these|same|above|previous|again)\b/i.test(question) ||
    /^(?:what about|and\b|then\b|why\b|how much\b|who approves\b|tell me more\b)/i.test(question.trim());
}

const STOPWORDS = new Set([
  "the","a","an","and","or","but","if","then","of","to","in","on","for","with",
  "is","are","was","were","be","been","do","does","did","how","what","when",
  "where","who","why","can","i","we","you","my","our","your","this","that",
  "it","at","as","by","from","about","into","should","would","could","need",
  "want","get","got","make","made","have","has","had","not","no","so","up",
]);

export function tokenize(text: string): string[] {
  return (text.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter(
    (t) => t.length >= 3 && !STOPWORDS.has(t),
  );
}

function workflowIntent(question: string): boolean {
  const text = question.toLowerCase();
  const shop = /\bshop\b/.test(text);
  const absentLeader = /\b(boss|manager|management|owner)\b/.test(text) &&
    /\b(away|gone|out of town|vacation|without|not here)\b/.test(text);
  const operating = /\b(run|running|opening|open|start|moving|going|workflow)\b/.test(text);
  // "ship" is accepted only alongside an absent leader and an operations
  // question, not as a global spelling correction (e.g. shipping or boats).
  return operating && (shop || (absentLeader &&
    /\b(ship|things|everything|operations)\b/.test(text)));
}

export function retrievalConcepts(question: string): string[] {
  if (workflowIntent(question)) return ["shop", "workflow", "board", "dispatch"];
  if (/\b(fire|trapped|serious injury|(?:lift|vehicle).{0,20}collaps\w*|collaps\w*.{0,20}lift)\b/i.test(question)) {
    return ["emergency", "immediate", "safety", "escalate"];
  }
  return [];
}

// Input must already be tenant- and role-filtered. Ranking never grants access.
export function rankAssistantChunks(
  rows: AssistantChunk[],
  question: string,
  groupKey?: string | null,
): { top: ScoredChunk[]; hasRealMatch: boolean } {
  const terms = tokenize(question);
  const concepts = retrievalConcepts(question);
  const scored = rows.map((r) => {
    const headingTokens = tokenize(r.heading);
    const contentTokens = tokenize(r.content);
    const titleTokens = tokenize(r.title);
    let termScore = 0;
    for (const t of terms) {
      if (headingTokens.includes(t)) termScore += 3;
      for (const c of contentTokens) if (c === t) termScore += 1;
    }
    // Narrow intent expansion recovers broad operational paraphrases. Only
    // actual matches in authorized source text count; no synthetic chunk or
    // role boost can open the grounding gate. The model still decides coverage.
    for (const concept of concepts) {
      if (titleTokens.includes(concept)) termScore += 8;
      if (headingTokens.includes(concept)) termScore += 6;
      if (contentTokens.includes(concept)) termScore += 2;
    }
    let score = termScore;
    if (groupKey && r.groupKey === groupKey) score += 2;
    if (groupKey && r.groupKey === null) score += 1;
    return { ...r, score, termScore };
  });
  scored.sort((a, b) => b.score - a.score);
  return {
    top: scored.filter((c) => c.score > 0).slice(0, 14),
    hasRealMatch: scored.some((c) => c.termScore > 0),
  };
}