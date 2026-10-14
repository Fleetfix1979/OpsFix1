import { seedArticleByDomain } from "../lib/knowledgeIngest";
import { logger } from "../lib/logger";
import { CUSTOMER_MAKE_IT_HAPPEN_POLICY } from "./customerMakeItHappenPolicy";

// Insert only: preserve manager edits and their indexed chunks on later starts.
export async function maybeApplyCustomerMakeItHappenPolicy(): Promise<void> {
  if (!process.env.DATABASE_URL) return;
  try {
    const seeded = await seedArticleByDomain(
      "obryanautorepair.com",
      CUSTOMER_MAKE_IT_HAPPEN_POLICY,
    );
    if (seeded?.created) {
      logger.info(
        { organizationId: seeded.organizationId },
        "Customer Make It Happen policy added",
      );
    }
  } catch (err) {
    logger.error({ err }, "Customer Make It Happen policy ingestion failed");
  }
}
