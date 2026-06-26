// AUTO-GENERATION TOOL (dev-only).
// Parses the O'Bryan shop-floor Q&A source files in attached_assets/ and emits
// a committed TypeScript data module consumed by the maybeApplyShopFaq boot
// updater. Re-run after adding/altering source files:
//   node artifacts/api-server/scripts/genShopFaq.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../../..");
const srcDir = path.join(repoRoot, "attached_assets");
const outFile = path.join(__dirname, "../src/restore/shopFaqData.ts");

const EMOJI =
  "[\\u{1F000}-\\u{1FAFF}\\u{2600}-\\u{27BF}\\u{2300}-\\u{23FF}\\u{2B00}-\\u{2BFF}\\u{2190}-\\u{21FF}\\u{FE0F}\\u{200D}]";
const emojiGlobal = new RegExp(EMOJI, "gu");
const emojiStart = new RegExp("^" + EMOJI, "u");
// OpsFix structural sub-labels: boundaries that split Q&A blocks but never name
// a section (covers "Off-the-Wall Variations" and "Off-the-Wall & Lazy
// Variations", with or without a leading emoji once cleaned).
const SUBLABEL = /^(the core baseline tracker|off-the-wall.*variations?)$/i;

function cleanSection(line) {
  let s = line.replace(emojiGlobal, "").trim();
  s = s.replace(/\s*\(\s*\d+\s*[–-]\s*\d+\s*\)\s*$/u, "").trim(); // drop (1–50)
  s = s.replace(/^Category\s*\d*\s*:\s*/i, "").trim(); // drop "Category 1:" / "Category:"
  s = s.replace(/\s{2,}/g, " ").trim();
  return s;
}

function normalizeText(t) {
  return t.trim().replace(/\s+/g, " ");
}

const files = fs
  .readdirSync(srcDir)
  .filter((f) => /^Pasted-.*\.txt$/.test(f))
  .sort();

const sections = new Map(); // title -> { qa: [{q,a}], seen:Set }
let total = 0;
let usedFiles = 0;

for (const f of files) {
  const raw = fs.readFileSync(path.join(srcDir, f), "utf8");
  const answerCount = (raw.match(/Answer:/g) || []).length;
  if (answerCount < 3) continue; // skip non-FAQ source files
  usedFiles++;

  let norm = raw
    .replace(/\r/g, "")
    .replace(/\*\*/g, "") // strip markdown bold so **Question:** / **Answer:** parse cleanly
    .replace(/Question:/g, "\nQuestion:")
    .replace(/Answer:/g, "\nAnswer:")
    .replace(new RegExp("(" + EMOJI + ")", "gu"), "\n$1");

  const lines = norm.split("\n");
  let section = null;
  let state = null; // 'q' | 'a'
  let curQ = "";
  let curA = "";
  let pendingHeader = null; // fallback header (non-emoji) preceding first question

  const looksLikeHeader = (s) => s.length > 0 && s.length <= 80 && !/[.!?]$/.test(s);

  const flush = () => {
    const q = normalizeText(curQ);
    const a = normalizeText(curA);
    if (q && a) {
      const title = section || "Shop Floor FAQ";
      if (!sections.has(title)) sections.set(title, { qa: [], seen: new Set() });
      const bucket = sections.get(title);
      const key = q.toLowerCase();
      if (!bucket.seen.has(key)) {
        bucket.seen.add(key);
        bucket.qa.push({ q, a });
        total++;
      }
    }
    curQ = "";
    curA = "";
  };

  for (const line of lines) {
    const t = line.trim();
    if (!t) continue;
    if (/^Question:/.test(t)) {
      flush();
      if (!section && pendingHeader) section = cleanSection(pendingHeader);
      pendingHeader = null;
      state = "q";
      curQ = t.replace(/^Question:\s*/, "");
    } else if (/^Answer:/.test(t)) {
      state = "a";
      curA = t.replace(/^Answer:\s*/, "");
    } else if (emojiStart.test(t)) {
      flush();
      state = null;
      pendingHeader = null;
      const cleaned = cleanSection(t);
      // Emoji-led structural sub-labels are boundaries, not section names.
      if (cleaned && !SUBLABEL.test(cleaned)) section = cleaned;
    } else if (/^#{1,6}\s/.test(t)) {
      // Markdown header line: ends the current Q&A so structure text never leaks
      // into an answer. Level 1/2 headers can name a section (e.g. "## Category
      // 2: ..."); deeper headers (### "Off-the-Wall Variations") are sub-labels.
      flush();
      state = null;
      pendingHeader = null;
      const cleaned = cleanSection(t.replace(/^#{1,6}\s*/, ""));
      if (/^#{1,2}\s/.test(t) && cleaned) section = cleaned;
    } else if (/^-{3,}$/.test(t)) {
      // Markdown horizontal rule separating blocks: just a boundary.
      flush();
      state = null;
      pendingHeader = null;
    } else if (/^[^\p{L}\p{N}]*Category\b\s*\d*\s*:/iu.test(t)) {
      // Category header without a recognized leading emoji ("Category: Name" or
      // "Category 2: Name"): still a section.
      flush();
      state = null;
      pendingHeader = null;
      section = cleanSection(t);
    } else if (SUBLABEL.test(t)) {
      // OpsFix structural sub-labels (plain-text variant): boundary, not content.
      flush();
      state = null;
      pendingHeader = null;
    } else if (state === "q") {
      curQ += " " + t;
    } else if (state === "a") {
      curA += " " + t;
    } else if (state === null && looksLikeHeader(t)) {
      pendingHeader = t;
    }
  }
  flush();
}

const articles = [];
for (const [title, bucket] of sections) {
  if (!bucket.qa.length) continue;
  articles.push({
    title,
    category: "Shop Floor FAQ",
    summary: `Quick, direct answers about ${title.toLowerCase()} for the shop floor and field crews.`,
    qa: bucket.qa,
  });
}

const banner = `// AUTO-GENERATED by artifacts/api-server/scripts/genShopFaq.mjs — do not edit by hand.
// Source: attached_assets/Pasted-*.txt (O'Bryan shop-floor Q&A knowledge dump).
// Re-run: node artifacts/api-server/scripts/genShopFaq.mjs
export interface ShopFaqArticle {
  title: string;
  category: string;
  summary: string;
  qa: { q: string; a: string }[];
}

export const SHOP_FAQ_ARTICLES: ShopFaqArticle[] = ${JSON.stringify(
  articles,
  null,
  2,
)};
`;

fs.writeFileSync(outFile, banner, "utf8");

console.log(`Files used: ${usedFiles}`);
console.log(`Articles: ${articles.length}`);
console.log(`Total Q&A: ${total}`);
console.log("--- sections ---");
for (const a of articles) console.log(`${a.qa.length.toString().padStart(4)}  ${a.title}`);
