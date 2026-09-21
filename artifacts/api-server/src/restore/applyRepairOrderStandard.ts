import { logger } from "../lib/logger";
import { seedArticleByDomain } from "../lib/knowledgeIngest";


const ORG_DOMAIN = "obryanautorepair.com";

// Answers the most basic floor question: "I have a clipboard with repair
// instructions — where do I go, what do I take, and what do I do?" The answer is
// always the same: read the repair order. It applies to every job, in the shop
// or on the road, so it lives in one citable knowledge article the assistant can
// surface. Kept as a boot updater (not a schema change) so it reaches the live
// O'Bryan org on the next deploy without a migration.
const ARTICLE = {
  title: "Where to Start Any Job — Read the Repair Order",
  source: "Standard",
  category: "Technicians",
  groupKey: null as string | null,
  summary:
    "When you're handed a clipboard or work order and aren't sure where to go, what to take, or what to do, the answer is always the same: read the repair order first. It applies to every job, in the shop or on the road.",
  body: `When you pick up a clipboard with repair instructions, do not guess where to go or what to do. The repair order (RO) is the answer. Read the repair order — all of it — before you move, grab a tool, or touch the vehicle. This is true for every job, whether it is an in-shop repair or an on-the-road / mobile call.

The repair order is the single source of truth for the job. Everything you need to start is written on it.

## Read the repair order first
1. Pick up the clipboard or pull up the RO and read it top to bottom before doing anything else.
2. Do not start walking, gathering parts, or working until you understand the whole RO.
3. If anything on the RO is missing or unclear, stop and ask the service advisor or your manager before you begin.

## Where to go
- The RO tells you the vehicle (year, make, model, color, and tag/stock or RO number) and where it is — which bay or lot spot in the shop, or the customer site/address for an on-the-road repair.
- Confirm you are at the correct vehicle by matching the VIN or plate on the RO before you start.

## What to take
- The RO lists the customer concern and the authorized work, which tells you the tools, equipment, and parts to bring.
- For an in-shop job, stage the parts and tools at the bay before you start.
- For an on-the-road / mobile job, load everything the RO calls for plus your standard service kit before you leave, since you cannot walk back to the shop.

## What to do
- Work the concern and the authorized lines exactly as written on the RO — confirm the customer's complaint, perform the authorized repair, and follow any priority or waiter notes.
- Document your findings (the Concern, Cause, and Correction) back on the RO as you go.
- Do not add or skip work that is not on the RO without getting it authorized first.

## The rule
For anything in the shop or on the road: when in doubt about where to go, what to take, or what to do, read the repair order. It answers all three.`,
};

// Idempotent: upserts the "read the repair order" standard article and its chunks
// for the O'Bryan org. Runs on every boot but only writes when the content
// differs, so the article id stays stable (citations reference it). The seed
// restore skips an already-populated production org, so this is how the live
// workspace gets the doc.
export async function maybeApplyRepairOrderStandard(): Promise<void> {
  if (!process.env.DATABASE_URL) return;
  try {
    const seeded = await seedArticleByDomain(ORG_DOMAIN, ARTICLE);
    if (!seeded) return;
    const orgId = seeded.organizationId;
    if (!seeded.created) return;

    logger.info({ orgId }, "Applied read-the-repair-order standard");
  } catch (err) {
    logger.error({ err }, "maybeApplyRepairOrderStandard failed");
  }
}
