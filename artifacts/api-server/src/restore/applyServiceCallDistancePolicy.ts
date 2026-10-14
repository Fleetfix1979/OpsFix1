import { seedArticleByDomain } from "../lib/knowledgeIngest";
import { logger } from "../lib/logger";
import { SERVICE_CALL_DISTANCE_POLICY } from "./serviceCallDistancePolicy";

// Insert only so later manager edits and indexed chunks survive startup.
export async function maybeApplyServiceCallDistancePolicy(): Promise<void> {
  if (!process.env.DATABASE_URL) return;
  try {
    const seeded = await seedArticleByDomain(
      "obryanautorepair.com",
      SERVICE_CALL_DISTANCE_POLICY,
    );
    if (seeded?.created) {
      logger.info(
        { organizationId: seeded.organizationId },
        "Service call distance and NTTS referral policy added",
      );
    }
  } catch (err) {
    logger.error({ err }, "Service call distance policy ingestion failed");
  }
}
