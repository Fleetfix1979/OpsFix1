import { and, eq } from "drizzle-orm";
import {
  db,
  organizationsTable,
  knowledgeArticlesTable,
  knowledgeChunksTable,
} from "@workspace/db";
import { chunkBody } from "../lib/knowledgeIngest";
import { logger } from "../lib/logger";

const ORG_DOMAIN = "obryanautorepair.com";

// U-bolt torque reference for suspension work. Torque depends on bolt
// diameter and thread pitch, not a universal standard. Kept as a boot updater
// (not a schema change) so it reaches the live O'Bryan org on the next deploy
// without a migration.
const ARTICLE = {
  title: "U-Bolt Torque Specifications for Suspension Work",
  source: "Standard",
  category: "Technical",
  groupKey: "technicians" as string | null,
  summary:
    "U-bolt torque specs depend on bolt diameter and thread pitch. Tighten in a criss-cross pattern with a calibrated torque wrench, and retorque after the first 100 miles (500 km). Common ranges: 1/2 inch 45-70 ft-lbs up to 1 inch 680-720 ft-lbs.",
  body: `## U-bolt torque basics

U-bolt torque specifications depend on the bolt diameter and thread pitch, rather than a universal standard. To secure the suspension properly:

1. Always tighten in a criss-cross pattern.
2. Use a calibrated torque wrench.
3. Retorque after the initial 100 miles (or 500 km) of driving.

## Common U-bolt torque ratings by diameter

- 1/2" diameter: 45 to 70 ft-lbs
- 9/16" diameter: 65 to 100 ft-lbs
- 5/8" diameter: 120 to 177 ft-lbs
- 3/4" diameter: 160 to 313 ft-lbs
- 7/8" diameter: 450 to 500 ft-lbs
- 1" diameter: 680 to 720 ft-lbs

## Confirming the exact spec for a vehicle

Specifications change based on the exact vehicle model and suspension bolt grade (for example, Grade 5 vs. Grade 8). Before final torque:

1. Identify the U-bolt diameter and thread pitch on the vehicle.
2. Check the exact bolt requirements using the U-Bolt Torque Table or the detailed U-Bolt Torque Specifications provided by the U Bolt Store.
3. For technical guides on how U-bolts are measured and sized, reference U-Bolts - Suspension Specialists.`,
};

// Idempotent: upserts the U-bolt torque standard article and its chunks for
// the O'Bryan org. Runs on every boot but only writes when the content
// differs, so the article id stays stable (citations reference it).
export async function maybeApplyUBoltTorqueStandard(): Promise<void> {
  if (!process.env.DATABASE_URL) return;
  try {
    const [org] = await db
      .select()
      .from(organizationsTable)
      .where(eq(organizationsTable.domain, ORG_DOMAIN));
    if (!org) return;
    const orgId = org.id;

    const [existing] = await db
      .select()
      .from(knowledgeArticlesTable)
      .where(
        and(
          eq(knowledgeArticlesTable.organizationId, orgId),
          eq(knowledgeArticlesTable.title, ARTICLE.title),
        ),
      );

    const upToDate =
      existing &&
      existing.body === ARTICLE.body &&
      existing.summary === ARTICLE.summary &&
      existing.source === ARTICLE.source &&
      existing.category === ARTICLE.category &&
      (existing.groupKey ?? null) === ARTICLE.groupKey;
    if (upToDate) return;

    await db.transaction(async (tx) => {
      let articleId: number;
      if (existing) {
        await tx
          .update(knowledgeArticlesTable)
          .set({
            source: ARTICLE.source,
            category: ARTICLE.category,
            groupKey: ARTICLE.groupKey,
            summary: ARTICLE.summary,
            body: ARTICLE.body,
            updatedAt: new Date(),
          })
          .where(eq(knowledgeArticlesTable.id, existing.id));
        articleId = existing.id;
        await tx
          .delete(knowledgeChunksTable)
          .where(
            and(
              eq(knowledgeChunksTable.organizationId, orgId),
              eq(knowledgeChunksTable.articleId, articleId),
            ),
          );
      } else {
        const [created] = await tx
          .insert(knowledgeArticlesTable)
          .values({
            organizationId: orgId,
            title: ARTICLE.title,
            source: ARTICLE.source,
            category: ARTICLE.category,
            groupKey: ARTICLE.groupKey,
            summary: ARTICLE.summary,
            body: ARTICLE.body,
          })
          .returning();
        if (!created) return;
        articleId = created.id;
      }

      const chunks = chunkBody(ARTICLE.body);
      if (chunks.length) {
        await tx.insert(knowledgeChunksTable).values(
          chunks.map((c, i) => ({
            organizationId: orgId,
            articleId,
            heading: c.heading,
            content: c.content,
            ordinal: i,
          })),
        );
      }
    });

    logger.info({ orgId }, "Applied U-bolt torque standard");
  } catch (err) {
    logger.error({ err }, "maybeApplyUBoltTorqueStandard failed");
  }
}
