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
// as the chunk heading so distinctive terms ("fill plug", "wheel seal",
// "prybar") earn the retrieval heading boost.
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

interface StandardArticle {
  title: string;
  source: string;
  category: string;
  groupKey: string | null;
  summary: string;
  body: string;
}

// Heavy-duty driveline and chassis standards requested July 14, 2026:
// fluid fill plug locations (differential, manual and automatic semi
// transmissions), inner wheel seal leak inspection with wheels installed,
// and the chassis-first inspection for grinding complaints blamed on the
// transmission. Boot updaters so they reach the live O'Bryan org on the
// next deploy without a migration.
const ARTICLES: StandardArticle[] = [
  {
    title:
      "Differential and Transmission Fluid Fill Plugs: Semi Trucks (Locations, Check, and Fill)",
    source: "Standard",
    category: "Technical",
    groupKey: null,
    summary:
      "Where to find the fluid fill/check plugs on semi rear-end differentials, manual transmissions, and automatic/automated transmissions, and how to check and fill each one correctly. Fluid level is correct when it is even with the bottom of the fill plug hole (except Allison automatics, which use a dipstick or electronic level check).",
    body: `## Differential fill plug location: semi rear end

On most heavy-duty drive axles (Meritor, Eaton, Dana/Spicer), the fill plug is on the rear face of the differential carrier or axle housing, at or slightly below the axle centerline. Some carriers place it on the front face of the housing instead, and banjo-style housings may use a plug on the side of the bowl. Do not confuse the fill plug with the drain plug, which is at the bottom of the housing.

Checking and filling a differential:

1. Park the truck on level ground. A truck on a slope will read wrong.
2. Clean around the plug before removing it so dirt cannot fall into the housing.
3. Remove the fill plug. The lube level is correct when it is even with the bottom of the fill plug hole. If you can touch the oil with your fingertip through the hole, it is at or near level.
4. Fill through the same hole until lube just starts to run back out, then reinstall the plug and torque it to the axle maker's spec.
5. On tandem axles, check both the forward-rear and rear-rear axles. The power divider (inter-axle differential) on the forward-rear axle may have its own separate fill point on some models. Check for a filter or magnet on the plug and clean it before reinstalling.
6. Use the axle manufacturer's specified lube (typically 75W-90 or 80W-140 synthetic gear oil, depending on the axle and application). When in doubt, look up the spec by axle model tag; do not guess.

## Manual semi transmission fill plug (Eaton Fuller, Mack, Meritor)

Manual heavy-duty transmissions (Eaton Fuller 10/13/18-speeds, Mack, Meritor) have the fill/check plug on the side of the transmission case, roughly halfway up the case. The drain plug is on the bottom of the case.

1. Check with the truck level and the transmission cool enough to touch. Hot oil expands and can read high.
2. Remove the side fill plug. Oil should be dead level with the bottom of the plug hole. Being able to see or touch the oil is not good enough; it must be level with the hole. Eaton is explicit on this: one inch low is roughly a gallon low.
3. Fill through the plug hole until oil begins to seep back out, then reinstall and torque the plug.
4. Use the specified lube. Most Eaton Fuller manuals call for approved synthetic transmission fluid (such as PS-386 spec / Eaton-approved 50-weight synthetic). Do not put EP gear oil in a manual transmission that calls for synthetic trans fluid unless the manufacturer approves it.

## Automatic and automated semi transmission fluid check

Automatic (Allison) and automated manual (Eaton AutoShift/UltraShift, Detroit DT12, Volvo I-Shift, Mack mDRIVE) transmissions check differently:

- Allison automatics (3000/4000 series): most have a dipstick and are checked at operating temperature, engine idling, in Neutral, on level ground. Many also support an electronic fluid level check through the shift pad (hold the up and down arrows together) which reads level on the display. Fill through the dipstick tube. Use Allison-approved TES 295 / TES 668 fluid.
- Automated manuals (AutoShift, UltraShift, DT12, I-Shift, mDRIVE): these are mechanically manual gearboxes with a computer shifting them. They check like a manual: a fill/check plug on the side of the case, fluid level even with the bottom of the plug hole, truck level. They still require the manufacturer's approved synthetic fluid; the wrong fluid will damage clutch actuators and shift hardware.

If you are not sure which transmission is in the truck, read the tag on the transmission case before opening anything. Record fluid type and quantity added on the repair order every time.`,
  },
  {
    title:
      "Spotting an Inner Wheel Seal Leak on a Semi Hub (Wheels and Backing Plate Installed)",
    source: "Standard",
    category: "Technical",
    groupKey: null,
    summary:
      "How to visually confirm an inner wheel seal leak on a semi hub without pulling the wheels: move the dust shields out of the way and shine a light up behind the backing plate to see the back of the hub and the seal area. Wet gear oil tracking from the seal area confirms the leak.",
    body: `## Spotting an inner wheel seal leak with the wheels installed

When a semi comes in with a suspected leaking inner wheel seal and the wheels and backing plate are still installed, you cannot see the seal area directly. Do not guess from streaks on the outside of the wheel alone; confirm it visually.

Standard procedure:

1. Chock the truck and make sure it cannot move. If you need the wheel to rotate to inspect all the way around, jack and support the axle properly per our jacking standards.
2. Locate the dust shields behind the brake assembly. Move the dust shields out of the way (bend the access tabs or remove the shield fasteners as designed) so you can see up behind the backing plate.
3. Shine a good light up into the gap toward the back of the hub and the inner seal area. Look for wet, shiny gear oil at the seal, tracking down the backing plate, or slung outward in a spiral pattern on the inside of the brake assembly.
4. Check the brake shoes and drum surface while you are in there. If gear oil has reached the linings, the shoes are contaminated and must be replaced, not cleaned; note it on the repair order.
5. Compare both hub ends on the same axle. A dry hub on the other side gives you a reference for what normal looks like.
6. Put the dust shields back in position when you are done. They are there to keep debris off the brakes; do not leave them bent open or off the truck.

What confirms the leak: fresh wet oil at the seal area or a low differential/hub lube level combined with oil tracking from behind the hub. Old dry staining alone does not confirm an active leak; wipe the area, run or rotate the wheel, and recheck.

Write your findings in the 3Cs on the repair order: what you saw, where the oil was, and whether the brakes were contaminated.`,
  },
  {
    title:
      "Grinding Noise Blamed on the Transmission: Inspect Chassis and Suspension First",
    source: "Standard",
    category: "Technical",
    groupKey: null,
    summary:
      "When a customer complains of grinding from the transmission area, do not condemn the transmission first. Pry-test the track bars, suspension components, wishbones, and mounting hardware on all axles using a full-size heavy-duty prybar. Loose or worn chassis components transmit noise that is easily mistaken for a transmission problem.",
    body: `## Grinding from the transmission area: check the chassis first

If a customer complains about grinding coming from the transmission area, do not assume the transmission is the problem. Loose or worn chassis and suspension components transmit noise and vibration through the frame that drivers commonly describe as "the transmission grinding." Condemning a transmission without ruling out the chassis wastes money and loses trust.

Required inspection before any transmission diagnosis:

1. Get the truck safely supported so suspension components are accessible.
2. Using a full-size heavy-duty prybar, pry-test all of the following for movement, wear, and looseness. A heavy-duty bar is required because these joints need real load to reveal play; a small light-duty prybar will not move them and will hide a bad joint.
3. Inspect on every axle, front and rear:
   - Track bars (panhard rods) and their bushings and brackets
   - Torque rods / radius rods and wishbones (V-rods), including the frame and axle ends
   - Spring hangers, shackles, pins, and bushings
   - U-bolts and axle seats (check torque per our U-bolt torque standard)
   - Engine and transmission mounts and crossmember bolts
   - All suspension mounting hardware: look for shiny/rusty witness marks, elongated holes, and broken or missing fasteners
4. Pry against each joint while watching for movement between the parts. Any visible relative movement in a torque rod, wishbone, or track bar joint is a failed joint; write it up.
5. Also verify driveline basics while you are under the truck: U-joints, slip yoke, center bearing, and driveshaft guards.

Only after the chassis, suspension, and mounts check out do you move to an actual transmission diagnosis (clutch, gear condition, fluid level and condition per the fluid fill plug standard).

Document everything in the 3Cs: what you pried on, what moved, and what you found. If you find loose mounting hardware, torque it to spec and note the before/after condition.`,
  },
];

// Idempotent: upserts the heavy-duty driveline standards articles and their
// chunks for the O'Bryan org. Runs on every boot but only writes when the
// content differs, so article ids stay stable (citations reference them).
export async function maybeApplyHeavyDutyDrivelineStandards(): Promise<void> {
  if (!process.env.DATABASE_URL) return;
  try {
    const [org] = await db
      .select()
      .from(organizationsTable)
      .where(eq(organizationsTable.domain, ORG_DOMAIN));
    if (!org) return;
    const orgId = org.id;

    for (const article of ARTICLES) {
      const [existing] = await db
        .select()
        .from(knowledgeArticlesTable)
        .where(
          and(
            eq(knowledgeArticlesTable.organizationId, orgId),
            eq(knowledgeArticlesTable.title, article.title),
          ),
        );

      const upToDate =
        existing &&
        existing.body === article.body &&
        existing.summary === article.summary &&
        existing.source === article.source &&
        existing.category === article.category &&
        (existing.groupKey ?? null) === article.groupKey;
      if (upToDate) continue;

      await db.transaction(async (tx) => {
        let articleId: number;
        if (existing) {
          await tx
            .update(knowledgeArticlesTable)
            .set({
              source: article.source,
              category: article.category,
              groupKey: article.groupKey,
              summary: article.summary,
              body: article.body,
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
              title: article.title,
              source: article.source,
              category: article.category,
              groupKey: article.groupKey,
              summary: article.summary,
              body: article.body,
            })
            .returning();
          if (!created) return;
          articleId = created.id;
        }

        const chunks = chunkByHeading(article.body);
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

      logger.info(
        { orgId, title: article.title },
        "Applied heavy-duty driveline standard",
      );
    }
  } catch (err) {
    logger.error({ err }, "maybeApplyHeavyDutyDrivelineStandards failed");
  }
}
