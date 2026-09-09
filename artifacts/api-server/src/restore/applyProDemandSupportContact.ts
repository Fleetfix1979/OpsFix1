import { and, eq } from "drizzle-orm";
import { db, organizationsTable, knowledgeArticlesTable } from "@workspace/db";
import { ingestArticle } from "../lib/knowledgeIngest";
import { logger } from "../lib/logger";

const ARTICLE = {
  title: "ProDemand Problems — Olivia Lawson Support Contact",
  source: "Support Contact",
  category: "Shop Tools & Logins",
  groupKey: null,
  summary:
    "For ProDemand problems, contact Olivia Lawson by call or text at 316-285-9290, email olivia.lawson@mitchell1.com, or visit www.mitchell1kansas.com.",
  body: `## ProDemand problems

For help with ProDemand problems, contact:

**Olivia Lawson**

- **Call or text:** [316-285-9290](tel:3162859290)
- **Email:** [olivia.lawson@mitchell1.com](mailto:olivia.lawson@mitchell1.com)
- **Website:** [www.mitchell1kansas.com](https://www.mitchell1kansas.com)

Search reference: ProDemand help, ProDemand problems, ProDemand support, Mitchell 1 support, Olivia Lawson, login help, software problem, and technical support.`,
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
      const [existing] = await tx
        .select({ id: knowledgeArticlesTable.id })
        .from(knowledgeArticlesTable)
        .where(
          and(
            eq(knowledgeArticlesTable.organizationId, org.id),
            eq(knowledgeArticlesTable.title, ARTICLE.title),
          ),
        );
      if (existing) return;
      await ingestArticle(tx, org.id, ARTICLE);
    });

    logger.info({ orgId: org.id }, "ProDemand support contact available");
  } catch (err) {
    logger.error({ err }, "maybeApplyProDemandSupportContact failed");
  }
}