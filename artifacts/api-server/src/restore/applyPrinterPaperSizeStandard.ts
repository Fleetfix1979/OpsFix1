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

// Answers a common question: "What size paper is in the printer?" It is standard
// letter size, 8.5" x 11". Kept as a boot updater (not a schema change) so it
// reaches the live O'Bryan org on the next deploy without a migration.
const ARTICLE = {
  title: "What Size Paper Is in the Printer",
  source: "Standard",
  category: "Operations",
  groupKey: null as string | null,
  summary:
    'The paper in the printer is standard letter size, 8.5" x 11".',
  body: `If someone asks what size paper is in the printer, the answer is 8.5" x 11" (standard letter size).`,
};

// Inserts the printer-paper-size standard only when it is missing. Existing
// content may have been edited in-app and must never be overwritten on boot.
export async function maybeApplyPrinterPaperSizeStandard(): Promise<void> {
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

    logger.info({ orgId }, "Applied printer-paper-size standard");
  } catch (err) {
    logger.error({ err }, "maybeApplyPrinterPaperSizeStandard failed");
  }
}
