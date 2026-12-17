/**
 * Basics search index — OpsFix Direction #2.
 * One index over the audited surface only: Basics positions/steps, the
 * three standards views, and Compass ONCE (item 4: one record per
 * position, search returns it once — never both doors). Unreviewed
 * sections / Playbooks / Knowledge / Memos are NOT indexed; they sit
 * behind the audit gate (item 5) and never surface as document dumps.
 * A process question lands on the operation card: e.g. "deposit" returns
 * the Sales Step 4 Deposit card first.
 */
import { FLOW_POSITIONS, stepHash } from "./flow-data";
import { STANDARDS_VIEWS } from "./standards-data";

export interface BasicsSearchResult {
  id: string;
  title: string;
  detail: string;
  href: string;
}

const INDEX: BasicsSearchResult[] = [
  ...FLOW_POSITIONS.flatMap((position) => [
    {
      id: `position-${position.id}`,
      title: `${position.label} — The Basics`,
      detail: `${position.steps.length} steps`,
      href: `/flow/${position.id}`,
    },
    ...position.steps.map((step) => ({
      id: `step-${position.id}-${step.id}`,
      title: `${position.label} Step ${step.number} — ${step.label}`,
      detail: "The Basics",
      href: `/flow/${position.id}#${stepHash(step)}`,
    })),
  ]),
  ...STANDARDS_VIEWS.map((view) => ({
    id: `standards-${view.id}`,
    title: view.label,
    detail: view.audience,
    href: `/standards/${view.id}`,
  })),
  // Compass appears exactly once in search, however many position
  // records sit below the Basics (Direction #2 item 4).
  {
    id: "compass",
    title: "Compass",
    detail: "Vision, values, and goals — one record per position, below the Basics",
    href: "/compass",
  },
];

export function searchBasics(query: string): BasicsSearchResult[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const scored = INDEX.map((entry) => {
    const title = entry.title.toLowerCase();
    let score = -1;
    if (title === q) score = 100;
    else if (title.includes(q)) score = 80;
    else if (entry.detail.toLowerCase().includes(q)) score = 40;
    // Step-label match beats position/section matches so "deposit" lands
    // on the Deposit card, not a list.
    if (entry.id.startsWith("step-") && title.includes(q)) score += 10;
    return { entry, score };
  }).filter((s) => s.score >= 0);
  scored.sort((a, b) => b.score - a.score);
  return scored.map((s) => s.entry);
}
