import { and, eq } from "drizzle-orm";
import {
  db,
  organizationsTable,
  knowledgeArticlesTable,
  knowledgeChunksTable,
} from "@workspace/db";
import { logger } from "../lib/logger";
import { SHOP_FAQ_ARTICLES } from "./shopFaqData";

const ORG_DOMAIN = "obryanautorepair.com";
const SOURCE = "FAQ";
const GROUP_KEY: string | null = null;

// Builds the human-readable article body from a list of Q&A pairs. Each question
// becomes a markdown heading so the article reads as a clean FAQ on the
// knowledge page; the chunks (below) are stored separately, one per Q&A, so the
// assistant retrieves a single question/answer at a time.
function buildBody(qa: { q: string; a: string }[]): string {
  return qa.map((p) => `## ${p.q}\n\n${p.a}`).join("\n\n");
}

// Idempotently ingests the O'Bryan shop-floor FAQ knowledge dump. The content is
// generated from attached_assets/Pasted-*.txt into ./shopFaqData.ts (see
// scripts/genShopFaq.mjs). Each FAQ section is one citable article; each Q&A is
// one knowledge chunk (heading = question, content = answer) so the lexical RAG
// assistant can ground on individual answers. Existing articles are never
// overwritten, so manager edits survive subsequent boots. Kept as a boot
// updater (not a schema change / seed) so it reaches the live org on the next
// deploy without a migration.
export async function maybeApplyShopFaq(): Promise<void> {
  if (!process.env.DATABASE_URL) return;
  try {
    const [org] = await db
      .select()
      .from(organizationsTable)
      .where(eq(organizationsTable.domain, ORG_DOMAIN));
    if (!org) return;
    const orgId = org.id;

    let changed = 0;
    for (const article of SHOP_FAQ_ARTICLES) {
      const body = buildBody(article.qa);

      const [existing] = await db
        .select()
        .from(knowledgeArticlesTable)
        .where(
          and(
            eq(knowledgeArticlesTable.organizationId, orgId),
            eq(knowledgeArticlesTable.title, article.title),
          ),
        );

      if (existing) continue;

      await db.transaction(async (tx) => {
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
        const articleId = created.id;

        if (article.qa.length) {
          await tx.insert(knowledgeChunksTable).values(
            article.qa.map((p, i) => ({
              organizationId: orgId,
              articleId,
              heading: p.q,
              content: p.a,
              ordinal: i,
            })),
          );
        }
      });
      changed++;
    }

    if (changed) {
      logger.info(
        { orgId, changed, total: SHOP_FAQ_ARTICLES.length },
        "Applied shop-floor FAQ knowledge",
      );
    }
  } catch (err) {
    logger.error({ err }, "maybeApplyShopFaq failed");
  }
}
