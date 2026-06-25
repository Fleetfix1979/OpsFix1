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

// Answers a common question: "How do I set up an Uber ride for parts delivery?"
// Log in to Uber Central and follow the training video. Kept as a boot updater
// (not a schema change) so it reaches the live O'Bryan org on the next deploy
// without a migration.
//
// NOTE: the training video link was not provided yet. Drop the URL into VIDEO_URL
// below and it will be appended to the article body on the next boot.
const VIDEO_URL = "";

const ARTICLE = {
  title: "How to Set Up an Uber Ride for Parts Delivery",
  source: "Standard",
  category: "Operations",
  groupKey: null as string | null,
  summary:
    "To set up an Uber ride for parts delivery, log in to Uber Central and follow the training video.",
  body: `If someone asks how to set up an Uber ride for parts delivery, log in to Uber Central and set up the ride from there.

## What to do
- Log in to Uber Central.
- Set up the ride for the parts delivery from the Uber Central dashboard.
- Follow the training video for the step-by-step walkthrough.${
    VIDEO_URL ? `\n\nTraining video: ${VIDEO_URL}` : ""
  }`,
};

// Idempotent: upserts the Uber-parts-delivery standard article and its chunks
// for the O'Bryan org. Runs on every boot but only writes when the content
// differs, so the article id stays stable (citations reference it). The seed
// restore skips an already-populated production org, so this is how the live
// workspace gets the doc.
export async function maybeApplyUberPartsDeliveryStandard(): Promise<void> {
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

    logger.info({ orgId }, "Applied uber-parts-delivery standard");
  } catch (err) {
    logger.error({ err }, "maybeApplyUberPartsDeliveryStandard failed");
  }
}
