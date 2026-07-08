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

// Sourced from the shop's Opening Checklist PDF. Answers "What is the shop
// opening procedure?" Kept as a boot updater (not a schema change) so it
// reaches the live O'Bryan org on the next deploy without a migration.
const ARTICLE = {
  title: "Shop Opening Procedure (Opening Checklist)",
  source: "Standard",
  category: "Operations",
  groupKey: null as string | null,
  summary:
    "The shop opening procedure: open by 7:15 am, disarm the alarm, turn on lights, open up the shop, turn on the PCs, turn on shop lights and breakers (air compressor, balancer, alignment lift), prepare for appointments, morning meeting at 7:30 am, production work at 8:00 am.",
  body: `## Shop opening procedure

The store must be open no later than **7:15 am**. Follow the opening checklist in order:

1. Disarm the alarm.
2. Turn on the lights.
3. Open up the shop.
4. Turn the PCs on and log in (the password is on the printed opening checklist), then open Google on them.
5. Turn on the shop lights and the breakers for:
   - Air compressor
   - Balancer
   - Alignment lift — also press the down button on the lift to stop the beeping.
6. Prepare for incoming appointments.

## Opening morning schedule

- **7:15 am** — store open (no later than this).
- **7:30 am** — start the morning meeting.
- **8:00 am** — start production work.`,
};

// Idempotent: upserts the shop-opening standard article and its chunks for
// the O'Bryan org. Runs on every boot but only writes when the content
// differs, so the article id stays stable (citations reference it).
export async function maybeApplyShopOpeningStandard(): Promise<void> {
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

    logger.info({ orgId }, "Applied shop-opening standard");
  } catch (err) {
    logger.error({ err }, "maybeApplyShopOpeningStandard failed");
  }
}
