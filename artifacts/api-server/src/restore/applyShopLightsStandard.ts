import { logger } from "../lib/logger";
import { seedArticleByDomain } from "../lib/knowledgeIngest";


const ORG_DOMAIN = "obryanautorepair.com";

// Answers a common question: "How do I shut down the shop lights?" There are
// two light switches by the breaker panel and one switch in the parts room by
// the refrigerator. Kept as a boot updater (not a schema change) so it reaches
// the live O'Bryan org on the next deploy without a migration.
const ARTICLE = {
  title: "How to Shut Down the Shop Lights",
  source: "Standard",
  category: "Operations",
  groupKey: null as string | null,
  summary:
    "To shut down the shop lights: flip the two light switches by the breaker panel, and flip the switch in the parts room next to the refrigerator.",
  body: `## How to shut down the shop lights

To shut down the shop lights at the end of the day, there are three light switches in two locations:

- **By the breaker panel:** there are two light switches. Flip both off.
- **In the parts room:** there is one switch next to the refrigerator. Flip it off.

## Steps to turn off the shop lights

1. Go to the breaker panel and flip both light switches off.
2. Go to the parts room and flip the switch by the refrigerator off.
3. Confirm the shop lights are fully out before locking up.`,
};

// Idempotent: upserts the shop-lights standard article and its chunks for the
// O'Bryan org. Runs on every boot but only writes when the content differs, so
// the article id stays stable (citations reference it). The seed restore skips
// an already-populated production org, so this is how the live workspace gets
// the doc.
export async function maybeApplyShopLightsStandard(): Promise<void> {
  if (!process.env.DATABASE_URL) return;
  try {
    const seeded = await seedArticleByDomain(ORG_DOMAIN, ARTICLE);
    if (!seeded) return;
    const orgId = seeded.organizationId;
    if (!seeded.created) return;

    logger.info({ orgId }, "Applied shop-lights standard");
  } catch (err) {
    logger.error({ err }, "maybeApplyShopLightsStandard failed");
  }
}
