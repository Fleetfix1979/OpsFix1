import { seedArticleByDomain } from "../lib/knowledgeIngest";
import { logger } from "../lib/logger";
import { SYNCHRONY_PROCESSING_STANDARD } from "./synchronyProcessingStandard";

// Insert once; subsequent manager edits and their search chunks survive startup.
export async function maybeApplySynchronyProcessingStandard(): Promise<void> {
  if (!process.env.DATABASE_URL) return;
  try {
    const seeded = await seedArticleByDomain(
      "obryanautorepair.com",
      SYNCHRONY_PROCESSING_STANDARD,
    );
    if (!seeded) return;
    if (seeded.created) {
      logger.info(
        { organizationId: seeded.organizationId },
        "Synchrony promo codes and processing fee standard added",
      );
    }
  } catch (err) {
    logger.error({ err }, "Synchrony processing standard ingestion failed");
  }
}
