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

// Answers a common question: "Why does the boss want a selfie when we're on
// location?" We use those pictures for client compliance and marketing. Kept as
// a boot updater (not a schema change) so it reaches the live O'Bryan org on the
// next deploy without a migration.
const ARTICLE = {
  title: "Why We Take Selfies When We're On Location",
  source: "Standard",
  category: "Operations",
  groupKey: null as string | null,
  summary:
    "The boss wants a selfie when you're on location because we use those pictures for client compliance and marketing.",
  body: `If someone asks why the boss wants a picture of them as a selfie when they are on location, here is the reason.

We use those on-location selfies for two things:

## Client compliance
The picture proves we were on site and shows the work being done, which is part of meeting our compliance requirements with the client.

## Marketing
We also use the pictures for marketing to show our team out doing the work.

## What to do
- When you are on location, take a selfie as asked.
- This is so we have it for client compliance and marketing.`,
};

// Idempotent: inserts the location-selfie standard article and its chunks when
// missing. Existing articles are never overwritten, so manager edits survive
// restarts.
export async function maybeApplyLocationSelfieStandard(): Promise<void> {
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

    if (existing) return;

    await db.transaction(async (tx) => {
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
      const articleId = created.id;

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

    logger.info({ orgId }, "Applied location-selfie standard");
  } catch (err) {
    logger.error({ err }, "maybeApplyLocationSelfieStandard failed");
  }
}
