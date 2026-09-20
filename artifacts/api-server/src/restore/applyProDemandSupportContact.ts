import { and, eq, or } from "drizzle-orm";
import {
  db,
  organizationsTable,
  knowledgeArticlesTable,
} from "@workspace/db";
import { ingestArticle } from "../lib/knowledgeIngest";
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

      // Either title may have been edited in-app. Treat both as an existing
      // seeded article and never migrate or overwrite it during boot.
      if (existing.length > 0) return;

      await ingestArticle(tx, org.id, ARTICLE);
    });

    logger.info({ orgId: org.id }, "Desiree ProDemand support contact available");
  } catch (err) {
    logger.error({ err }, "maybeApplyProDemandSupportContact failed");
  }
}