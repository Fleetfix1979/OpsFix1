import { logger } from "../lib/logger";
import { seedArticleByDomain } from "../lib/knowledgeIngest";


const ORG_DOMAIN = "obryanautorepair.com";

// Sourced from the shop's Opening Checklist PDF. Answers "What is the shop
// opening procedure?" Kept as a boot updater (not a schema change) so it
// reaches the live O'Bryan org on the next deploy without a migration.
const ARTICLE = {
  title: "Shop Opening Procedure (Opening Checklist)",
  source: "Standard",
  category: "Operations",
  groupKey: null as string | null,
  summary:
    "The shop opening procedure: open by 7:00 am, disarm the alarm, turn on lights, open up the shop, turn on the PCs, turn on shop lights and breakers (air compressor, balancer, alignment lift), prepare for appointments, Advisor & Sales meeting at 7:15 am, Technician meeting at 7:30 am, production work at 8:00 am.",
  body: `## Shop opening procedure

The store must be open no later than **7:00 am**. Follow the opening checklist in order:

1. Disarm the alarm.
2. Turn on the lights.
3. Open up the shop.
4. Turn the PCs on and log in (the password is on the printed opening checklist), then open Google on them.
5. Turn on the shop lights and the breakers for:
   - Air compressor
   - Balancer
   - Alignment lift — also press the down button on the lift to stop the beeping.
6. Prepare for incoming appointments.

## Opening morning schedule

- **7:00 am** — store open (no later than this).
- **7:15 am** — Advisor & Sales meeting starts.
- **7:30 am** — Technician meeting starts.
- **8:00 am** — start production work.`,
};

// Idempotent: upserts the shop-opening standard article and its chunks for
// the O'Bryan org. Runs on every boot but only writes when the content
// differs, so the article id stays stable (citations reference it).
export async function maybeApplyShopOpeningStandard(): Promise<void> {
  if (!process.env.DATABASE_URL) return;
  try {
    const seeded = await seedArticleByDomain(ORG_DOMAIN, ARTICLE);
    if (!seeded) return;
    const orgId = seeded.organizationId;
    if (!seeded.created) return;

    logger.info({ orgId }, "Applied shop-opening standard");
  } catch (err) {
    logger.error({ err }, "maybeApplyShopOpeningStandard failed");
  }
}
