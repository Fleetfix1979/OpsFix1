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

// Answers a common question: "Can I just change something outside of how it's
// done?" Policy 1.3.1 — changes to base systems must go through an approval
// process. Kept as a boot updater (not a schema change) so it reaches the live
// O'Bryan org on the next deploy without a migration.
const ARTICLE = {
  title: "Changes to Base Systems Must Go Through an Approval Process (1.3.1)",
  source: "Standard",
  category: "Operations",
  groupKey: null as string | null,
  summary:
    "No, you cannot just change something on your own. Per policy 1.3.1, changes to base systems must go through an approval process with a proper review first. Base systems are unchangeable without that review. Only the owner can push new systems that update base systems.",
  body: `If anyone asks whether they can just change something on their own, the answer is no. Per policy 1.3.1, changes to base systems must go through an approval process.

Base systems are unchangeable systems. You cannot change them without a proper review being performed first — do not just do it.

## What counts as a base system
- Inspections
- Notes, pictures, and videos
- RO write-up
- Estimating and close out
- Follow up
- The Show & Sell process
- Waiters and dropoffs
- Quality control

## The rule
- Base systems must not be changed without a proper review being performed before doing anything.
- Changes to base systems must go through the approval process.
- Only the owner can push new systems that update base systems.`,
};

// Idempotent: upserts the base-systems change standard article and its chunks
// for the O'Bryan org. Runs on every boot but only writes when the content
// differs, so the article id stays stable (citations reference it). The seed
// restore skips an already-populated production org, so this is how the live
// workspace gets the doc.
export async function maybeApplyBaseSystemsChangeStandard(): Promise<void> {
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

    logger.info({ orgId }, "Applied base-systems-change standard");
  } catch (err) {
    logger.error({ err }, "maybeApplyBaseSystemsChangeStandard failed");
  }
}
