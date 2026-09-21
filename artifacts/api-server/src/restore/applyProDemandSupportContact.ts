import { logger } from "../lib/logger";
import { seedArticleByDomain } from "../lib/knowledgeIngest";

const OLD_TITLE = "ProDemand Problems — Olivia Lawson Support Contact";

const ARTICLE = {
  title: "ProDemand Problems — Desiree Lemaire Support Contact",
  source: "Support Contact",
  category: "Shop Tools & Logins",
  groupKey: null,
  summary:
    "For ProDemand problems, contact Desiree Lemaire at 316-244-4849 or desiree.lemaire@mitchell1.com.",
  body: `## ProDemand problems

For help with ProDemand problems, contact:

**Desiree Lemaire**

- **Work phone:** [316-244-4849](tel:3162444849)
- **Cell phone:** [316-244-4849](tel:3162444849)
- **Email:** [desiree.lemaire@mitchell1.com](mailto:desiree.lemaire@mitchell1.com)

Search reference: ProDemand help, ProDemand problems, ProDemand support, Mitchell 1 support, Desiree Lemaire, login help, software problem, and technical support.`,
};

// Insert once so later in-app manager edits are preserved.
export async function maybeApplyProDemandSupportContact(): Promise<void> {
  if (!process.env.DATABASE_URL) return;
  try {
    const seeded = await seedArticleByDomain("obryanautorepair.com", ARTICLE, {
      existingTitles: [ARTICLE.title, OLD_TITLE],
    });
    if (!seeded) return;
    const orgId = seeded.organizationId;
    logger.info({ orgId }, "Desiree ProDemand support contact available");
  } catch (err) {
    logger.error({ err }, "maybeApplyProDemandSupportContact failed");
  }
}
