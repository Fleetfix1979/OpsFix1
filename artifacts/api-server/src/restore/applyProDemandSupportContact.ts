import { and, eq, or } from "drizzle-orm";
import {
  db,
  organizationsTable,
  knowledgeArticlesTable,
  knowledgeChunksTable,
} from "@workspace/db";
import { chunkBody, ingestArticle } from "../lib/knowledgeIngest";
import { logger } from "../lib/logger";

const OLD_TITLE = "ProDemand Problems — Olivia Lawson Support Contact";

const ARTICLE = {
  title: "ProDemand Problems — Desiree Lemaire Support Contact",
  source: "Support Contact",
  category: "Shop Tools & Logins",
  groupKey: null,
  summary:
    "For ProDemand problems, contact Desiree Lemaire at 316-244-4849 or desiree.lemaire@mitchell1.com.",
  body: `## ProDemand problems

For help with ProDemand problems, contact:

**Desiree Lemaire**

- **Work phone:** [316-244-4849](tel:3162444849)
- **Cell phone:** [316-244-4849](tel:3162444849)
- **Email:** [desiree.lemaire@mitchell1.com](mailto:desiree.lemaire@mitchell1.com)

Search reference: ProDemand help, ProDemand problems, ProDemand support, Mitchell 1 support, Desiree Lemaire, login help, software problem, and technical support.`,
};

// Insert once so later in-app manager edits are preserved.
export async function maybeApplyProDemandSupportContact(): Promise<void> {
  if (!process.env.DATABASE_URL) return;
  try {
    const [org] = await db
      .select()
      .from(organizationsTable)
      .where(eq(organizationsTable.domain, "obryanautorepair.com"));
    if (!org) return;

    await db.transaction(async (tx) => {
      const existing = await tx
        .select({
          id: knowledgeArticlesTable.id,
          title: knowledgeArticlesTable.title,
        })
        .from(knowledgeArticlesTable)
        .where(
          and(
            eq(knowledgeArticlesTable.organizationId, org.id),
            or(
              eq(knowledgeArticlesTable.title, ARTICLE.title),
              eq(knowledgeArticlesTable.title, OLD_TITLE),
            ),
          ),
        );

      const current = existing.find((row) => row.title === ARTICLE.title);
      if (current) return;

      const old = existing.find((row) => row.title === OLD_TITLE);
      if (old) {
        await tx
          .update(knowledgeArticlesTable)
          .set({
            title: ARTICLE.title,
            source: ARTICLE.source,
            category: ARTICLE.category,
            groupKey: ARTICLE.groupKey,
            summary: ARTICLE.summary,
            body: ARTICLE.body,
            updatedAt: new Date(),
          })
          .where(eq(knowledgeArticlesTable.id, old.id));
        await tx
          .delete(knowledgeChunksTable)
          .where(
            and(
              eq(knowledgeChunksTable.organizationId, org.id),
              eq(knowledgeChunksTable.articleId, old.id),
            ),
          );
        const chunks = chunkBody(ARTICLE.body);
        if (chunks.length) {
          await tx.insert(knowledgeChunksTable).values(
            chunks.map((chunk, ordinal) => ({
              organizationId: org.id,
              articleId: old.id,
              heading: chunk.heading,
              content: chunk.content,
              ordinal,
            })),
          );
        }
        return;
      }

      await ingestArticle(tx, org.id, ARTICLE);
    });

    logger.info({ orgId: org.id }, "Desiree ProDemand support contact available");
  } catch (err) {
    logger.error({ err }, "maybeApplyProDemandSupportContact failed");
  }
}