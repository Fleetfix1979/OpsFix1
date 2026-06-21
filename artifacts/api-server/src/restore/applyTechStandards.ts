import { and, eq } from "drizzle-orm";
import {
  db,
  organizationsTable,
  rolesTable,
  playbooksTable,
} from "@workspace/db";
import { logger } from "../lib/logger";

const ORG_DOMAIN = "obryanautorepair.com";

type Kpi = { name: string; target: string };

// Desired KPI sets, keyed by role title (technicians and advisors). These mirror
// the curated snapshot so a freshly restored workspace and an already-populated
// one end up identical.
const ROLE_KPIS: Record<string, Kpi[]> = {
  "A-Level / Master ASE Technician": [
    { name: "Flat-Rate Efficiency", target: "50-60 billed hrs/week" },
    { name: "Diagnostic Accuracy", target: "First-time-right" },
    { name: "Estimate 3Cs Quality", target: "100%" },
    { name: "Technician Quote", target: "$1,800 avg/car" },
  ],
  "B-Level Technician": [
    { name: "Flat-Rate Efficiency", target: "40-50 billed hrs/week" },
    { name: "Inspection Timeliness", target: "15-min waiters" },
    { name: "Self-Estimating", target: "100% own estimates" },
    { name: "Technician Quote", target: "$1,800 avg/car" },
  ],
  "C-Level Technician": [
    { name: "Inspection Throughput", target: "Meet daily volume" },
    { name: "DVI Documentation", target: "Clear photo/video" },
    { name: "Flat-Rate Efficiency", target: "20-30 billed hrs/week" },
    { name: "Technician Quote", target: "$1,800 avg/car" },
  ],
  "Sales Lead": [
    { name: "Gross Profit Dollars", target: "$60,000/mo minimum" },
    { name: "Close Ratio", target: "Hit target" },
    { name: "Declined Service Capture", target: "15-20% enrolled in CRM" },
  ],
  "Service Advisor": [
    { name: "Close Ratio", target: "50% minimum" },
    { name: "Show & Tell Window", target: "10 minutes" },
    { name: "Average Repair Order", target: "Meet benchmark" },
    { name: "Gross Profit Production", target: "$60,000/mo minimum" },
  ],
  "Outside Sales": [
    { name: "New Fleet Accounts", target: "Monthly growth" },
    { name: "Daily Outside Touches", target: "Logged in tracker" },
    { name: "Corporate Close Ratio", target: "50% minimum" },
    { name: "Gross Profit Production", target: "$60,000/mo minimum" },
  ],
};

const PLAYBOOK = {
  title: "Technician Production Standards",
  category: "Technicians",
  owner: "Service Manager",
  groupKey: "technicians",
  description:
    "Weekly billed-hour targets by tier, the minimum technician quote, and the expected pace per car.",
  steps: [
    "A-Level / Master ASE Technician: 50-60 billed hours per week.",
    "B-Level Technician: 40-50 billed hours per week.",
    "C-Level Technician: 20-30 billed hours per week.",
    "Every technician averages at least $1,800 in quote per car.",
    "Plan production at 2.5 hours per car \u2014 use it to set each tech's daily car count against their weekly billed-hour target.",
  ],
};

/**
 * Idempotently applies the curated technician production standards (per-tier
 * billed-hour KPI targets, the per-car quote KPI, and the standards playbook)
 * to the O'Bryan workspace. Unlike the one-time restore, this runs against an
 * already-populated org so the change reaches the live database on the next
 * deploy. It is scoped to the O'Bryan org by domain and is safe to run on every
 * boot: it short-circuits once the data already matches.
 */
export async function maybeApplyTechStandards(): Promise<void> {
  if (!process.env.DATABASE_URL) return;

  try {
    const [org] = await db
      .select()
      .from(organizationsTable)
      .where(eq(organizationsTable.domain, ORG_DOMAIN));
    if (!org) return;
    const orgId = org.id;

    const roles = await db
      .select()
      .from(rolesTable)
      .where(eq(rolesTable.organizationId, orgId));

    let rolesUpdated = 0;
    for (const [title, kpis] of Object.entries(ROLE_KPIS)) {
      const role = roles.find((r) => r.title === title);
      if (!role) continue;
      if (JSON.stringify(role.kpis) === JSON.stringify(kpis)) continue;
      await db
        .update(rolesTable)
        .set({ kpis })
        .where(eq(rolesTable.id, role.id));
      rolesUpdated += 1;
    }

    const [existingPlaybook] = await db
      .select()
      .from(playbooksTable)
      .where(
        and(
          eq(playbooksTable.organizationId, orgId),
          eq(playbooksTable.title, PLAYBOOK.title),
        ),
      );

    let playbookCreated = false;
    if (!existingPlaybook) {
      await db.insert(playbooksTable).values({
        organizationId: orgId,
        title: PLAYBOOK.title,
        category: PLAYBOOK.category,
        owner: PLAYBOOK.owner,
        groupKey: PLAYBOOK.groupKey,
        description: PLAYBOOK.description,
        steps: PLAYBOOK.steps,
      });
      playbookCreated = true;
    }

    if (rolesUpdated > 0 || playbookCreated) {
      logger.info(
        { orgId, rolesUpdated, playbookCreated },
        "Applied production standards",
      );
    }
  } catch (err) {
    logger.error({ err }, "maybeApplyTechStandards failed");
  }
}
