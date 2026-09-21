import { logger } from "../lib/logger";
import { seedArticleByDomain } from "../lib/knowledgeIngest";


const ORG_DOMAIN = "obryanautorepair.com";

// Answers a common question: "Can I just change something outside of how it's
// done?" Policy 1.3.1 — changes to base systems must go through an approval
// process. Kept as a boot updater (not a schema change) so it reaches the live
// O'Bryan org on the next deploy without a migration.
const ARTICLE = {
  title: "Changes to Base Systems Must Go Through an Approval Process (1.3.1)",
  source: "Standard",
  category: "Operations",
  groupKey: null as string | null,
  summary:
    "No, you cannot just change something on your own. Per policy 1.3.1, changes to base systems must go through an approval process with a proper review first. Base systems are unchangeable without that review. Only the owner can push new systems that update base systems.",
  body: `If anyone asks whether they can just change something on their own, the answer is no. Per policy 1.3.1, changes to base systems must go through an approval process.

Base systems are unchangeable systems. You cannot change them without a proper review being performed first — do not just do it.

## What counts as a base system
- Inspections
- Notes, pictures, and videos
- RO write-up
- Estimating and close out
- Follow up
- The Show & Sell process
- Waiters and dropoffs
- Quality control

## The rule
- Base systems must not be changed without a proper review being performed before doing anything.
- Changes to base systems must go through the approval process.
- Only the owner can push new systems that update base systems.`,
};

// Idempotently inserts the base-systems change standard article and its chunks
// for the O'Bryan org. Runs on every boot but only writes when the content
// differs, so the article id stays stable (citations reference it). The seed
// restore skips an already-populated production org, so this is how the live
// workspace gets the doc.
export async function maybeApplyBaseSystemsChangeStandard(): Promise<void> {
  if (!process.env.DATABASE_URL) return;
  try {
    const seeded = await seedArticleByDomain(ORG_DOMAIN, ARTICLE);
    if (!seeded) return;
    const orgId = seeded.organizationId;
    if (!seeded.created) return;

    logger.info({ orgId }, "Applied base-systems-change standard");
  } catch (err) {
    logger.error({ err }, "maybeApplyBaseSystemsChangeStandard failed");
  }
}
