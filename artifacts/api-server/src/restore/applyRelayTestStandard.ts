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

// A technician how-to: testing a standard 4-pin or 5-pin relay in a 12-volt
// system. Kept as a boot updater (not a schema change) so it reaches the live
// O'Bryan org on the next deploy without a migration.
const ARTICLE = {
  title: "How to Test a Relay in a 12-Volt System",
  source: "Standard",
  category: "Technicians",
  groupKey: null as string | null,
  summary:
    "Step-by-step method to test a standard 4-pin or 5-pin 12-volt relay: identify the pins, test coil resistance (ohms), test the internal switch (click test), and confirm switch continuity across pins 30 and 87.",
  body: `Follow this simple, step-by-step method to test a standard 4-pin or 5-pin relay in a 12-volt system.

Video walkthrough: https://youtu.be/ire7vyDqelg

## 1. Identify the pins
Most relays have a pinout diagram and numbers printed on the casing. Standard automotive relays follow this numbering:
- Pins 85 & 86: The coil circuit (controls the relay).
- Pin 30: The common power feed (where main power enters).
- Pin 87: The normally open (NO) contact (sends power out when activated).
- Pin 87a (on 5-pin relays): The normally closed (NC) contact (receives power when the relay is at rest).

## 2. Test coil resistance (the ohms test)
Verify the coil is intact before applying power.
- Set your multimeter to read resistance (Ω) (or the 200 Ω range).
- Touch your multimeter leads to Pin 85 and Pin 86.
- Healthy reading: typically between 50 Ω and 120 Ω (depending on the specific relay).
- Faulty reading: an open loop reading (OL or infinite resistance) indicates a broken internal wire, meaning the relay is dead.

## 3. Test the internal switch (the "click" test)
Check if the coil can physically pull the switch closed.
- Take two jumper wires and connect them to your 12-volt battery.
- Briefly touch one jumper wire from the negative battery terminal to Pin 85, and the other from the positive battery terminal to Pin 86.
- Healthy result: you should immediately hear a distinct, audible "click". If the relay doesn't click, the coil is not activating.

## 4. Test switch continuity (the ultimate multimeter check)
Just because a relay clicks does not mean it works properly. Internal carbon buildup can prevent electricity from flowing.
- While the 12-volt battery is still connected to Pins 85 and 86 to keep the relay activated, set your multimeter to continuity or resistance.
- Touch your multimeter leads to Pin 30 and Pin 87.
- Healthy reading: the meter should beep (continuity) or show near zero resistance (e.g., 0.1 Ω to 0.5 Ω).
- If you get an OL or high resistance reading, the internal contacts are burnt out, and the relay should be replaced.`,
};

// Idempotent: upserts the relay-test standard article and its chunks for the
// O'Bryan org. Runs on every boot but only writes when the content differs, so
// the article id stays stable (citations reference it). The seed restore skips
// an already-populated production org, so this is how the live workspace gets
// the doc.
export async function maybeApplyRelayTestStandard(): Promise<void> {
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

    logger.info({ orgId }, "Applied relay-test standard");
  } catch (err) {
    logger.error({ err }, "maybeApplyRelayTestStandard failed");
  }
}
