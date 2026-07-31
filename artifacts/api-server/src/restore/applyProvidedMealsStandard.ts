import { and, eq } from "drizzle-orm";
import {
  db,
  organizationsTable,
  knowledgeArticlesTable,
  knowledgeChunksTable,
} from "@workspace/db";
import { chunkBody } from "../lib/knowledgeIngest";
import { logger } from "../lib/logger";

const ORG_DOMAIN = "obryanautorepair.com";

// Policy on management-provided lunches/meals (and shop air conditioning):
// these are optional perks, not entitlements. Provided when needed to keep
// production moving or for holidays/birthdays; food choices balance known
// team preferences and budget; complaining can cost the whole team the perk.
// Kept as a boot updater (not a schema change) so it reaches the live O'Bryan
// org on the next deploy without a migration.
const ARTICLE = {
  title: "Provided Lunches, Meals, and Shop Air Conditioning Are Perks",
  source: "Standard",
  category: "Human Resources",
  groupKey: null as string | null,
  summary:
    "Lunches and meals provided by management are optional perks, offered when needed to keep production moving or on holidays and birthdays. Food choices are based on what the team generally likes and on budget, not any one person's preferences. Complaining about provided meals — or the shop air conditioning — can end these perks for the whole team. Be grateful.",
  body: `Lunches and meals provided by management are optional. They are provided when management deems it a necessary item to keep production moving, and on holidays and birthdays.

## How food choices are made
- Food choices are made on the available information about what we know employees like or prefer.
- Choices are not made solely on any one employee's likes or dislikes.
- Some orders are made under a budgetary constraint.

## The expectation
- These are bonus meals — a perk, not an entitlement.
- Anyone who would like to complain about them will see how fast these bonus meals can disappear for the whole team.
- BE GRATEFUL.

## Shop air conditioning
- The same goes for air conditioning in the shop: it is a perk provided by management, not an entitlement. Complaints about it are treated the same way as complaints about provided meals.`,
};

// Idempotent: upserts the provided-meals standard article and its chunks for
// the O'Bryan org. Runs on every boot but only writes when the content
// differs, so the article id stays stable (citations reference it).
export async function maybeApplyProvidedMealsStandard(): Promise<void> {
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

      const chunks = chunkBody(ARTICLE.body);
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

    logger.info({ orgId }, "Applied provided-meals standard");
  } catch (err) {
    logger.error({ err }, "maybeApplyProvidedMealsStandard failed");
  }
}
