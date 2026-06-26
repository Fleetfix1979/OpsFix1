import { and, eq, inArray, notInArray } from "drizzle-orm";
import {
  db,
  organizationsTable,
  knowledgeArticlesTable,
  knowledgeChunksTable,
} from "@workspace/db";
import { logger } from "../lib/logger";
import { HANDBOOK_ARTICLES } from "./handbookData";

const ORG_DOMAIN = "obryanautorepair.com";
const SOURCE = "Handbook";
const GROUP_KEY: string | null = null;

// Builds the human-readable article body from a list of handbook policy
// sections. Each policy heading becomes a markdown heading so the article reads
// as a clean handbook chapter on the knowledge page; the chunks (below) are
// stored separately, one per policy, so the assistant retrieves a single policy
// at a time.
function buildBody(sections: { heading: string; content: string }[]): string {
  return sections.map((s) => `## ${s.heading}\n\n${s.content}`).join("\n\n");
}

// Idempotently ingests the O'Bryan Companies Employee Handbook. The content is
// generated from the source PDF in attached_assets into ./handbookData.ts (see
// scripts/genHandbook.mjs). Each handbook Part (Benefits, Health & Safety, etc.)
// is one citable article; each policy section within it is one knowledge chunk
// (heading = policy name, content = policy text) so the lexical RAG assistant can
// ground HR/policy answers on a single policy at a time. Runs on every boot but
// only writes articles whose content changed, so article ids stay stable for
// citations. Kept as a boot updater (not a schema change / seed) so it reaches
// the live org on the next deploy without a migration.
export async function maybeApplyHandbook(): Promise<void> {
  if (!process.env.DATABASE_URL) return;
  try {
    const [org] = await db
      .select()
      .from(organizationsTable)
      .where(eq(organizationsTable.domain, ORG_DOMAIN));
    if (!org) return;
    const orgId = org.id;

    let changed = 0;
    for (const article of HANDBOOK_ARTICLES) {
      const body = buildBody(article.sections);

      const [existing] = await db
        .select()
        .from(knowledgeArticlesTable)
        .where(
          and(
            eq(knowledgeArticlesTable.organizationId, orgId),
            eq(knowledgeArticlesTable.title, article.title),
          ),
        );

      const upToDate =
        existing &&
        existing.body === body &&
        existing.summary === article.summary &&
        existing.source === SOURCE &&
        existing.category === article.category &&
        (existing.groupKey ?? null) === GROUP_KEY;
      if (upToDate) continue;

      await db.transaction(async (tx) => {
        let articleId: number;
        if (existing) {
          await tx
            .update(knowledgeArticlesTable)
            .set({
              source: SOURCE,
              category: article.category,
              groupKey: GROUP_KEY,
              summary: article.summary,
              body,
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
              title: article.title,
              source: SOURCE,
              category: article.category,
              groupKey: GROUP_KEY,
              summary: article.summary,
              body,
            })
            .returning();
          if (!created) return;
          articleId = created.id;
        }

        if (article.sections.length) {
          await tx.insert(knowledgeChunksTable).values(
            article.sections.map((s, i) => ({
              organizationId: orgId,
              articleId,
              heading: s.heading,
              content: s.content,
              ordinal: i,
            })),
          );
        }
      });
      changed++;
    }

    // Prune handbook articles (and their chunks) whose Part titles no longer
    // exist in the generated data. Keeps the knowledge base clean when the source
    // PDF is replaced across re-runs of the generator.
    const knownTitles = HANDBOOK_ARTICLES.map((a) => a.title);
    const stale = await db
      .select({ id: knowledgeArticlesTable.id })
      .from(knowledgeArticlesTable)
      .where(
        and(
          eq(knowledgeArticlesTable.organizationId, orgId),
          eq(knowledgeArticlesTable.source, SOURCE),
          notInArray(knowledgeArticlesTable.title, knownTitles),
        ),
      );
    let pruned = 0;
    if (stale.length) {
      const staleIds = stale.map((s) => s.id);
      await db.transaction(async (tx) => {
        await tx
          .delete(knowledgeChunksTable)
          .where(
            and(
              eq(knowledgeChunksTable.organizationId, orgId),
              inArray(knowledgeChunksTable.articleId, staleIds),
            ),
          );
        await tx
          .delete(knowledgeArticlesTable)
          .where(inArray(knowledgeArticlesTable.id, staleIds));
      });
      pruned = staleIds.length;
    }

    if (changed || pruned) {
      logger.info(
        { orgId, changed, pruned, total: HANDBOOK_ARTICLES.length },
        "Applied employee handbook knowledge",
      );
    }
  } catch (err) {
    logger.error({ err }, "maybeApplyHandbook failed");
  }
}
