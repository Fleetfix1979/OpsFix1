import { tokenize } from "./assistantRetrieval";

/**
 * Conversational narrowing for Ask the Playbook (spec:
 * opsfix-ask-narrowing-spec-2026-12-11.md).
 *
 * Broad questions ("script") flood the direct-answer path and one-word
 * questions ("Penske") dead-end in the coverage check. This module is the
 * navigation layer that sits on top of the existing matcher: it groups the
 * candidate entries a question matches and plans ONE short clarifying
 * question with tappable choices, derived from the entries themselves
 * (titles + categories). It never writes answer text: when the flow reaches
 * an entry, the route serves that entry's stored body word-for-word
 * (see verbatimResult). If the flow cannot reach an entry, the route falls
 * back to the existing "Not in your Playbook" behavior — nothing is invented.
 */

export type NarrowingCandidate = {
  articleId: number;
  title: string;
  source: string;
  category: string;
  groupKey: string | null;
  score: number;
};

export type NarrowingChoice = {
  key: string;
  label: string;
  count: number;
};

export type NarrowingPlan =
  | { kind: "entry"; entry: NarrowingCandidate }
  | { kind: "list"; entries: NarrowingCandidate[]; remaining: number }
  | {
      kind: "choices";
      question: string;
      choices: NarrowingChoice[];
      remaining: number;
    };

/** The direct-answer path shows at most 6 documents; more plausible matches
 * than that means the question is broader than one answer. */
export const DIRECT_ANSWER_LIMIT = 6;
/** After this many narrowing questions, show the title list instead. */
export const MAX_NARROWING_DEPTH = 3;
/** A title list is only useful when it is short enough to scan. */
export const NARROWING_LIST_LIMIT = 5;
/** How many tappable choices one clarifying question offers at most. */
export const MAX_CHOICES = 5;

/** Title words (single tokens and adjacent pairs) that can split a set. */
export function titleTerms(title: string): string[] {
  const tokens = tokenize(title);
  const terms = new Set<string>(tokens);
  for (let i = 0; i + 1 < tokens.length; i++) {
    terms.add(`${tokens[i]} ${tokens[i + 1]}`);
  }
  return [...terms];
}

function candidateMatchesKey(candidate: NarrowingCandidate, key: string): boolean {
  if (key.startsWith("cat:")) return candidate.category === key.slice(4);
  if (key.startsWith("term:")) return titleTerms(candidate.title).includes(key.slice(5));
  return false;
}

/**
 * Apply the picked choice keys in order. A key that would empty the set
 * (stale or tampered state) is ignored rather than dead-ending the flow.
 */
export function applyNarrowingPath(
  candidates: NarrowingCandidate[],
  path: string[],
): NarrowingCandidate[] {
  let current = candidates;
  for (const key of path.slice(0, MAX_NARROWING_DEPTH)) {
    let next: NarrowingCandidate[];
    if (key.startsWith("rest:")) {
      // "Something else": everything the offered choices did NOT cover. The
      // offered keys ride inside this key so the branch stays reproducible
      // without server-side state.
      const offered = key.slice(5).split("|").map(decodeURIComponent);
      next = current.filter(
        (c) => !offered.some((k) => candidateMatchesKey(c, k)),
      );
    } else {
      next = current.filter((c) => candidateMatchesKey(c, key));
    }
    if (next.length) current = next;
  }
  return current;
}

type Discriminator = { key: string; label: string; ids: Set<number> };

function discriminators(
  candidates: NarrowingCandidate[],
  excludedTerms: Set<string>,
): Discriminator[] {
  const byKey = new Map<string, Discriminator>();
  const add = (key: string, label: string, articleId: number) => {
    const existing = byKey.get(key);
    if (existing) existing.ids.add(articleId);
    else byKey.set(key, { key, label, ids: new Set([articleId]) });
  };
  for (const candidate of candidates) {
    if (candidate.category) {
      add(`cat:${candidate.category}`, candidate.category, candidate.articleId);
    }
    for (const term of titleTerms(candidate.title)) {
      if (excludedTerms.has(term)) continue;
      // A pair containing an already-asked word adds noise, not signal.
      if (term.split(" ").some((word) => excludedTerms.has(word))) continue;
      add(`term:${term}`, term, candidate.articleId);
    }
  }
  return [...byKey.values()];
}

function humanize(term: string): string {
  return term.charAt(0).toUpperCase() + term.slice(1);
}

function clarifyingQuestion(rootQuestion: string, depth: number): string {
  const words = rootQuestion.trim().split(/\s+/).filter(Boolean);
  if (depth === 0 && words.length === 1) {
    return `What kind of ${words[0]} do you mean?`;
  }
  return depth === 0 ? "Which topic fits best?" : "Which one fits best?";
}

/**
 * Decide the next narrowing step for a candidate set. `path` holds the
 * choice keys picked so far; `rootQuestion` is the original question.
 * Returns null when there is nothing to narrow (no candidates) — the caller
 * keeps the existing miss behavior.
 */
export function planNarrowing(
  rootQuestion: string,
  candidates: NarrowingCandidate[],
  path: string[],
): NarrowingPlan | null {
  if (!candidates.length) return null;
  const remaining = applyNarrowingPath(candidates, path);
  if (!remaining.length) return null;
  if (remaining.length === 1) return { kind: "entry", entry: remaining[0]! };
  const depth = Math.min(path.length, MAX_NARROWING_DEPTH);
  if (remaining.length <= NARROWING_LIST_LIMIT || depth >= MAX_NARROWING_DEPTH) {
    return {
      kind: "list",
      entries: remaining.slice(0, NARROWING_LIST_LIMIT),
      remaining: remaining.length,
    };
  }
  const excluded = new Set<string>([
    ...tokenize(rootQuestion),
    ...path
      .filter((key) => key.startsWith("term:"))
      .map((key) => key.slice(5)),
  ]);
  const total = remaining.length;
  const splits = discriminators(remaining, excluded)
    .filter((d) => d.ids.size >= 2 && d.ids.size < total)
    // Best split first: branches near half the set separate the most.
    .sort(
      (a, b) =>
        b.ids.size * (total - b.ids.size) - a.ids.size * (total - a.ids.size) ||
        b.ids.size - a.ids.size ||
        a.label.localeCompare(b.label),
    );
  const picked: Discriminator[] = [];
  const seenSets: string[] = [];
  for (const split of splits) {
    if (picked.length >= MAX_CHOICES) break;
    const signature = [...split.ids].sort((a, b) => a - b).join(",");
    if (seenSets.includes(signature)) continue; // same branch, different word
    seenSets.push(signature);
    picked.push(split);
  }
  // Entries no offered choice covers must stay reachable: they collect under
  // a "Something else" choice. If the cap is full, the weakest split makes
  // room for it.
  let covered = new Set(picked.flatMap((d) => [...d.ids]));
  if (covered.size < total && picked.length >= MAX_CHOICES) {
    picked.pop();
    covered = new Set(picked.flatMap((d) => [...d.ids]));
  }
  const choices: NarrowingChoice[] = picked.map((split) => ({
    key: split.key,
    label: split.key.startsWith("cat:") ? split.label : humanize(split.label),
    count: split.ids.size,
  }));
  if (covered.size < total) {
    choices.push({
      key: `rest:${picked.map((d) => encodeURIComponent(d.key)).join("|")}`,
      label: "Something else",
      count: total - covered.size,
    });
  }
  if (!choices.length) {
    // Nothing splits the set further; the title list is the only way forward.
    return {
      kind: "list",
      entries: remaining.slice(0, NARROWING_LIST_LIMIT),
      remaining: remaining.length,
    };
  }
  return {
    kind: "choices",
    question: clarifyingQuestion(rootQuestion, depth),
    choices,
    remaining: remaining.length,
  };
}

/**
 * Trigger: does this fresh question enter the narrowing flow instead of the
 * direct-answer path?
 * - Short (1–2 content words) with at least one match: narrow — a one-word
 *   question can never carry enough intent for the coverage check, which is
 *   why "Penske" dead-ended. One match serves that entry verbatim; a few
 *   matches become a short title list.
 * - Broad: more plausible matches than the direct path can show (6) and no
 *   dominant match. A match dominates when its title contains every query
 *   word, or its score is at least 1.6x the runner-up — "what are the penske
 *   contract rates" keeps its direct answer either way.
 */
export function shouldNarrow(question: string, candidates: NarrowingCandidate[]): boolean {
  if (!candidates.length) return false;
  const terms = tokenize(question);
  if (terms.length <= 2) return true;
  if (candidates.length <= DIRECT_ANSWER_LIMIT) return false;
  const [top, second] = candidates;
  const titleMatch = candidates.some((candidate) => {
    const titleTokens = new Set(tokenize(candidate.title));
    return terms.every((term) => titleTokens.has(term));
  });
  if (titleMatch) return false;
  if (second && top!.score >= second.score * 1.6) return false;
  return true;
}

/**
 * The terminal narrowing answer: the entry itself, word-for-word. `answer`
 * is the stored body exactly as authored — no generation, no summary, no
 * reformatting — with a single citation back to the entry.
 */
export function verbatimResult(article: {
  id: number;
  title: string;
  source: string;
  body: string;
  attachments: { name: string; url: string }[];
}) {
  return {
    answer: article.body,
    citations: [
      { articleId: article.id, title: article.title, source: article.source, heading: "" },
    ],
    attachments: article.attachments,
  };
}
