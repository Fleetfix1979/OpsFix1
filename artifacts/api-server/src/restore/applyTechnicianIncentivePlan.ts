import { and, eq } from "drizzle-orm";
import {
  db,
  organizationsTable,
  knowledgeArticlesTable,
} from "@workspace/db";
import { ingestArticle } from "../lib/knowledgeIngest";
import { logger } from "../lib/logger";

const ORG_DOMAIN = "obryanautorepair.com";

const ARTICLE = {
  title: "Technician Incentive Plan",
  source: "Standard",
  category: "Technicians",
  groupKey: "technicians",
  summary:
    "Technician incentive tiers effective September 16, 2026, based on each technician's closed out billed hours in each independent Monday–Friday week.",
  body: `## Technician Incentive Plan

**Effective September 16, 2026.**

This plan is measured using closed out billed hours per technician for each Monday–Friday week. It does not follow the semi-monthly pay period. Each Monday–Friday week is measured independently; weeks are not combined or averaged across the semi-monthly pay period. The plan is designed to encourage consistent weekly production rather than waiting until the last week of the pay period.

## Weekly incentive tiers

The exact tier for each technician is based on that technician's closed out billed hours for that independent Monday–Friday week:

| Closed out billed hours per technician, per Monday–Friday week | Flat-rate tier | Sold-hours percentage |
| --- | --- | --- |
| 0–32 | Flat Rate Only | 80% of sold hrs |
| 33–39 | Flat Rate + $3 | 99% of sold hrs |
| 40–49 | Flat Rate + $5 | 120% |
| 50+ | Flat Rate + $7 | 125% |

## What this plan does and does not specify

The percentage values above are preserved as provided. Their calculation basis, how the flat-rate increases apply, and the treatment of fractional hours have not been specified. Ask management for clarification before using this table to calculate pay.`,
};

// Insert once so a manager's later in-app edits are never overwritten on
// restart. This is intentionally scoped to the O'Bryan organization only.
export async function maybeApplyTechnicianIncentivePlan(): Promise<void> {
  if (!process.env.DATABASE_URL) return;

  try {
    const [org] = await db
      .select()
      .from(organizationsTable)
      .where(eq(organizationsTable.domain, ORG_DOMAIN));
    if (!org) return;

    await db.transaction(async (tx) => {
      const [existing] = await tx
        .select({ id: knowledgeArticlesTable.id })
        .from(knowledgeArticlesTable)
        .where(
          and(
            eq(knowledgeArticlesTable.organizationId, org.id),
            eq(knowledgeArticlesTable.title, ARTICLE.title),
          ),
        );
      if (existing) return;

      await ingestArticle(tx, org.id, ARTICLE);
    });

    logger.info({ orgId: org.id }, "Technician incentive plan available");
  } catch (err) {
    logger.error({ err }, "maybeApplyTechnicianIncentivePlan failed");
  }
}