import { logger } from "../lib/logger";
import { seedArticleByDomain } from "../lib/knowledgeIngest";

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
// ground HR/policy answers on a single policy at a time. Existing articles are
// never overwritten, so manager edits survive restarts. Kept as a boot updater
// (not a schema change / seed) so it reaches the live org on the next deploy.
export async function maybeApplyHandbook(): Promise<void> {
  if (!process.env.DATABASE_URL) return;
  try {
    let orgId: number | null = null;
    let created = 0;
    for (const article of HANDBOOK_ARTICLES) {
      const body = buildBody(article.sections);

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
          chunks: article.sections.map((section) => ({
            heading: section.heading,
            content: section.content,
          })),
        },
      );
      if (!seeded) return;
      orgId = seeded.organizationId;
      if (seeded.created) created++;

    }

    if (created) {
      logger.info(
        { orgId, created, total: HANDBOOK_ARTICLES.length },
        "Applied employee handbook knowledge",
      );
    }
  } catch (err) {
    logger.error({ err }, "maybeApplyHandbook failed");
  }
}
