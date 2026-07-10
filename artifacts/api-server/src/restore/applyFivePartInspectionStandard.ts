import { and, eq } from "drizzle-orm";
import {
  db,
  organizationsTable,
  knowledgeArticlesTable,
  knowledgeChunksTable,
} from "@workspace/db";
import { logger } from "../lib/logger";

const ORG_DOMAIN = "obryanautorepair.com";

// Split the body into one chunk per "## Section", carrying the section title as
// the chunk heading. The generic chunkBody() leaves headings empty, which is
// fine for distinctively-worded standards; but "five part inspection" collides
// with the noisy "part(s)" token in the Parts Catalog, so this article needs
// its section titles (which contain "inspection", "walk around", etc.) in the
// heading field to earn the retrieval heading boost.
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

// The Five-Part Inspection — the "every car, every time" no-wrench inspection
// that drives the tech quote. Includes the video walkthrough as a bare URL so
// the knowledge detail view embeds the YouTube player inline. Kept as a boot
// updater (not a schema change) so it reaches the live O'Bryan org on the next
// deploy without a migration.
const ARTICLE = {
  title: "The Five-Part Inspection",
  source: "Standard",
  category: "Technical",
  groupKey: "technicians" as string | null,
  summary:
    "The Five-Part Inspection is the no-wrench inspection done on every car, every time (not the paid pre-purchase or pre-trip inspection). It takes about 15 minutes and drives the tech quote. The five parts are: 1) Walk around, 2) Interior, 3) Test drive, 4) Under hood, 5) Under car. Memorize what you see during each part, then make your notes after you finish that part.",
  body: `## The Five-Part Inspection

Video walkthrough: https://youtu.be/-wM7F92Os7Y

No matter whether your shop uses a 23-point or 105-point inspection, it all boils down to five parts. This is NOT the inspection you charge money for (that is your pre-purchase or pre-trip inspection). This is the inspection you do on every car, every time. It is a no-wrench inspection, it should take about 15 minutes, and it is what drives your tech quote to where it should be.

The five parts are, in order:

1. Walk around
2. Interior
3. Test drive
4. Under hood
5. Under car

The key habit for all five parts: do not stop to write things down while you are inspecting. Memorize what you see during each part, then make all your notes after you finish that part. Stopping to check boxes mid-inspection is a time killer and is how you miss things. You can run the battery test while walking around the car or during the under-hood part.

## Part 1: Walk around

This should take no more than about 45 seconds. Walk around the car and look at:

- Tires, and peek through the rims at the brakes if you can, to get a good baseline for the vehicle.
- Bubbling paint.
- Sagging suspension.
- Mirrors, lenses, inspection registration.
- Wiper blades, lamps and lenses.

Do not write anything down or check boxes during the walk around. Memorize what you see. Once you sit down for the interior inspection, then make your notes on what you saw outside.

## Part 2: Interior

After the walk around, get in and do the interior inspection:

- Stand on the brake pedal first. If there is going to be a hydraulic failure, you want it to happen right then, not on the road.
- Look for warning lamps.
- Listen for engine noises on startup and a battery that is laboring.
- Check the HVAC: make sure the AC and heat work, and check seat heaters.
- Move the shifter through reverse, neutral, and drive to check the motor mounts.

Use your ears and eyes to catch anything out of the ordinary. Write everything down after you finish the interior inspection, before the test drive.

## Part 3: Test drive

A short two- to three-minute drive, around the block or through a parking lot. This is not a highway test. Get into conditions where you can check:

- Suspension.
- Braking.
- Acceleration (engine performance) and transmission performance.
- Steering and how the vehicle handles.

The goal is a quick, good assessment of the powertrain, steering, suspension, and brakes. When you pull back into the bay, turn the car off and make your notes.

## Part 4: Under hood

Take a really good look under the hood:

- Belts and hoses.
- Fluids, and whether anything is leaking.
- How long since the last tune-up (for example, original spark plug boots or radiator hoses at 120,000 miles).

Do not write anything down until you finish the under-hood inspection, then check your boxes and take your pictures.

## Part 5: Under car

On the lift, inspect the undercar and steering/suspension:

- Shake down the steering and suspension. Look for wheel bearing play, tie rod end play, and ball joint play.
- Use a flashlight underneath. If you find an oil or transmission leak, do not diagnose it on the rack. Write down "oil leak detection service required" and move on, so you are not spending rack time on a repair the customer may not approve.
- Check all brake lines and fuel/gas lines.
- Check the fuel filter and how long since it was replaced.
- Look for any damage underneath and confirm the drain plug is not loose.

When you are done, take your notes and hand it off to your service advisor to build the estimate, or build the estimate yourself. With a battery test included, the whole five-part inspection should take about 14 to 15 minutes.`,
};

// Idempotent: upserts the five-part inspection article and its chunks for the
// O'Bryan org. Runs on every boot but only writes when the content differs,
// so the article id stays stable (citations reference it).
export async function maybeApplyFivePartInspectionStandard(): Promise<void> {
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

    logger.info({ orgId }, "Applied five-part inspection standard");
  } catch (err) {
    logger.error({ err }, "maybeApplyFivePartInspectionStandard failed");
  }
}
