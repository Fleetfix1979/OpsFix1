// AUTO-GENERATION TOOL (dev-only).
// Parses the O'Bryan Companies Employee Handbook PDF into section-level knowledge
// data consumed by the maybeApplyHandbook boot updater. Re-run after replacing
// the source PDF:
//   node artifacts/api-server/scripts/genHandbook.mjs
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../../..");
const srcDir = path.join(repoRoot, "attached_assets");
const outFile = path.join(__dirname, "../src/restore/handbookData.ts");

const pdf = fs
  .readdirSync(srcDir)
  .find((f) => /Handbook.*\.pdf$/i.test(f));
if (!pdf) {
  console.error("No handbook PDF found in attached_assets/");
  process.exit(1);
}

// Ordered curated structure: each section knows its parent Part. We derive the
// Part from this map (instead of scanning the document's Part headers, which are
// inconsistent in the source — duplicate "VII", missing "I").
const STRUCTURE = [
  ["Introduction", [
    "Organization Description", "Mission Statement", "Vision Statement",
    "Welcome", "Handbook Key Points", "At-Will Employment",
    "Purpose of the Handbook",
  ]],
  ["New Employee Information", [
    "Workers' Compensation Insurance", "Employee Relations",
    "Employment Classifications", "Introductory Period",
    "Hours of Operation/Work Schedules", "Rest and Meal Periods",
    "Pay Schedule/Paydays", "Time Keeping System", "Personal Data Changes",
    "Employee Files and Disclosure of Information",
  ]],
  ["Benefits", [
    "Employee Benefits", "Sign On Bonus", "Paid Time Off (PTO)", "Holidays",
    "Wellness Days", "Bereavement", "Personal Leave of Absence",
  ]],
  ["Compensation", [
    "Pay Correction Policy", "Overtime Policy", "Salary Administration",
  ]],
  ["Health and Safety", [
    "Drug Free Workplace", "Alcohol", "Illegal Drugs", "Disciplinary Action",
    "Searches", "Drug and Alcohol Testing", "Physical/Medical Examinations",
    "Safety", "Guns and Weapons in the Workplace",
    "Workplace Violence Prevention", "Sexual and Other Unlawful Harassment",
    "Other Types of Harassment", "Emergency Conditions",
    "Visitors in the Workplace",
  ]],
  ["Workplace Conduct", [
    "Attendance and Punctuality Policy", "Business Ethics and Conduct",
    "Personal Relationships in the Workplace",
    "Confidential Information/Non-Disclosure", "Conflict of Interest",
    "Customer Service", "Dress Code/Personal Appearance",
    "Computer, Email and Internet Usage", "Right to Monitor and Consequences",
    "Use of Phone and Mail Systems", "Use of Company Cell Phone While Driving",
    "Use of Personal Communication Devices", "Use of Equipment and Vehicles",
    "Outside Employment", "General Standards of Conduct",
    "Disciplinary Procedures/Progressive Discipline", "Business Travel Expenses",
  ]],
  ["Additional Information", [
    "Workplace Monitoring", "Bulletin Boards",
    "Solicitation and Distribution of Literature",
  ]],
  ["Internal Communications", [
    "Problem Solving Process", "Suggestion Program",
  ]],
  ["Career Development", [
    "Job and Performance Evaluation", "Job Posting and Employee Referrals",
    "Training Reimbursement",
  ]],
  ["End of Employment", ["Employment Termination"]],
];

const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

// Flat lookup of canonical sections.
const canon = [];
for (const [part, sections] of STRUCTURE) {
  for (const title of sections) canon.push({ part, title, n: norm(title) });
}

function matchSection(line, seen) {
  // Real body headings are short, contain no digits, and stand alone. Every
  // table-of-contents entry and page-number line contains a digit, so excluding
  // digits cleanly removes the TOC and footers.
  if (line.length > 60 || /\d/.test(line)) return null;
  const nl = norm(line);
  if (!nl) return null;
  for (const c of canon) {
    if (seen.has(c.title)) continue;
    if (nl === c.n) return c;
    // Tolerate a short trailing/leading variation (e.g. body adds "Benefits"),
    // but only when the lengths are close so body sentences don't false-match.
    if (
      c.n.length >= 8 &&
      Math.abs(nl.length - c.n.length) <= 10 &&
      (nl.startsWith(c.n) || c.n.startsWith(nl))
    ) {
      return c;
    }
  }
  return null;
}

const raw = execFileSync("pdftotext", ["-layout", path.join(srcDir, pdf), "-"], {
  encoding: "utf8",
  maxBuffer: 64 * 1024 * 1024,
});

const lines = raw.replace(/\f/g, "\n").replace(/\r/g, "").split("\n");

const found = new Map(); // title -> { part, title, body: string[] }
const seen = new Set();
let cur = null;

for (const rawLine of lines) {
  const t = rawLine.trim();
  if (cur && /^(employee acknowledgment|acknowledgment of receipt)/i.test(t)) {
    break; // stop before the signature/acknowledgment forms
  }
  const m = matchSection(t, seen);
  if (m) {
    cur = { part: m.part, title: m.title, body: [] };
    found.set(m.title, cur);
    seen.add(m.title);
    continue;
  }
  if (!cur) continue;
  if (!t) {
    if (cur.body.length && cur.body[cur.body.length - 1] !== "") cur.body.push("");
    continue;
  }
  if (/^\d{1,3}$/.test(t)) continue; // page numbers
  cur.body.push(t.replace(/^●\s*/, "- "));
}

function cleanBody(arr) {
  return arr
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// Group into one article per Part, one chunk per section.
const articles = [];
for (const [part, sections] of STRUCTURE) {
  const secs = [];
  for (const title of sections) {
    const f = found.get(title);
    if (!f) continue;
    const body = cleanBody(f.body);
    if (body.length < 15) continue; // drop empty/merged-away sections
    secs.push({ heading: title, content: body });
  }
  if (!secs.length) continue;
  articles.push({
    title: `Employee Handbook: ${part}`,
    category: part,
    summary: `O'Bryan Companies Employee Handbook — ${part.toLowerCase()} policies and what they mean for employees.`,
    sections: secs,
  });
}

const banner = `// AUTO-GENERATED by artifacts/api-server/scripts/genHandbook.mjs — do not edit by hand.
// Source: attached_assets/${pdf} (O'Bryan Companies Employee Handbook, Dec 2023).
// Re-run: node artifacts/api-server/scripts/genHandbook.mjs
export interface HandbookSection {
  heading: string;
  content: string;
}

export interface HandbookArticle {
  title: string;
  category: string;
  summary: string;
  sections: HandbookSection[];
}

export const HANDBOOK_ARTICLES: HandbookArticle[] = ${JSON.stringify(
  articles,
  null,
  2,
)};
`;

fs.writeFileSync(outFile, banner, "utf8");

console.log(`Source PDF: ${pdf}`);
console.log(`Articles (parts): ${articles.length}`);
let totalSecs = 0;
for (const a of articles) {
  totalSecs += a.sections.length;
  console.log(`  ${a.category} (${a.sections.length})`);
  for (const s of a.sections) console.log(`      - ${s.heading} [${s.content.length} chars]`);
}
console.log(`Total sections (chunks): ${totalSecs}`);
const missing = canon.filter((c) => !found.has(c.title)).map((c) => c.title);
if (missing.length) console.log(`Not found: ${missing.join(" | ")}`);
