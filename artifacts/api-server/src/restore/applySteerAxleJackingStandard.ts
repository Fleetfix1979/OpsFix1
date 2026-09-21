import { logger } from "../lib/logger";
import { seedArticleByDomain } from "../lib/knowledgeIngest";


const ORG_DOMAIN = "obryanautorepair.com";

// Safety standard: safe jacking points on a semi-truck steer axle, with the
// annotated diagram served from the web app's public/diagrams directory. Kept
// as a boot updater (not a schema change) so it reaches the live O'Bryan org
// on the next deploy without a migration.
const ARTICLE = {
  title: "Safe Jacking Points: Semi-Truck Steer Axle",
  source: "Standard",
  category: "Technicians",
  groupKey: null as string | null,
  summary:
    "Where to safely place a jack on a semi-truck steer axle: only on the main solid steer axle beam near the leaf spring seats. Never jack from the steering linkage (tie rods), frame crossmembers, or unreinforced frame areas. Chock the vehicle on stable ground and use jacks and stands rated for the load.",
  body: `![Safe jacking points diagram — semi-truck steer axle](diagrams/semi-steer-axle-jacking-points.png)

Here is a detailed diagram showing the safe jacking points on a semi-truck steer axle.

## The safe jacking point: the steer axle beam
As indicated by the green checkmarks in the diagram, the main solid steer axle beam near the leaf spring seats is the only truly safe point to lift the axle. This provides a stable, reinforced lifting surface.

## Never jack from these points
It is critical to never attempt to jack from:
- The steering linkage (tie rods)
- Frame crossmembers
- Unreinforced frame areas

These can fail and lead to catastrophic injury or equipment damage.

## Before you lift
- Always ensure the vehicle is properly chocked on stable ground.
- Use jacks and jack stands rated for the heavy load of a semi-truck.`,
};

// Idempotent: inserts the steer-axle jacking standard and its chunks when
// missing for the O'Bryan org. Existing articles are never overwritten.
export async function maybeApplySteerAxleJackingStandard(): Promise<void> {
  if (!process.env.DATABASE_URL) return;
  try {
    const seeded = await seedArticleByDomain(ORG_DOMAIN, ARTICLE);
    if (!seeded) return;
    const orgId = seeded.organizationId;
    if (!seeded.created) return;

    logger.info({ orgId }, "Applied steer-axle jacking standard");
  } catch (err) {
    logger.error({ err }, "maybeApplySteerAxleJackingStandard failed");
  }
}
