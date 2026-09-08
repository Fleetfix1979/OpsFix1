import { and, eq } from "drizzle-orm";
import { db, organizationsTable, knowledgeArticlesTable } from "@workspace/db";
import { ingestArticle } from "../lib/knowledgeIngest";
import { logger } from "../lib/logger";

const ARTICLE = {
  title: "How to Generate a PO Number",
  source: "Standard",
  category: "Operations",
  groupKey: null,
  summary: "Generate a purchase order (PO) number using employee initials, store number, purchase type, and purchase details. Use the approved labels exactly and ask your manager if unsure.",
  body: `## HOW TO GENERATE A PO NUMBER

Use this format:

\`[Employee Initials] [Store Number] ([Type]) ([Details])\`

Example:

\`SS 745065 ([Type]) ([Details])\`

- SS — Employee initials
- 745065 — Store number
- ([Type]) — Purchase type
- ([Details]) — Purchase details

Replace SS with your initials and 745065 with the applicable store number.

## ACCEPTABLE TYPES AND DETAILS

- \`(Stock) (Inventory count)\`
- \`(OIF) (RO# __________)\`
- \`(Vehicle, Company)\`

Use the labels as shown. If you are unsure which type or details apply, ask your manager.

Search reference: PO number, purchase order number, generate a PO, employee initials, store number, Stock, OIF, RO number, company vehicle.`,
};

// Insert once so subsequent manager edits are not overwritten on restart.
export async function maybeApplyPoNumberStandard(): Promise<void> {
  if (!process.env.DATABASE_URL) return;
  try {
    const [org] = await db.select().from(organizationsTable)
      .where(eq(organizationsTable.domain, "obryanautorepair.com"));
    if (!org) return;
    await db.transaction(async (tx) => {
      const [existing] = await tx.select({ id: knowledgeArticlesTable.id })
        .from(knowledgeArticlesTable)
        .where(and(
          eq(knowledgeArticlesTable.organizationId, org.id),
          eq(knowledgeArticlesTable.title, ARTICLE.title),
        ));
      if (existing) return;
      await ingestArticle(tx, org.id, ARTICLE);
    });
    logger.info({ orgId: org.id }, "PO number standard available");
  } catch (err) {
    logger.error({ err }, "maybeApplyPoNumberStandard failed");
  }
}