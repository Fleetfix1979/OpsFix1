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

// Safety standard: safe jacking points on a semi-trailer tandem axle, with the
// annotated diagram served from the web app's public/diagrams directory. Kept
// as a boot updater (not a schema change) so it reaches the live O'Bryan org
// on the next deploy without a migration.
const ARTICLE = {
  title: "Safe Jacking Points: Semi-Trailer Tandem Axles",
  source: "Standard",
  category: "Technicians",
  groupKey: null as string | null,
  summary:
    "Where to safely place a jack on a semi-trailer tandem axle: only on the main solid axle beam near the suspension spring seats. Never jack from the air bags, brake lines, or unreinforced areas of the frame. Chock the vehicle on stable, level ground and use jacks and stands rated for the load.",
  body: `![Safe jacking points diagram — semi-trailer tandem axles](diagrams/semi-trailer-tandem-axle-jacking-points.png)

This diagram illustrates the safe jacking points for a semi-trailer tandem axle.

## The safe jacking point: the main axle beam
Always place the jack on the main solid axle beam, specifically near the suspension spring seats as indicated by the green checkmarks in the diagram.

## Never jack from these points
Never attempt to jack from, as marked by the red X icons in the diagram:
- The air bags
- Brake lines
- Unreinforced areas of the frame

## Before you lift
- Ensure the vehicle is chocked and positioned on stable, level ground.
- Always use jacks and jack stands that are properly rated for the specific load you are lifting.`,
};

// Idempotent: upserts the trailer-axle jacking standard and its chunks for the
// O'Bryan org. Runs on every boot but only writes when the content differs, so
// the article id stays stable (citations reference it).
export async function maybeApplyTrailerAxleJackingStandard(): Promise<void> {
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

    logger.info({ orgId }, "Applied trailer-axle jacking standard");
  } catch (err) {
    logger.error({ err }, "maybeApplyTrailerAxleJackingStandard failed");
  }
}
