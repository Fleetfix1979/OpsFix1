import { logger } from "../lib/logger";
import { seedArticleByDomain } from "../lib/knowledgeIngest";

import { SHOP_FAQ_ARTICLES } from "./shopFaqData";
import { correctNoWrenchFaqAnswer } from "./applyNoWrenchWalkInPolicy";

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
    let orgId: number | null = null;
    let changed = 0;
    for (const article of SHOP_FAQ_ARTICLES) {
      const qa = article.qa.map(({ q, a }) => ({
        q,
        a: correctNoWrenchFaqAnswer(article.title, a),
      }));
      const body = buildBody(qa);

      const seeded = await seedArticleByDomain(
        ORG_DOMAIN,
        {
          title: article.title,
          source: SOURCE,
          category: article.category,
          groupKey: GROUP_KEY,
          summary: article.summary,
          body,
        },
        {
          chunks: qa.map((p) => ({
            heading: p.q,
            content: p.a,
          })),
        },
      );
      if (!seeded) return;
      orgId = seeded.organizationId;
      if (seeded.created) changed++;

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
