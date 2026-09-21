import { logger } from "../lib/logger";
import { seedArticleByDomain } from "../lib/knowledgeIngest";


const ORG_DOMAIN = "obryanautorepair.com";

// Policy on management-provided lunches/meals (and shop air conditioning):
// these are optional perks, not entitlements. Provided when needed to keep
// production moving or for holidays/birthdays; food choices balance known
// team preferences and budget; complaining can cost the whole team the perk.
// Kept as a boot updater (not a schema change) so it reaches the live O'Bryan
// org on the next deploy without a migration.
const ARTICLE = {
  title: "Provided Lunches, Meals, and Shop Air Conditioning Are Perks",
  source: "Standard",
  category: "Human Resources",
  groupKey: null as string | null,
  summary:
    "Lunches and meals provided by management are optional perks, offered when needed to keep production moving or on holidays and birthdays. Food choices are based on what the team generally likes and on budget, not any one person's preferences. Complaining about provided meals — or the shop air conditioning — can end these perks for the whole team. Be grateful.",
  body: `Lunches and meals provided by management are optional. They are provided when management deems it a necessary item to keep production moving, and on holidays and birthdays.

## How food choices are made
- Food choices are made on the available information about what we know employees like or prefer.
- Choices are not made solely on any one employee's likes or dislikes.
- Some orders are made under a budgetary constraint.

## The expectation
- These are bonus meals — a perk, not an entitlement.
- Anyone who would like to complain about them will see how fast these bonus meals can disappear for the whole team.
- BE GRATEFUL.

## Shop air conditioning
- The same goes for air conditioning in the shop: it is a perk provided by management, not an entitlement. Complaints about it are treated the same way as complaints about provided meals.`,
};

// Idempotent: inserts the provided-meals standard article and its chunks when
// missing. Existing articles are never overwritten, so manager edits survive
// restarts.
export async function maybeApplyProvidedMealsStandard(): Promise<void> {
  if (!process.env.DATABASE_URL) return;
  try {
    const seeded = await seedArticleByDomain(ORG_DOMAIN, ARTICLE);
    if (!seeded) return;
    const orgId = seeded.organizationId;
    if (!seeded.created) return;

    logger.info({ orgId }, "Applied provided-meals standard");
  } catch (err) {
    logger.error({ err }, "maybeApplyProvidedMealsStandard failed");
  }
}
