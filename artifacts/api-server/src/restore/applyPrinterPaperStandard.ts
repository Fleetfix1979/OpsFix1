import { logger } from "../lib/logger";
import { seedArticleByDomain } from "../lib/knowledgeIngest";


const ORG_DOMAIN = "obryanautorepair.com";

// Answers a common question: "We're out of printer paper — what do we do?" We
// order it from Amazon, and an order request needs to be put in with the parts
// department. Kept as a boot updater (not a schema change) so it reaches the
// live O'Bryan org on the next deploy without a migration.
const ARTICLE = {
  title: "What to Do When We're Out of Printer Paper",
  source: "Standard",
  category: "Operations",
  groupKey: null as string | null,
  summary:
    "If we are out of printer paper, we order it from Amazon. Put in an order request with the parts department.",
  body: `If we are out of printer paper, do not buy it on your own. We order printer paper from Amazon.

## What to do
- Put in an order request with the parts department.
- The parts department orders the printer paper from Amazon.`,
};

// Inserts the printer-paper standard only when it is missing. Existing content
// may have been edited in-app and must never be overwritten on boot.
export async function maybeApplyPrinterPaperStandard(): Promise<void> {
  if (!process.env.DATABASE_URL) return;
  try {
    const seeded = await seedArticleByDomain(ORG_DOMAIN, ARTICLE);
    if (!seeded) return;
    const orgId = seeded.organizationId;
    if (!seeded.created) return;

    logger.info({ orgId }, "Applied printer-paper standard");
  } catch (err) {
    logger.error({ err }, "maybeApplyPrinterPaperStandard failed");
  }
}
