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

const ARTICLE = {
  title: "How to Properly Measure and Order a Trailer Axle",
  source: "Lippert Leaf Spring Axle Order Guide QR-128",
  category: "Technical",
  groupKey: "technicians",
  summary:
    "Measure hub face from hub mounting face to hub mounting face and spring center from the center of one spring seat to the center of the other. Record axle capacity, tube diameter, spindle, brakes, bolt pattern, spring orientation, and the remaining order specifications.",
  body: `![Lippert Leaf Spring Axle Order Guide showing hub-face and spring-center measurements](photos/lippert-leaf-spring-axle-order-guide.jpeg)

Use these measurements and specifications when identifying or ordering a replacement leaf-spring trailer axle.

## Measuring demonstration
[Watch the trailer axle measurement video on Facebook](https://www.facebook.com/share/r/14vZKagQ4Cr/?mibextid=wwXIfr).

## The two critical width measurements
1. **Hub Face Dimension:** Measure straight across the axle from the wheel-mounting face of one hub to the wheel-mounting face of the opposite hub. Do not measure tire-to-tire, outside of drum-to-outside of drum, or overall axle length.
2. **Spring Center Dimension:** Measure from the centerline of one spring seat/perch to the centerline of the opposite spring seat/perch. Measure center-to-center, not inside-to-inside or outside-to-outside.

Keep the tape straight and parallel with the axle. Record both dimensions accurately; do not estimate or assume that two axles with the same capacity have the same dimensions.

## Information to record before ordering
- Customer name and customer part number, if available.
- Beam only with springs, or beam only without springs.
- Axle model and capacity: 2K, 3.5K, 4.4K, 5.2K, 6K, 7K, 8K, 8K hybrid, 10K, 12K, or 16K.
- Axle beam round diameter. Lippert's guide lists common references including 2K at 1-3/4 inch, 3.5K at 2-3/8 inch, 3.5K special order at 3 inches, 5.2K through 7K at 3 inches, 8K at 3 inches, 10K at 4 or 5 inches, and 12K/16K at 5 inches.
- Spindle style: straight or 4-inch drop (up to 8K).
- Lubrication type, if grease: solid cup standard or Super Lube/Zerk.
- Fluid type: oil or grease.
- Axle type: brake or idler.
- Brake type: disc, hydraulic, electric, electric self-adjusting, electric self-adjusting ABS, air for 12K-16K, or air ABS for 12K-16K.
- Whether a brake flange is required on 2K or 3.5K axles.
- Tube type: standard or heavy wall.
- Camber: yes or no. The guide notes that no camber is not recommended.
- Bolt pattern, including whether it is a brake or idler hub pattern.
- Stud size: 1/2 inch, 5/8 inch, 9/16 inch, or M22.
- **Hub face dimension.**
- **Spring center dimension.**
- Spring orientation: overslung or underslung.
- For 10K-16K spring seats: fixed or adjustable.
- Spring type: double eye, slipper, HDSS double slipper, or no springs.
- Spring length measured eye-to-eye with no load: 20, 23, or 25 inches, as applicable.
- Tube coating: powder-coat black or raw.

## Final check
Before placing the order, repeat the hub-face and spring-center measurements and compare them with the completed order information. Confirm the brake setup, bolt pattern, stud size, spring orientation, axle capacity, and tube diameter. If the axle tag or customer part number is readable, record it and use it to confirm the specification rather than replacing the physical measurements.`,
};

export async function maybeApplyTrailerAxleMeasurementStandard(): Promise<void> {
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
          chunks.map((chunk, ordinal) => ({
            organizationId: orgId,
            articleId,
            heading: chunk.heading,
            content: chunk.content,
            ordinal,
          })),
        );
      }
    });

    logger.info({ orgId }, "Applied trailer axle measurement standard");
  } catch (err) {
    logger.error(
      { err },
      "maybeApplyTrailerAxleMeasurementStandard failed",
    );
  }
}