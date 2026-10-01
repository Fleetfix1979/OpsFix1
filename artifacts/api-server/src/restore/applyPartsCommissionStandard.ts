import { and, eq } from "drizzle-orm";
import { db, organizationsTable, knowledgeArticlesTable } from "@workspace/db";
import { ingestSeedArticleIfAbsent, removeArticle } from "../lib/knowledgeIngest";
import { logger } from "../lib/logger";
import { PARTS_COMMISSION_STANDARD } from "./partsCommissionStandard";

// Explicit replacement requested by the owner. Creation and retirement of the
// dedicated old policy are atomic; later edits of the new SOP are not reset.
export async function maybeApplyPartsCommissionStandard(): Promise<void> {
  if (!process.env.DATABASE_URL) return;
  try {
    const [organization] = await db.select({ id: organizationsTable.id })
      .from(organizationsTable)
      .where(eq(organizationsTable.domain, "obryanautorepair.com"));
    if (!organization) return;
    const created = await db.transaction(async (tx) => {
      const id = await ingestSeedArticleIfAbsent(tx, organization.id, PARTS_COMMISSION_STANDARD);
      if (id === null) return false;
      const previous = await tx.select({ id: knowledgeArticlesTable.id })
        .from(knowledgeArticlesTable)
        .where(and(
          eq(knowledgeArticlesTable.organizationId, organization.id),
          eq(knowledgeArticlesTable.title, "O'Bryan Auto Repair - Parts Compensation"),
        )).for("update");
      for (const article of previous) {
        await removeArticle(tx, organization.id, article.id);
      }
      return true;
    });
    if (created) logger.info({ organizationId: organization.id }, "Monthly parts commission SOP installed; previous parts compensation retired");
  } catch (err) {
    logger.error({ err }, "Monthly parts commission replacement failed");
  }
}