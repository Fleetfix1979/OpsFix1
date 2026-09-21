import { logger } from "../lib/logger";
import { seedArticleByDomain } from "../lib/knowledgeIngest";


const ORG_DOMAIN = "obryanautorepair.com";

// Answers a common question: "How do I set up an Uber ride for parts delivery?"
// Log in to Uber Central and follow the training video. Kept as a boot updater
// (not a schema change) so it reaches the live O'Bryan org on the next deploy
// without a migration.
//
// NOTE: the training video link was not provided yet. Drop the URL into VIDEO_URL
// below and it will be appended to the article body on the next boot.
const VIDEO_URL = "";

const ARTICLE = {
  title: "How to Set Up an Uber Ride for Parts Delivery",
  source: "Standard",
  category: "Operations",
  groupKey: null as string | null,
  summary:
    "To set up an Uber ride for parts delivery, log in to Uber Central and follow the training video.",
  body: `If someone asks how to set up an Uber ride for parts delivery, log in to Uber Central and set up the ride from there.

## What to do
- Log in to Uber Central.
- Set up the ride for the parts delivery from the Uber Central dashboard.
- Follow the training video for the step-by-step walkthrough.${
    VIDEO_URL ? `\n\nTraining video: ${VIDEO_URL}` : ""
  }`,
};

// Idempotent: upserts the Uber-parts-delivery standard article and its chunks
// for the O'Bryan org. Runs on every boot but only writes when the content
// differs, so the article id stays stable (citations reference it). The seed
// restore skips an already-populated production org, so this is how the live
// workspace gets the doc.
export async function maybeApplyUberPartsDeliveryStandard(): Promise<void> {
  if (!process.env.DATABASE_URL) return;
  try {
    const seeded = await seedArticleByDomain(ORG_DOMAIN, ARTICLE);
    if (!seeded) return;
    const orgId = seeded.organizationId;
    if (!seeded.created) return;

    logger.info({ orgId }, "Applied uber-parts-delivery standard");
  } catch (err) {
    logger.error({ err }, "maybeApplyUberPartsDeliveryStandard failed");
  }
}
