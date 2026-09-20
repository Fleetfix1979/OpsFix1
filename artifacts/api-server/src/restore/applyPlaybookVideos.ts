import { and, eq, isNotNull } from "drizzle-orm";
import {
  db,
  organizationsTable,
  playbooksTable,
  knowledgeArticlesTable,
} from "@workspace/db";
import { ingestPlaybook } from "../lib/knowledgeIngest";
import { logger } from "../lib/logger";

const ORG_DOMAIN = "obryanautorepair.com";

// Ensures every playbook that has a video guide has a linked knowledge article.
// Existing articles are never rewritten or replaced during boot because a
// manager may have edited them in-app.
export async function maybeApplyPlaybookVideos(): Promise<void> {
  if (!process.env.DATABASE_URL) return;
  try {
    const [org] = await db
      .select()
      .from(organizationsTable)
      .where(eq(organizationsTable.domain, ORG_DOMAIN));
    if (!org) return;
    const orgId = org.id;

    const playbooks = await db
      .select()
      .from(playbooksTable)
      .where(
        and(
          eq(playbooksTable.organizationId, orgId),
          isNotNull(playbooksTable.videoUrl),
        ),
      );

    for (const pb of playbooks) {
      const videoUrl = pb.videoUrl?.trim();
      if (!videoUrl) continue;

      let article = null as { id: number; body: string } | null;
      if (pb.knowledgeArticleId !== null) {
        const [found] = await db
          .select({
            id: knowledgeArticlesTable.id,
            body: knowledgeArticlesTable.body,
          })
          .from(knowledgeArticlesTable)
          .where(
            and(
              eq(knowledgeArticlesTable.organizationId, orgId),
              eq(knowledgeArticlesTable.id, pb.knowledgeArticleId),
            ),
          );
        article = found ?? null;
      }

      if (article) continue;

      await db.transaction(async (tx) => {
        const articleId = await ingestPlaybook(tx, orgId, {
          title: pb.title,
          category: pb.category,
          description: pb.description,
          steps: pb.steps,
          groupKey: pb.groupKey,
          videoUrl,
        });
        await tx
          .update(playbooksTable)
          .set({ knowledgeArticleId: articleId })
          .where(eq(playbooksTable.id, pb.id));
      });

      logger.info(
        { orgId, playbookId: pb.id },
        "Backfilled playbook video into knowledge article",
      );
    }
  } catch (err) {
    logger.error({ err }, "maybeApplyPlaybookVideos failed");
  }
}
