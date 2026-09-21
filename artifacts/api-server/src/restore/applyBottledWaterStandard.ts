import { logger } from "../lib/logger";
import { seedArticleByDomain } from "../lib/knowledgeIngest";


const ORG_DOMAIN = "obryanautorepair.com";

// Answers a common question: "We're out of bottled water — what do we do?" The
// shop supplies it, and an order request can be put in with the parts department
// to buy it from Walmart. Kept as a boot updater (not a schema change) so it
// reaches the live O'Bryan org on the next deploy without a migration.
const ARTICLE = {
  title: "What to Do When We're Out of Bottled Water",
  source: "Standard",
  category: "Operations",
  groupKey: null as string | null,
  summary:
    "If we are out of bottled water at the shop, the shop supplies it. Put in an order request with the parts department to buy it from Walmart.",
  body: `If we are out of bottled water at the shop, do not buy it on your own or go without. The shop supplies the bottled water.

## What to do
- The shop supplies bottled water, so it gets restocked through the shop, not out of pocket.
- Put in an order request with the parts department to buy more.
- The parts department buys the bottled water from Walmart.`,
};

// Idempotently inserts the bottled-water standard article and its chunks for the
// O'Bryan org. Runs on every boot but only writes when the content differs, so
// the article id stays stable (citations reference it). The seed restore skips
// an already-populated production org, so this is how the live workspace gets
// the doc.
export async function maybeApplyBottledWaterStandard(): Promise<void> {
  if (!process.env.DATABASE_URL) return;
  try {
    const seeded = await seedArticleByDomain(ORG_DOMAIN, ARTICLE);
    if (!seeded) return;
    const orgId = seeded.organizationId;
    if (!seeded.created) return;

    logger.info({ orgId }, "Applied bottled-water standard");
  } catch (err) {
    logger.error({ err }, "maybeApplyBottledWaterStandard failed");
  }
}
