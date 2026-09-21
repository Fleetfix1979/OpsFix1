import { logger } from "../lib/logger";
import { seedArticleByDomain } from "../lib/knowledgeIngest";


const ORG_DOMAIN = "obryanautorepair.com";

// Answers a common question: "What do I do with the laundry?" Dirty laundry gets
// bagged and dropped off at Convenient Laundry on Joplin St in Pittsburg, KS
// under O'Bryan Auto Repair; clean uniform shirts get folded and placed in the
// manager's office. Kept as a boot updater (not a schema change) so it reaches
// the live O'Bryan org on the next deploy without a migration.
const ARTICLE = {
  title: "What to Do With Laundry",
  source: "Standard",
  category: "Operations",
  groupKey: null as string | null,
  summary:
    "Dirty laundry needs to be bagged up and dropped off at Convenient Laundry on Joplin St in Pittsburg, KS under O'Bryan Auto Repair. Clean uniform shirts need to be folded and placed in the manager's office.",
  body: `If someone asks what to do with laundry, it depends on whether it is dirty or clean.

## Dirty laundry
Bag up the dirty laundry and drop it off at Convenient Laundry on Joplin St in Pittsburg, KS. Drop it off under the O'Bryan Auto Repair account.

## Clean laundry (uniform shirts)
If there is clean laundry that is uniform shirts, fold them and place them in the manager's office.`,
};

// Idempotent: inserts the laundry standard article and its chunks when missing.
// Existing articles are never overwritten, so manager edits survive restarts.
export async function maybeApplyLaundryStandard(): Promise<void> {
  if (!process.env.DATABASE_URL) return;
  try {
    const seeded = await seedArticleByDomain(ORG_DOMAIN, ARTICLE);
    if (!seeded) return;
    const orgId = seeded.organizationId;
    if (!seeded.created) return;

    logger.info({ orgId }, "Applied laundry standard");
  } catch (err) {
    logger.error({ err }, "maybeApplyLaundryStandard failed");
  }
}
