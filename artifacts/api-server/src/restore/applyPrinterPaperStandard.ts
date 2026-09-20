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

// Answers a common question: "We're out of printer paper — what do we do?" We
// order it from Amazon, and an order request needs to be put in with the parts
// department. Kept as a boot updater (not a schema change) so it reaches the
// live O'Bryan org on the next deploy without a migration.
const ARTICLE = {
  title: "What to Do When We're Out of Printer Paper",
  source: "Standard",
  category: "Operations",
  groupKey: null as string | null,
  summary:
    "If we are out of printer paper, we order it from Amazon. Put in an order request with the parts department.",
  body: `If we are out of printer paper, do not buy it on your own. We order printer paper from Amazon.

## What to do
- Put in an order request with the parts department.
- The parts department orders the printer paper from Amazon.`,
};

// Inserts the printer-paper standard only when it is missing. Existing content
// may have been edited in-app and must never be overwritten on boot.
export async function maybeApplyPrinterPaperStandard(): Promise<void> {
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

    logger.info({ orgId }, "Applied printer-paper standard");
  } catch (err) {
    logger.error({ err }, "maybeApplyPrinterPaperStandard failed");
  }
}
