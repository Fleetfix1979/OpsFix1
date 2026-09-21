import { logger } from "../lib/logger";
import { seedArticleByDomain } from "../lib/knowledgeIngest";


const ORG_DOMAIN = "obryanautorepair.com";

// Answers a common scheduling question: "Can I take an early or late lunch?"
// Lunch times are set for specific operational reasons and must be followed, so
// the default answer is no — any exception needs a manager's approval in
// advance. Kept as a boot updater (not a schema change) so it reaches the live
// O'Bryan org on the next deploy without a migration.
const ARTICLE = {
  title: "Can I Take an Early or Late Lunch?",
  source: "Standard",
  category: "Human Resources",
  groupKey: null as string | null,
  summary:
    "Lunch times are set for specific operational reasons and must be followed. If someone asks to take an early or late lunch, the answer is no unless a manager approves it in advance.",
  body: `If someone asks whether they can take an early or a late lunch, the answer is no.

Lunch times are set for specific reasons and must be followed for operations to work. Everyone's schedule is coordinated so the shop keeps running while people are out — shifting your lunch early or late throws that off.

## The rule
- Take your lunch at your set time. Do not take it early or late on your own.
- If there is a genuine need to change your lunch time, get it approved by a manager in advance.
- Without manager approval, stick to your scheduled lunch time.`,
};

// Idempotent: upserts the lunch-time standard article and its chunks for the
// O'Bryan org. Runs on every boot but only writes when the content differs, so
// the article id stays stable (citations reference it). The seed restore skips
// an already-populated production org, so this is how the live workspace gets
// the doc.
export async function maybeApplyLunchTimeStandard(): Promise<void> {
  if (!process.env.DATABASE_URL) return;
  try {
    const seeded = await seedArticleByDomain(ORG_DOMAIN, ARTICLE);
    if (!seeded) return;
    const orgId = seeded.organizationId;
    if (!seeded.created) return;

    logger.info({ orgId }, "Applied lunch-time standard");
  } catch (err) {
    logger.error({ err }, "maybeApplyLunchTimeStandard failed");
  }
}
