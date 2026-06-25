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

// Answers a common question: "What do I do with the laundry?" Dirty laundry gets
// bagged and dropped off at Convenient Laundry on Joplin St in Pittsburg, KS
// under O'Bryan Auto Repair; clean uniform shirts get folded and placed in the
// manager's office. Kept as a boot updater (not a schema change) so it reaches
// the live O'Bryan org on the next deploy without a migration.
const ARTICLE = {
  title: "What to Do With Laundry",
  source: "Standard",
  category: "Operations",
  groupKey: null as string | null,
  summary:
    "Dirty laundry needs to be bagged up and dropped off at Convenient Laundry on Joplin St in Pittsburg, KS under O'Bryan Auto Repair. Clean uniform shirts need to be folded and placed in the manager's office.",
  body: `If someone asks what to do with laundry, it depends on whether it is dirty or clean.

## Dirty laundry
Bag up the dirty laundry and drop it off at Convenient Laundry on Joplin St in Pittsburg, KS. Drop it off under the O'Bryan Auto Repair account.

## Clean laundry (uniform shirts)
If there is clean laundry that is uniform shirts, fold them and place them in the manager's office.`,
};

// Idempotent: upserts the laundry standard article and its chunks for the
// O'Bryan org. Runs on every boot but only writes when the content differs, so
// the article id stays stable (citations reference it). The seed restore skips
// an already-populated production org, so this is how the live workspace gets
// the doc.
export async function maybeApplyLaundryStandard(): Promise<void> {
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

    logger.info({ orgId }, "Applied laundry standard");
  } catch (err) {
    logger.error({ err }, "maybeApplyLaundryStandard failed");
  }
}
