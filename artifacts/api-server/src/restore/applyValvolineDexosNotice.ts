import { and, eq } from "drizzle-orm";
import {
  db,
  organizationsTable,
  knowledgeArticlesTable,
  knowledgeChunksTable,
} from "@workspace/db";
import { logger } from "../lib/logger";

const ORG_DOMAIN = "obryanautorepair.com";

// Split the body into one chunk per "## Section", carrying the section title
// as the chunk heading so distinctive terms ("dexos", "Valvoline", "part
// numbers") earn the retrieval heading boost.
function chunkByHeading(body: string): { heading: string; content: string }[] {
  const sections = body.split(/\n(?=## )/);
  const chunks: { heading: string; content: string }[] = [];
  for (const raw of sections) {
    const section = raw.trim();
    if (section.length < 20) continue;
    const m = section.match(/^##\s+(.+?)\r?\n/);
    const heading = m ? m[1]!.trim() : "";
    chunks.push({ heading, content: section });
  }
  return chunks;
}

// Valvoline dexos product change notice (supplier communication received
// July 13, 2026). Kept as a boot updater (not a schema change) so it reaches
// the live O'Bryan org on the next deploy without a migration.
const ARTICLE = {
  title: "Valvoline dexos Product Change: Bulk Full Synthetic Part Numbers",
  source: "Standard",
  category: "Operations",
  groupKey: null as string | null,
  summary:
    "Valvoline is switching select Full Synthetic Motor Oil products in bulk, tote, and drum sizes to new part numbers on July 27, 2026, and those large-pack products will no longer be labeled dexos approved. Use the new part numbers for orders shipping after July 27 (available in DASH and EDI starting July 20). dexos-approved oil remains available in Advanced Bay Box, 5-quart, and 1-quart sizes - use those smaller packages for GM vehicles that require dexos certified oil.",
  body: `## Valvoline dexos product change (July 2026)

Valvoline Global notified us that select Valvoline Full Synthetic Motor Oil products in bulk, tote, and drum sizes are transitioning to new part numbers, and those large-pack products will no longer be labeled dexos approved. Per Valvoline, this is due to global supply chain constraints, and the label and formulation change does not reflect a step back in product quality or performance. Valvoline affirms the representations and warranties in the supply agreement for these products.

Key dates:

- Monday, July 20, 2026: new part numbers become available in DASH and EDI for ordering. If you place an order with an expected ship date after July 27, use the new part numbers.
- July 27, 2026: the switch to the new product and part numbers takes effect for bulk, tote, and drum sizes.

## What this means for GM vehicles

The bulk product will no longer carry the dexos approved label. dexos-approved options remain available in the Valvoline Advanced Bay Box, 5-quart, and 1-quart package sizes while supplies last.

For any GM vehicle that requires dexos certified oil, use the smaller dexos-approved package sizes (Bay Box, 5-quart, or 1-quart), not the bulk oil. Valvoline provides a decision tree to estimate how much smaller-pack dexos product the shop needs, and the Valvoline representative can help evaluate customer mix and recommend the right ordering approach.

## Actions to take before the transition

1. Set up the new part numbers in the internal ordering systems as soon as possible.
2. Update any internal system, POS, DMS, or invoice references where needed.
3. Starting July 20, order with the new part numbers in DASH and EDI for anything shipping after July 27.
4. Watch for the bulk tank, reel, and line labels Valvoline is shipping to support the transition.
5. Swap the labels when the new bulk product arrives so the product and equipment labeling match.`,
};

// Idempotent: upserts the Valvoline dexos notice article and its chunks for
// the O'Bryan org. Runs on every boot but only writes when the content
// differs, so the article id stays stable (citations reference it).
export async function maybeApplyValvolineDexosNotice(): Promise<void> {
  if (!process.env.DATABASE_URL) return;
  try {
    const [org] = await db
      .select()
      .from(organizationsTable)
      .where(eq(organizationsTable.domain, ORG_DOMAIN));
    if (!org) return;
    const orgId = org.id;

    const [existing] = await db
      .select()
      .from(knowledgeArticlesTable)
      .where(
        and(
          eq(knowledgeArticlesTable.organizationId, orgId),
          eq(knowledgeArticlesTable.title, ARTICLE.title),
        ),
      );

    const upToDate =
      existing &&
      existing.body === ARTICLE.body &&
      existing.summary === ARTICLE.summary &&
      existing.source === ARTICLE.source &&
      existing.category === ARTICLE.category &&
      (existing.groupKey ?? null) === ARTICLE.groupKey;
    if (upToDate) return;

    await db.transaction(async (tx) => {
      let articleId: number;
      if (existing) {
        await tx
          .update(knowledgeArticlesTable)
          .set({
            source: ARTICLE.source,
            category: ARTICLE.category,
            groupKey: ARTICLE.groupKey,
            summary: ARTICLE.summary,
            body: ARTICLE.body,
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
            title: ARTICLE.title,
            source: ARTICLE.source,
            category: ARTICLE.category,
            groupKey: ARTICLE.groupKey,
            summary: ARTICLE.summary,
            body: ARTICLE.body,
          })
          .returning();
        if (!created) return;
        articleId = created.id;
      }

      const chunks = chunkByHeading(ARTICLE.body);
      if (chunks.length) {
        await tx.insert(knowledgeChunksTable).values(
          chunks.map((c, i) => ({
            organizationId: orgId,
            articleId,
            heading: c.heading,
            content: c.content,
            ordinal: i,
          })),
        );
      }
    });

    logger.info({ orgId }, "Applied Valvoline dexos notice");
  } catch (err) {
    logger.error({ err }, "maybeApplyValvolineDexosNotice failed");
  }
}
