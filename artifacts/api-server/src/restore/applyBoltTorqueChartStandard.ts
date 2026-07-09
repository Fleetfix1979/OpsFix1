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

// General US recommended bolt torque chart by size, grade, and material.
// Companion to the U-bolt torque standard. Kept as a boot updater (not a
// schema change) so it reaches the live O'Bryan org on the next deploy
// without a migration.
const ARTICLE = {
  title: "US Recommended Bolt Torque Chart (Grade 2, 5, 8, Stainless, Bronze, Brass)",
  source: "Standard",
  category: "Technical",
  groupKey: "technicians" as string | null,
  summary:
    "General US recommended bolt torque chart by bolt size and grade: Grade 2, Grade 5, Grade 8, 18-8 stainless steel, bronze, and brass, coarse and fine thread. Sizes #4 to #10 are in lb-in; sizes 1/4 inch and up are in lb-ft. Grade 2, 5, and 8 values are for slightly lubricated bolts.",
  body: `## US recommended bolt torque chart

General recommended torque values for US (SAE) bolts by size, bolt grade, and material, for both coarse and fine threads. Columns are Grade 2, Grade 5, Grade 8, 18-8 stainless steel (S/S), bronze, and brass.

| Size | Gr2 Coarse | Gr2 Fine | Gr5 Coarse | Gr5 Fine | Gr8 Coarse | Gr8 Fine | 18-8 S/S Coarse | 18-8 S/S Fine | Bronze Coarse | Bronze Fine | Brass Coarse | Brass Fine |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| #4 | - | - | - | - | - | - | 5.2 | - | 4.8 | - | 4.3 | - |
| #6 | - | - | - | - | - | - | 9.6 | - | 8.9 | - | 7.9 | - |
| #8 | - | - | - | - | - | - | 19.8 | - | 18.4 | - | 16.2 | - |
| #10 | - | - | - | - | - | - | 22.8 | 31.7 | 21.2 | 29.3 | 18.6 | 25.9 |
| 1/4" | 4 | 4.7 | 6.3 | 7.3 | 9 | 10 | 6.3 | 7.8 | 5.7 | 7.3 | 5.1 | 6.4 |
| 5/16" | 8 | 9 | 13 | 14 | 18 | 20 | 11 | 11.8 | 10.3 | 10.9 | 8.9 | 9.7 |
| 3/8" | 15 | 17 | 23 | 26 | 33 | 37 | 20 | 22 | 18 | 20 | 16 | 18 |
| 7/16" | 24 | 27 | 37 | 41 | 52 | 58 | 31 | 33 | 29 | 31 | 26 | 27 |
| 1/2" | 37 | 41 | 57 | 64 | 80 | 90 | 43 | 45 | 40 | 42 | 35 | 37 |
| 9/16" | 53 | 59 | 82 | 91 | 115 | 129 | 57 | 63 | 53 | 58 | 47 | 51 |
| 5/8" | 73 | 83 | 112 | 128 | 159 | 180 | 93 | 104 | 86 | 96 | 76 | 85 |
| 3/4" | 125 | 138 | 200 | 223 | 282 | 315 | 128 | 124 | 104 | 102 | 118 | 115 |
| 7/8" | 129 | 144 | 322 | 355 | 454 | 501 | 194 | 193 | 178 | 178 | 159 | 158 |
| 1" | 188 | 210 | 483 | 541 | 682 | 764 | 287 | 289 | 265 | 240 | 235 | 212 |

## Units and notes for reading the chart

- Sizes #4 to #10 are in lb-in (inch-pounds).
- Sizes 1/4" and up are in lb-ft (foot-pounds).
- For 1" bolts, the fine thread figures are for 1"-14 thread.
- Grade 2, Grade 5, and Grade 8 values are for slightly lubricated bolts.
- A dash (-) means no recommended value for that combination.`,
};

// Idempotent: upserts the general bolt torque chart article and its chunks
// for the O'Bryan org. Runs on every boot but only writes when the content
// differs, so the article id stays stable (citations reference it).
export async function maybeApplyBoltTorqueChartStandard(): Promise<void> {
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

    logger.info({ orgId }, "Applied bolt torque chart standard");
  } catch (err) {
    logger.error({ err }, "maybeApplyBoltTorqueChartStandard failed");
  }
}
