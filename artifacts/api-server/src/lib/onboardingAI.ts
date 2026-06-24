import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { openai } from "@workspace/integrations-openai-ai-server";
import { batchProcess } from "@workspace/integrations-openai-ai-server/batch";
import type {
  OnboardingQuestion,
  OnboardingPosition,
} from "@workspace/db";

const MODEL = "gpt-5.4";

// The role-wheel renders four fixed groups. Every generated role, playbook,
// and meeting is assigned one of these (or null for company-wide).
export const GROUP_KEYS = [
  "leadership",
  "management",
  "sales",
  "technicians",
] as const;
export type GroupKey = (typeof GROUP_KEYS)[number];

const GROUP_GUIDANCE = `Assign every role, playbook, and meeting a "groupKey" — one of exactly: "leadership" (owners/executives setting vision and P&L), "management" (managers running daily operations, hiring, finances), "sales" (customer-facing sales, service advisors, account management), "technicians" (the people who do the core hands-on/production work). Use null only for genuinely company-wide items.`;

function newId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

async function chatJson<T>(
  system: string,
  user: string,
  maxTokens = 8192,
): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const completion = await openai.chat.completions.create({
        model: MODEL,
        max_completion_tokens: maxTokens,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      });
      const raw = completion.choices[0]?.message?.content?.trim() ?? "";
      return JSON.parse(raw) as T;
    } catch (err) {
      lastErr = err;
      await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
    }
  }
  throw lastErr instanceof Error
    ? lastErr
    : new Error("AI generation failed after retries");
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((v) => (typeof v === "string" ? v.trim() : ""))
    .filter((v) => v.length > 0);
}

// Each generated question carries a few suggested answers the owner picks from.
// The owner can select MULTIPLE options, so options should be individually
// meaningful (not mutually exclusive forced choices).
const OPTIONS_GUIDANCE = `For every question, also provide an "options" array of 4 to 6 short multiple-choice answers a business owner could pick from. The owner can select MORE THAN ONE option, so make each option an individually meaningful choice rather than mutually exclusive answers. Each option is a brief phrase (not a full sentence, no trailing punctuation), concrete and specific to this industry. The owner can always choose "Other" and type their own, so do not add an "Other" option yourself.`;

// ShopFix is a well-known operating system for automotive repair shops. When the
// business is an auto repair / automotive service shop, the questionnaire and
// generated playbooks should surface these proven shop-management systems so the
// owner can adopt them. Ignore this list for non-automotive businesses.
const SHOPFIX_SYSTEMS = `If (and only if) this is an automotive repair / service shop, make sure the questions, options, and any generated playbooks explicitly reference these proven ShopFix shop-management systems where relevant: keeping waiters from "eating your lunch" (managing waiting customers so they don't kill technician productivity), dropoff process, the Show & Sell process (showing customers worn/failed parts to authorize work), Gross Profit Dollar Per Hour, Overhead Cost Per Hour, a Quality Control system, and the Board System (the shop production board for tracking cars through the bays). Use the exact names of these systems. Do not invent automotive systems that are not relevant, and do not mention any of this for non-automotive businesses.`;

/**
 * Fetches a public web page and returns a cleaned, truncated plain-text version
 * suitable for feeding to the model. Returns "" on any failure (the caller then
 * simply skips pre-fill).
 */
export async function fetchWebsiteText(rawUrl: string): Promise<string> {
  const page = await fetchWebsitePage(rawUrl);
  return page ? htmlToText(page.html).slice(0, 6000) : "";
}

/**
 * Fetches a website and returns both cleaned text and a best-effort logo URL
 * (resolved to an absolute URL). Used during onboarding review so we can both
 * pre-fill answers and grab the company's logo. Returns "" fields on failure.
 */
export async function fetchWebsiteProfile(
  rawUrl: string,
): Promise<{ text: string; logoUrl: string }> {
  const page = await fetchWebsitePage(rawUrl);
  if (!page) return { text: "", logoUrl: "" };
  return {
    text: htmlToText(page.html).slice(0, 6000),
    logoUrl: extractLogoUrl(page.html, page.finalUrl),
  };
}

/**
 * Internal: SSRF-safe fetch of an HTML page. Manually follows redirects so every
 * hop is re-validated. Returns the raw HTML plus the final resolved URL, or null
 * on any failure.
 */
async function fetchWebsitePage(
  rawUrl: string,
): Promise<{ html: string; finalUrl: URL } | null> {
  const trimmed = (rawUrl ?? "").trim();
  if (!trimmed) return null;
  let url = trimmed;
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);
  try {
    let current = parsed;
    for (let hop = 0; hop < 5; hop++) {
      if (!(await isPublicSafeUrl(current))) return null;
      const res = await fetch(current.toString(), {
        signal: controller.signal,
        redirect: "manual",
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; OpsFixOnboarding/1.0)",
          Accept: "text/html,application/xhtml+xml",
        },
      });
      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get("location");
        if (!location) return null;
        try {
          current = new URL(location, current);
        } catch {
          return null;
        }
        continue;
      }
      if (!res.ok) return null;
      const ctype = res.headers.get("content-type") ?? "";
      if (!ctype.includes("html") && !ctype.includes("text")) return null;
      const html = await res.text();
      return { html, finalUrl: current };
    }
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Best-effort logo extraction from page HTML. Prefers Open Graph / Twitter image
 * meta tags, then apple-touch-icon, then any <link rel="...icon">. Resolves the
 * found path to an absolute URL against the page's final URL. Returns "" if none
 * found or the candidate is not a safe http(s) URL.
 */
function extractLogoUrl(html: string, baseUrl: URL): string {
  const head = html.slice(0, 50000);

  const metaContent = (property: string): string | null => {
    const re = new RegExp(
      `<meta[^>]+(?:property|name)=["']${property}["'][^>]*>`,
      "i",
    );
    const tag = head.match(re)?.[0];
    if (!tag) return null;
    return tag.match(/content=["']([^"']+)["']/i)?.[1] ?? null;
  };

  const linkHref = (relPattern: RegExp): string | null => {
    const tags = head.match(/<link[^>]+>/gi) ?? [];
    for (const tag of tags) {
      const rel = tag.match(/rel=["']([^"']+)["']/i)?.[1];
      if (rel && relPattern.test(rel)) {
        const href = tag.match(/href=["']([^"']+)["']/i)?.[1];
        if (href) return href;
      }
    }
    return null;
  };

  const candidate =
    metaContent("og:image") ||
    metaContent("og:image:url") ||
    metaContent("twitter:image") ||
    linkHref(/apple-touch-icon/i) ||
    linkHref(/icon/i);

  if (!candidate) return "";
  try {
    const abs = new URL(candidate, baseUrl);
    if (abs.protocol !== "http:" && abs.protocol !== "https:") return "";
    return abs.toString();
  } catch {
    return "";
  }
}

/**
 * SSRF guard: only allow http(s) URLs whose host resolves entirely to public,
 * routable IP addresses. Blocks loopback, private, link-local, and other
 * reserved ranges (including the cloud metadata endpoint 169.254.169.254).
 */
async function isPublicSafeUrl(url: URL): Promise<boolean> {
  if (url.protocol !== "http:" && url.protocol !== "https:") return false;
  const host = url.hostname.replace(/^\[|\]$/g, "");
  try {
    if (isIP(host)) return !isPrivateAddress(host);
    const records = await lookup(host, { all: true });
    if (records.length === 0) return false;
    return records.every((r) => !isPrivateAddress(r.address));
  } catch {
    return false;
  }
}

function isPrivateAddress(addr: string): boolean {
  const ip = addr.toLowerCase();
  // IPv6 checks (incl. IPv4-mapped form ::ffff:a.b.c.d).
  if (ip.includes(":")) {
    if (ip === "::1" || ip === "::") return true;
    if (ip.startsWith("fe80") || ip.startsWith("fc") || ip.startsWith("fd"))
      return true;
    const mapped = ip.match(/::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return isPrivateIPv4(mapped[1]!);
    return false;
  }
  return isPrivateIPv4(ip);
}

function isPrivateIPv4(ip: string): boolean {
  const parts = ip.split(".").map((p) => Number(p));
  if (parts.length !== 4 || parts.some((p) => !Number.isInteger(p) || p < 0 || p > 255))
    return true;
  const [a, b] = parts as [number, number, number, number];
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true; // link-local + cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // carrier-grade NAT
  if (a >= 224) return true; // multicast + reserved
  return false;
}

function htmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ")
    .trim();
}

export type BasicsInput = {
  industry: string;
  companyName: string;
  size: string;
};

function basicsContext(b: BasicsInput): string {
  return `Industry / type of business: ${b.industry}
Company name: ${b.companyName || "(not provided)"}
Approximate size: ${b.size || "(not provided)"}`;
}

/**
 * Generate a tailored questionnaire (general business questions + contingency /
 * edge-case questions) for the company's industry.
 */
export async function generateQuestionnaire(
  basics: BasicsInput,
): Promise<OnboardingQuestion[]> {
  const system = `You are an operations consultant helping a small/medium business set up an internal operations hub. You ask sharp, concrete questions whose answers will be used to write the company's roles, playbooks/SOPs, meeting rhythm, and core values. Questions must be specific to the company's industry, not generic. Do not use emojis.`;

  const user = `${basicsContext(basics)}

Generate a questionnaire to understand how this specific business operates.
${OPTIONS_GUIDANCE}
${SHOPFIX_SYSTEMS}
Return JSON with this exact shape:
{
  "businessQuestions": [ up to 8 { "question": concise question about how the business runs day to day, who the customers are, how work flows, quality standards, and what "good" looks like, "options": [3-5 short suggested answers] } ],
  "contingencyQuestions": [ up to 6 { "question": concise question about edge cases and emergencies specific to this industry (e.g. a key supplier fails, power or internet goes out, a customer dispute escalates, a critical employee is absent), "options": [3-5 short suggested answers] } ]
}
Each question must be a single plain sentence ending in a question mark. No numbering, no emojis.`;

  const parsed = await chatJson<{
    businessQuestions?: unknown;
    contingencyQuestions?: unknown;
  }>(system, user);

  const business = toQuestions(parsed.businessQuestions, "business");
  const contingency = toQuestions(parsed.contingencyQuestions, "contingency");
  return [...business, ...contingency];
}

/**
 * Normalizes a model-returned array of questions (each either a plain string or
 * an object with "question" and "options") into OnboardingQuestion[].
 */
function toQuestions(
  value: unknown,
  kind: OnboardingQuestion["kind"],
): OnboardingQuestion[] {
  if (!Array.isArray(value)) return [];
  const out: OnboardingQuestion[] = [];
  for (const item of value) {
    let question = "";
    let options: string[] = [];
    if (typeof item === "string") {
      question = item.trim();
    } else if (item && typeof item === "object") {
      question = String((item as any).question ?? "").trim();
      options = asStringArray((item as any).options).slice(0, 6);
    }
    if (!question) continue;
    out.push({
      id: newId("q"),
      question,
      kind,
      ...(options.length ? { options } : {}),
    });
  }
  return out;
}

/**
 * For each listed position, generate role-specific questions. Returns a map of
 * positionId -> questions.
 */
export async function generateRoleQuestions(
  basics: BasicsInput,
  positions: OnboardingPosition[],
): Promise<Record<string, OnboardingQuestion[]>> {
  const system = `You are an operations consultant. For a given job position at a specific company, you write a few sharp questions whose answers will be used to draft that role's responsibilities, KPIs, and playbooks. Keep questions concrete and role-specific. Do not use emojis.`;

  const results = await batchProcess(
    positions,
    async (position) => {
      const user = `${basicsContext(basics)}

Position to define: "${position.title}"
${OPTIONS_GUIDANCE}
${SHOPFIX_SYSTEMS}
Return JSON with this exact shape:
{ "questions": [ 4 to 6 { "question": concise question about what this role is responsible for, how their performance is measured, the key tasks/procedures they own, and how they hand off work, "options": [3-5 short suggested answers] } ] }
Each question is a single plain sentence ending in a question mark. No numbering, no emojis.`;
      const parsed = await chatJson<{ questions?: unknown }>(
        system,
        user,
        2048,
      );
      const questions = toQuestions(parsed.questions, "business");
      return { positionId: position.id, questions };
    },
    { concurrency: 2, retries: 3 },
  );

  const map: Record<string, OnboardingQuestion[]> = {};
  for (const r of results) map[r.positionId] = r.questions;
  return map;
}

/**
 * Given cleaned website text and a set of questions (with options), draft the
 * best answer for each question. Picks one of the question's options where it
 * fits; otherwise writes a short custom answer. Returns a map of
 * questionId -> answer. Only answers it can reasonably support from the site
 * are returned; unknown ones are left out so the owner fills them in.
 */
export async function prefillAnswersFromWebsite(
  basics: BasicsInput,
  websiteText: string,
  questions: OnboardingQuestion[],
): Promise<Record<string, string>> {
  const answerable = questions.filter((q) => q.question.trim().length > 0);
  if (!websiteText.trim() || answerable.length === 0) return {};

  const system = `You are an operations consultant pre-filling a setup questionnaire for a business using only information found on their public website. Only answer when the website gives you reasonable support. If the site says nothing relevant to a question, omit that question entirely - do not guess. When a provided option fits, return that exact option text. Otherwise return a short custom answer (a brief phrase). Do not use emojis.`;

  const questionBlock = answerable
    .map((q) => {
      const opts = (q.options ?? []).length
        ? ` Options: ${(q.options ?? []).join(" | ")}`
        : "";
      return `- id: ${q.id}\n  question: ${q.question}${opts}`;
    })
    .join("\n");

  const user = `${basicsContext(basics)}

Website content (may be noisy/truncated):
"""
${websiteText}
"""

Questions to answer from the website:
${questionBlock}

Return JSON with this exact shape:
{ "answers": { "<question id>": "<chosen option text or a short custom answer>" } }
Only include ids you can reasonably answer from the website. Omit the rest.`;

  let parsed: { answers?: unknown };
  try {
    parsed = await chatJson<{ answers?: unknown }>(system, user);
  } catch {
    return {};
  }

  const raw =
    parsed.answers && typeof parsed.answers === "object"
      ? (parsed.answers as Record<string, unknown>)
      : {};
  const valid = new Set(answerable.map((q) => q.id));
  const out: Record<string, string> = {};
  for (const [id, value] of Object.entries(raw)) {
    if (!valid.has(id)) continue;
    const text = typeof value === "string" ? value.trim() : "";
    if (text) out[id] = text;
  }
  return out;
}

/**
 * Suggests a list of likely job positions for the company based on its website.
 * Returns an empty array on any failure.
 */
export async function suggestPositionsFromWebsite(
  basics: BasicsInput,
  websiteText: string,
): Promise<string[]> {
  if (!websiteText.trim()) return [];
  const system = `You are an operations consultant. From a company's public website, infer the likely internal job positions/roles the business employs. Be realistic for a business of this size and industry. Do not use emojis.`;
  const user = `${basicsContext(basics)}

Website content (may be noisy/truncated):
"""
${websiteText}
"""

Return JSON with this exact shape:
{ "positions": [ 3 to 7 short job titles likely employed at this company ] }
Use plain role titles (e.g. "Service Advisor"). No numbering, no emojis.`;
  try {
    const parsed = await chatJson<{ positions?: unknown }>(system, user, 1024);
    return asStringArray(parsed.positions).slice(0, 8);
  } catch {
    return [];
  }
}

// ----- Content generation -----

export type GeneratedValue = { title: string; description: string };
export type GeneratedMeeting = {
  title: string;
  cadence: string;
  agenda: string;
  owner: string;
  groupKey: string | null;
};
export type GeneratedProfile = {
  company: {
    name: string;
    mission: string;
    vision: string;
    targetMarket: string;
  };
  values: GeneratedValue[];
  meetings: GeneratedMeeting[];
};
export type GeneratedRole = {
  title: string;
  holder: string;
  department: string;
  reportsTo: string | null;
  responsibilities: string;
  kpis: { name: string; target: string }[];
  groupKey: string | null;
};
export type GeneratedPlaybook = {
  title: string;
  category: string;
  description: string;
  steps: string[];
  owner: string;
  groupKey: string | null;
};
export type GeneratedArticle = {
  title: string;
  source: string;
  category: string;
  groupKey: string | null;
  summary: string;
  body: string;
};

function normalizeGroupKey(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const v = value.trim().toLowerCase();
  return (GROUP_KEYS as readonly string[]).includes(v) ? v : null;
}

/**
 * Builds the consolidated context block fed into every content-generation call.
 */
export function buildAnswerContext(args: {
  basics: BasicsInput;
  questions: OnboardingQuestion[];
  answers: Record<string, string>;
  positions: OnboardingPosition[];
  roleQuestions: Record<string, OnboardingQuestion[]>;
  roleAnswers: Record<string, string>;
}): string {
  const { basics, questions, answers, positions, roleQuestions, roleAnswers } =
    args;
  const lines: string[] = [basicsContext(basics), ""];

  const business = questions.filter((q) => q.kind === "business");
  const contingency = questions.filter((q) => q.kind === "contingency");

  if (business.length) {
    lines.push("How the business runs:");
    for (const q of business) {
      const a = (answers[q.id] ?? "").trim();
      if (a) lines.push(`- Q: ${q.question}\n  A: ${a}`);
    }
    lines.push("");
  }
  if (contingency.length) {
    lines.push("Contingency / edge cases:");
    for (const q of contingency) {
      const a = (answers[q.id] ?? "").trim();
      if (a) lines.push(`- Q: ${q.question}\n  A: ${a}`);
    }
    lines.push("");
  }

  if (positions.length) {
    lines.push("Positions and role details:");
    for (const p of positions) {
      lines.push(`Position: ${p.title}`);
      for (const q of roleQuestions[p.id] ?? []) {
        const a = (roleAnswers[q.id] ?? "").trim();
        if (a) lines.push(`  - Q: ${q.question}\n    A: ${a}`);
      }
    }
    lines.push("");
  }

  return lines.join("\n").trim();
}

export async function generateProfile(
  context: string,
): Promise<GeneratedProfile> {
  const system = `You are an operations consultant drafting a company's foundation. Use the company's own answers as the source of truth; infer sensibly where answers are thin, but stay specific to their industry. Do not use emojis.`;
  const user = `Company information and answers:
${context}

${GROUP_GUIDANCE}

Return JSON with this exact shape:
{
  "company": { "name": string, "mission": string, "vision": string, "targetMarket": string },
  "values": [ 4 to 6 { "title": short value name, "description": one or two sentences } ],
  "meetings": [ 3 to 5 { "title": string, "cadence": e.g. "Daily" | "Weekly" | "Monthly" | "Quarterly", "agenda": one or two sentences, "owner": role title, "groupKey": one of "leadership"|"management"|"sales"|"technicians"|null } ]
}`;
  const parsed = await chatJson<any>(system, user);
  const company = parsed.company ?? {};
  return {
    company: {
      name: String(company.name ?? "").trim(),
      mission: String(company.mission ?? "").trim(),
      vision: String(company.vision ?? "").trim(),
      targetMarket: String(company.targetMarket ?? "").trim(),
    },
    values: Array.isArray(parsed.values)
      ? parsed.values
          .map((v: any) => ({
            title: String(v?.title ?? "").trim(),
            description: String(v?.description ?? "").trim(),
          }))
          .filter((v: GeneratedValue) => v.title)
      : [],
    meetings: Array.isArray(parsed.meetings)
      ? parsed.meetings
          .map((m: any) => ({
            title: String(m?.title ?? "").trim(),
            cadence: String(m?.cadence ?? "").trim() || "Weekly",
            agenda: String(m?.agenda ?? "").trim(),
            owner: String(m?.owner ?? "").trim() || "Owner",
            groupKey: normalizeGroupKey(m?.groupKey),
          }))
          .filter((m: GeneratedMeeting) => m.title)
      : [],
  };
}

export async function generateRoles(
  context: string,
): Promise<GeneratedRole[]> {
  const system = `You are an operations consultant drafting an accountability chart. Base roles on the positions and answers provided. Do not use emojis.`;
  const user = `Company information and answers:
${context}

${GROUP_GUIDANCE}

Draft the company's roles. Include one role per listed position, plus any obviously missing leadership/management role. Return JSON with this exact shape:
{ "roles": [ { "title": string, "holder": "Unassigned" unless a name is implied, "department": short department name, "reportsTo": role title this reports to or null, "responsibilities": one paragraph of the role's core responsibilities, "kpis": [ 1 to 3 { "name": string, "target": string } ], "groupKey": one of "leadership"|"management"|"sales"|"technicians"|null } ] }`;
  const parsed = await chatJson<any>(system, user);
  if (!Array.isArray(parsed.roles)) return [];
  return parsed.roles
    .map((r: any) => ({
      title: String(r?.title ?? "").trim(),
      holder: String(r?.holder ?? "").trim() || "Unassigned",
      department: String(r?.department ?? "").trim() || "General",
      reportsTo:
        r?.reportsTo == null ? null : String(r.reportsTo).trim() || null,
      responsibilities: String(r?.responsibilities ?? "").trim(),
      kpis: Array.isArray(r?.kpis)
        ? r.kpis
            .map((k: any) => ({
              name: String(k?.name ?? "").trim(),
              target: String(k?.target ?? "").trim(),
            }))
            .filter((k: { name: string }) => k.name)
        : [],
      groupKey: normalizeGroupKey(r?.groupKey),
    }))
    .filter((r: GeneratedRole) => r.title);
}

export async function generatePlaybooks(
  context: string,
): Promise<GeneratedPlaybook[]> {
  const system = `You are an operations consultant writing standard operating procedures (SOPs). Each playbook must be concrete and actionable, grounded in the company's answers including their contingency/edge cases. Do not use emojis.`;
  const user = `Company information and answers:
${context}

${GROUP_GUIDANCE}
${SHOPFIX_SYSTEMS}

Write the company's core playbooks/SOPs. Cover key day-to-day procedures for the listed roles AND at least two contingency/emergency procedures drawn from the edge-case answers. Return JSON with this exact shape:
{ "playbooks": [ 5 to 9 { "title": string, "category": short category, "description": one or two sentences, "steps": [ 4 to 8 concrete ordered steps as plain sentences ], "owner": role title that owns this, "groupKey": one of "leadership"|"management"|"sales"|"technicians"|null } ] }`;
  const parsed = await chatJson<any>(system, user);
  if (!Array.isArray(parsed.playbooks)) return [];
  return parsed.playbooks
    .map((p: any) => ({
      title: String(p?.title ?? "").trim(),
      category: String(p?.category ?? "").trim() || "General",
      description: String(p?.description ?? "").trim(),
      steps: asStringArray(p?.steps),
      owner: String(p?.owner ?? "").trim() || "Owner",
      groupKey: normalizeGroupKey(p?.groupKey),
    }))
    .filter((p: GeneratedPlaybook) => p.title);
}

export async function generateArticles(
  context: string,
): Promise<GeneratedArticle[]> {
  const system = `You are an operations consultant writing concise internal knowledge-base articles that document company standards. Ground everything in the company's answers. Do not use emojis.`;
  const user = `Company information and answers:
${context}

${GROUP_GUIDANCE}

Write knowledge-base articles documenting company-wide standards and the contingency/emergency procedures. Return JSON with this exact shape:
{ "articles": [ 3 to 5 { "title": string, "source": short source label e.g. "Company Standards", "category": short category, "groupKey": one of "leadership"|"management"|"sales"|"technicians"|null, "summary": one sentence, "body": several short paragraphs of plain text documenting the standard } ] }`;
  const parsed = await chatJson<any>(system, user);
  if (!Array.isArray(parsed.articles)) return [];
  return parsed.articles
    .map((a: any) => ({
      title: String(a?.title ?? "").trim(),
      source: String(a?.source ?? "").trim() || "Company Standards",
      category: String(a?.category ?? "").trim() || "Company-Wide",
      groupKey: normalizeGroupKey(a?.groupKey),
      summary: String(a?.summary ?? "").trim(),
      body: String(a?.body ?? "").trim(),
    }))
    .filter((a: GeneratedArticle) => a.title && a.body);
}
