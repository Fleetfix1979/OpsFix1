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

// Idempotent: inserts the laundry standard article and its chunks when missing.
// Existing articles are never overwritten, so manager edits survive restarts.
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

    logger.info({ orgId }, "Applied laundry standard");
  } catch (err) {
    logger.error({ err }, "maybeApplyLaundryStandard failed");
  }
}
