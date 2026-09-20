import { eq } from "drizzle-orm";
import {
  db,
  organizationsTable,
} from "@workspace/db";
import { logger } from "../lib/logger";

// The ProDemand/TruckSeries access seeder owns missing articles. Existing
// articles are never rewritten here, so manager edits survive restarts.
export async function maybeApplyMitchellAdditionalAccountNumber(): Promise<void> {
  if (!process.env.DATABASE_URL) return;
  try {
    const [org] = await db
      .select()
      .from(organizationsTable)
      .where(eq(organizationsTable.domain, "obryanautorepair.com"));
    if (!org) return;

    logger.info({ orgId: org.id }, "Mitchell 1 additional account number available");
  } catch (err) {
    logger.error(
      { err },
      "maybeApplyMitchellAdditionalAccountNumber failed",
    );
  }
}