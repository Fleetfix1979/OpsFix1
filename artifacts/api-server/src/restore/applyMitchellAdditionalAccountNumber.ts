import { and, eq, inArray } from "drizzle-orm";
import {
  db,
  organizationsTable,
  knowledgeArticlesTable,
  knowledgeChunksTable,
} from "@workspace/db";
import { chunkBody } from "../lib/knowledgeIngest";
import { logger } from "../lib/logger";

const TITLES = [
  "ProDemand Login, Account Number & Training (Managers & Shop Leads)",
  "TruckSeries Login, Account Number & Training (Managers & Shop Leads)",
];
const OLD_LINE =
  "- Account Number: 1079008 (managers and shop leads only — do not share with technicians)";
const NEW_LINE =
  "- Account Number: 1079009 (managers and shop leads only — do not share with technicians)";

// Targeted content update: add the second Mitchell 1 account number without
// replacing any other manager edits made through the app.
export async function maybeApplyMitchellAdditionalAccountNumber(): Promise<void> {
  if (!process.env.DATABASE_URL) return;
  try {
    const [org] = await db
      .select()
      .from(organizationsTable)
      .where(eq(organizationsTable.domain, "obryanautorepair.com"));
    if (!org) return;

    const articles = await db
      .select()
      .from(knowledgeArticlesTable)
      .where(
        and(
          eq(knowledgeArticlesTable.organizationId, org.id),
          inArray(knowledgeArticlesTable.title, TITLES),
        ),
      );

    for (const article of articles) {
      if (article.body.includes(NEW_LINE) || !article.body.includes(OLD_LINE)) {
        continue;
      }
      const body = article.body.replace(OLD_LINE, `${OLD_LINE}\n${NEW_LINE}`);
      await db.transaction(async (tx) => {
        await tx
          .update(knowledgeArticlesTable)
          .set({ body, updatedAt: new Date() })
          .where(eq(knowledgeArticlesTable.id, article.id));
        await tx
          .delete(knowledgeChunksTable)
          .where(
            and(
              eq(knowledgeChunksTable.organizationId, org.id),
              eq(knowledgeChunksTable.articleId, article.id),
            ),
          );
        const chunks = chunkBody(body);
        if (chunks.length) {
          await tx.insert(knowledgeChunksTable).values(
            chunks.map((chunk, ordinal) => ({
              organizationId: org.id,
              articleId: article.id,
              heading: chunk.heading,
              content: chunk.content,
              ordinal,
            })),
          );
        }
      });
    }

    logger.info({ orgId: org.id }, "Mitchell 1 additional account number available");
  } catch (err) {
    logger.error(
      { err },
      "maybeApplyMitchellAdditionalAccountNumber failed",
    );
  }
}