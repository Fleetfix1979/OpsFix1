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

// Sourced from the shop's Procedure Daily Closing Checklist PDF. Answers
// "What is the shop closing procedure?" Kept as a boot updater (not a schema
// change) so it reaches the live O'Bryan org on the next deploy without a
// migration.
const ARTICLE = {
  title: "Shop Closing Procedure (Daily Closing Checklist)",
  source: "Standard",
  category: "Operations",
  groupKey: null as string | null,
  summary:
    "The daily shop closing procedure: 4:30 pm cleanup (trash, sweep, cores, used tires), 4:45 pm offices and restrooms, 5:00 pm shutdown (air compressor off at breaker, heat lowered seasonally, tire storage locked, doors locked, keys in), thank employees at the door, count down the cash drawer into the safe, run sales reports into Tool Kit, manager final walk-around, set the alarm and lock the front door.",
  body: `## Shop closing procedure

The daily closing checklist runs on a schedule through the end of the day:

### 4:30 pm — non-essential employees

- All trash taken out.
- Shop areas swept and washed down.
- Cores brought to the parts return area.
- Used tires taken out.

### 4:45 pm — front offices and restrooms

- Front offices and restrooms swept and mopped; toilets and sinks cleaned.

### 5:00 pm — shutdown

- Air compressor turned off at the breaker.
- Lower the heater temp to 50 degrees in the shop (late fall, winter, and spring).
- Outside tire storage secured and locked.
- Inflatable turned off.
- Service and tow vehicles plugged in (late fall, winter, and spring).
- All shop doors closed and locked.
- All windows on cars rolled up; keys brought in and locked.
- Technicians clocked out, unless on call or involved in late repairs.
- At the front door: thank employees with a handshake and wish them a safe drive. Good moment to ask about the family.

## Closing out the day

1. Lock the front door.
2. Get the drawer count sheet and count down the cash drawer, then put the cash drawer in the safe.
3. Run the sales reports and enter them in Tool Kit:
   - Daily sales analysis
   - Gross profit report
   - Day production report
   - Pipeline report

## Manager before leaving

- Perform a final walk-around and check that:
  - Doors are locked.
  - Tires are put away.
  - Lights are off.
  - Office thermostat is lowered to 50 degrees.
- Set the alarm and lock the front door.`,
};

// Idempotent: upserts the shop-closing standard article and its chunks for
// the O'Bryan org. Runs on every boot but only writes when the content
// differs, so the article id stays stable (citations reference it).
export async function maybeApplyShopClosingStandard(): Promise<void> {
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

    logger.info({ orgId }, "Applied shop-closing standard");
  } catch (err) {
    logger.error({ err }, "maybeApplyShopClosingStandard failed");
  }
}
