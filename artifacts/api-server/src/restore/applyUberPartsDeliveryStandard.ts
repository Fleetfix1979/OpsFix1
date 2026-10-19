import { and, eq, sql } from "drizzle-orm";
import { db, organizationsTable, knowledgeArticlesTable, playbooksTable } from "@workspace/db";
import { ingestPlaybook, playbookBody, updateArticle } from "../lib/knowledgeIngest";
import { logger } from "../lib/logger";
import { COURIER_PARTS_PICKUP } from "./courierPartsPickup";

const LEGACY_TITLE = "How to Set Up an Uber Ride for Parts Delivery";

/**
 * Owner-requested one-time expansion. Reuse the original article ID so prior
 * citations keep working; the new title is the transactional completion marker.
 * Subsequent boots leave manager edits and chunks untouched.
 */
export async function applyCourierPartsPickupForOrganization(organizationId: number): Promise<boolean> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(${organizationId}, hashtext(${COURIER_PARTS_PICKUP.title}))`);
    const [installed] = await tx.select({ id: knowledgeArticlesTable.id }).from(knowledgeArticlesTable)
      .where(and(eq(knowledgeArticlesTable.organizationId, organizationId),
        eq(knowledgeArticlesTable.title, COURIER_PARTS_PICKUP.title))).limit(1);
    if (installed) return false;

    const [legacy] = await tx.select().from(knowledgeArticlesTable)
      .where(and(eq(knowledgeArticlesTable.organizationId, organizationId),
        eq(knowledgeArticlesTable.title, LEGACY_TITLE))).limit(1).for("update");
    let knowledgeArticleId: number | null;
    if (legacy) {
      // Preserve existing guide content/links rather than discarding manager additions.
      const body = `${playbookBody(COURIER_PARTS_PICKUP.description, COURIER_PARTS_PICKUP.steps)}\n\n## Previous Uber guide (supplemental)\n\n${legacy.body}`;
      await updateArticle(tx, organizationId, legacy.id, {
        title: COURIER_PARTS_PICKUP.title,
        category: COURIER_PARTS_PICKUP.category,
        summary: COURIER_PARTS_PICKUP.description,
        body,
      });
      knowledgeArticleId = legacy.id;
    } else {
      knowledgeArticleId = await ingestPlaybook(tx, organizationId, {
        ...COURIER_PARTS_PICKUP, groupKey: null,
      });
    }
    if (knowledgeArticleId === null) throw new Error("Courier playbook knowledge ingestion failed");
    await tx.insert(playbooksTable).values({
      ...COURIER_PARTS_PICKUP,
      organizationId,
      groupKey: legacy?.groupKey ?? null,
      knowledgeArticleId,
    });
    return true;
  });
}

export async function maybeApplyUberPartsDeliveryStandard(): Promise<void> {
  if (!process.env.DATABASE_URL) return;
  try {
    const organizations = await db.select({ id: organizationsTable.id }).from(organizationsTable)
      .where(eq(organizationsTable.domain, "obryanautorepair.com"));
    if (organizations.length !== 1) {
      logger.warn({ matches: organizations.length }, "Courier standard skipped: expected one company");
      return;
    }
    if (await applyCourierPartsPickupForOrganization(organizations[0]!.id)) {
      logger.info("Out-of-town parts courier playbook installed");
    }
  } catch (err) {
    logger.error({ err }, "Courier parts pickup standard failed");
  }
}
