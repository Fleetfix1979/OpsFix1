import type { ArticleInput } from "../lib/knowledgeIngest";

// Verbatim wording from the owner-approved Mission / Vision / Core Values PDF.
export const OBRYAN_MISSION =
  "We fix it right the first time, stand behind our work, and take care of the people who trust us with their vehicles.";
export const OBRYAN_VISION =
  "To be the shop our community trusts first — and the place good people build a career.";
export const OBRYAN_CORE_VALUES = [
  { title: "Own It", description: "Full responsibility for outcomes, good or bad. No excuses." },
  { title: "Be Customer-First", description: "Trust, transparency, and going the extra mile. The customer is why we exist." },
  { title: "Right the First Time", description: "Every repair matters. Precision and quality, no shortcuts." },
  { title: "Your Best, Better Every Day", description: "Tools, training, skills — we get better every day. Training isn't optional, it's the standard." },
  { title: "All for the Team", description: "We win together. Every role matters; nobody puts self over the mission." },
  { title: "Never Compromise Safety", description: "Clean, safe, well-equipped shops. Strong teams are built on solid ground." },
  { title: "Serve the Community", description: "We give back and show up. This shop is a pillar in Pittsburg." },
] as const;

export const MISSION_VISION_FAQ_BODY =
  `## What is the O'Bryan Auto Repair mission?\n\n${OBRYAN_MISSION}\n\n## What is the O'Bryan Auto Repair vision?\n\n${OBRYAN_VISION}`;

export const MISSION_VALUES_ARTICLE: ArticleInput = {
  title: "O'Bryan Auto Repair - Mission, Vision & Core Values",
  source: "Standard",
  category: "Company",
  groupKey: null,
  summary: `Mission: ${OBRYAN_MISSION} Vision: ${OBRYAN_VISION} Core values: the O'BRYANS Way.`,
  body: `# O'Bryan Auto Repair — Mission, Vision & Core Values

## Our Mission

${OBRYAN_MISSION}

## Our Vision

${OBRYAN_VISION}

## Our Core Values — The O'BRYANS Way

${OBRYAN_CORE_VALUES.map((value, i) => `### ${"OBRYANS"[i]} — ${value.title}\n\n${value.description}`).join("\n\n")}
`,
};

// Only these two sections are replaced; all other handbook wording is preserved.
export function updateHandbookMissionVision(body: string): string {
  return body
    .replace(/(## Mission Statement\n\n)[\s\S]*?(?=\n\n## |$)/, `$1${OBRYAN_MISSION}`)
    .replace(/(## Vision Statement\n\n)[\s\S]*?(?=\n\n## |$)/, `$1${OBRYAN_VISION}`);
}

export function updateOfficialMissionAnswer(body: string): string {
  return body.replace(
    /(## What is our official company mission statement\?\n\n)[\s\S]*?(?=\n\n## |$)/,
    `$1${OBRYAN_MISSION}`,
  );
}
