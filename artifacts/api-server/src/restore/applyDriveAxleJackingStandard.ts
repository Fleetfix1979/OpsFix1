import { logger } from "../lib/logger";
import { seedArticleByDomain } from "../lib/knowledgeIngest";


const ORG_DOMAIN = "obryanautorepair.com";

// Safety standard: safe jacking points on the drive axles of a semi-tractor,
// with the annotated diagram served from the web app's public/diagrams
// directory. Kept as a boot updater (not a schema change) so it reaches the
// live O'Bryan org on the next deploy without a migration.
const ARTICLE = {
  title: "Safe Jacking Points: Semi-Tractor Drive Axles",
  source: "Standard",
  category: "Technicians",
  groupKey: null as string | null,
  summary:
    "Where to safely place a jack on the drive axles of a semi-tractor: only on the solid axle housing beam near the suspension seats. Never jack from the differential pumpkin, suspension components (air bags, suspension arms), the rear crossmember, or unreinforced areas of the frame. Chock the vehicle on stable ground and use jacks and stands rated for the load.",
  body: `![Safe jacking points diagram — semi-tractor drive axles](diagrams/semi-tractor-drive-axle-jacking-points.png)

This diagram illustrates the safe jacking points for the drive axles of a semi-tractor.

## The safe jacking point: the solid axle housing beam
ALWAYS jack on the solid axle housing beam, specifically near the suspension seats, as shown by the green checkmarks in the diagram.

## Never jack from these points
NEVER attempt to jack from, as marked by the red X icons in the diagram:
- Differential pumpkin (the central differential housing)
- Suspension components: air suspension bags and suspension arms
- Rear crossmember (the frame crossmember at the very rear)
- Unreinforced areas of the main frame rail

## Before you lift
- ENSURE the vehicle is chocked and on stable ground before beginning any work.
- USE jacks and jack stands that are rated for the load of the vehicle, as shown by the rated jack stand in the diagram.`,
};

// Idempotent: upserts the drive-axle jacking standard and its chunks for the
// O'Bryan org. Runs on every boot but only writes when the content differs, so
// the article id stays stable (citations reference it).
export async function maybeApplyDriveAxleJackingStandard(): Promise<void> {
  if (!process.env.DATABASE_URL) return;
  try {
    const seeded = await seedArticleByDomain(ORG_DOMAIN, ARTICLE);
    if (!seeded) return;
    const orgId = seeded.organizationId;
    if (!seeded.created) return;

    logger.info({ orgId }, "Applied drive-axle jacking standard");
  } catch (err) {
    logger.error({ err }, "maybeApplyDriveAxleJackingStandard failed");
  }
}
