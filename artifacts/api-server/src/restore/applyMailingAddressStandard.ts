import { logger } from "../lib/logger";
import { seedArticleByDomain } from "../lib/knowledgeIngest";


const ORG_DOMAIN = "obryanautorepair.com";

// Answers a common question: "What is our mailing address?" Kept as a boot
// updater (not a schema change) so it reaches the live O'Bryan org on the next
// deploy without a migration.
const ARTICLE = {
  title: "Our Mailing Address",
  source: "Standard",
  category: "Company Info",
  groupKey: null as string | null,
  summary:
    "If someone asks for our mailing address, it is 101 W 29th, Box G110, Pittsburg, KS 66762.",
  body: `If someone asks for our mailing address, give them this:

101 W 29th
Box G110
Pittsburg, KS 66762

Use this address for any mail or correspondence sent to us.`,
};

// Idempotent: upserts the mailing-address standard article and its chunks for
// the O'Bryan org. Runs on every boot but only writes when the content differs,
// so the article id stays stable (citations reference it). The seed restore
// skips an already-populated production org, so this is how the live workspace
// gets the doc.
export async function maybeApplyMailingAddressStandard(): Promise<void> {
  if (!process.env.DATABASE_URL) return;
  try {
    const seeded = await seedArticleByDomain(ORG_DOMAIN, ARTICLE);
    if (!seeded) return;
    const orgId = seeded.organizationId;
    if (!seeded.created) return;

    logger.info({ orgId }, "Applied mailing-address standard");
  } catch (err) {
    logger.error({ err }, "maybeApplyMailingAddressStandard failed");
  }
}
