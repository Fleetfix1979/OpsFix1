import { logger } from "../lib/logger";
import { seedArticleByDomain } from "../lib/knowledgeIngest";


const ORG_DOMAIN = "obryanautorepair.com";

// Answers a common question: "What size paper is in the printer?" It is standard
// letter size, 8.5" x 11". Kept as a boot updater (not a schema change) so it
// reaches the live O'Bryan org on the next deploy without a migration.
const ARTICLE = {
  title: "What Size Paper Is in the Printer",
  source: "Standard",
  category: "Operations",
  groupKey: null as string | null,
  summary:
    'The paper in the printer is standard letter size, 8.5" x 11".',
  body: `If someone asks what size paper is in the printer, the answer is 8.5" x 11" (standard letter size).`,
};

// Inserts the printer-paper-size standard only when it is missing. Existing
// content may have been edited in-app and must never be overwritten on boot.
export async function maybeApplyPrinterPaperSizeStandard(): Promise<void> {
  if (!process.env.DATABASE_URL) return;
  try {
    const seeded = await seedArticleByDomain(ORG_DOMAIN, ARTICLE);
    if (!seeded) return;
    const orgId = seeded.organizationId;
    if (!seeded.created) return;

    logger.info({ orgId }, "Applied printer-paper-size standard");
  } catch (err) {
    logger.error({ err }, "maybeApplyPrinterPaperSizeStandard failed");
  }
}
