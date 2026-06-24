import { and, eq, isNotNull } from "drizzle-orm";
import {
  db,
  organizationsTable,
  playbooksTable,
  knowledgeArticlesTable,
} from "@workspace/db";
import { ingestPlaybook, removeArticle } from "../lib/knowledgeIngest";
import { logger } from "../lib/logger";

const ORG_DOMAIN = "obryanautorepair.com";

// Idempotent: ensures every playbook that has a video guide is mirrored into a
// citable knowledge article whose body carries the video link, so the assistant
// can cite it and the knowledge detail view embeds the player. Older playbooks
// were ingested (or not ingested at all) before videos flowed into the article
// body; this re-ingests only those whose article is missing or lacks the link.
// Runs on every boot but only writes when something is actually out of date.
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

      // Already mirrored with the video link present — nothing to do.
      if (article && article.body.includes(videoUrl)) continue;

      await db.transaction(async (tx) => {
        if (pb.knowledgeArticleId !== null) {
          await removeArticle(tx, orgId, pb.knowledgeArticleId);
        }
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
