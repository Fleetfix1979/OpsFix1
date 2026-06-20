import { db, organizationsTable, type Organization } from "@workspace/db";
import { eq, sql } from "drizzle-orm";
import { getUncachableStripeClient } from "./stripeClient";
import { logger } from "./logger";

export const MONTHLY_PRICE_CENTS = 4700;
export const PLAN_NAME = "Business OS";

export interface SubscriptionInfo {
  id: string;
  status: string;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
}

/**
 * Whether an organization is currently blocked from using the main app.
 * Free-domain organizations are never gated. Trialing orgs are gated only
 * once their trial end date has passed.
 */
export function isGated(org: {
  accessStatus: string;
  trialEndsAt: Date | string | null;
}): boolean {
  switch (org.accessStatus) {
    case "free_domain":
    case "active":
    case "past_due":
      return false;
    case "trialing": {
      if (!org.trialEndsAt) return false;
      const end = new Date(org.trialEndsAt).getTime();
      if (Number.isNaN(end)) return false;
      return end <= Date.now();
    }
    default:
      // canceled, unpaid, or anything unexpected
      return true;
  }
}

/**
 * Reads the most recent subscription for a Stripe customer from the
 * locally synced `stripe.subscriptions` table. Returns null if the
 * stripe schema isn't ready yet or no subscription exists.
 */
export async function latestSubscription(
  stripeCustomerId: string,
): Promise<SubscriptionInfo | null> {
  try {
    const result = await db.execute<{
      id: string;
      status: string;
      current_period_end: string | number | Date | null;
      cancel_at_period_end: boolean | null;
    }>(sql`
      SELECT id, status, current_period_end, cancel_at_period_end
      FROM stripe.subscriptions
      WHERE customer = ${stripeCustomerId}
      ORDER BY created DESC
      LIMIT 1
    `);
    const row = result.rows[0];
    if (!row) return null;
    let currentPeriodEnd: string | null = null;
    if (row.current_period_end != null) {
      const d =
        typeof row.current_period_end === "number"
          ? new Date(row.current_period_end * 1000)
          : new Date(row.current_period_end);
      currentPeriodEnd = Number.isNaN(d.getTime()) ? null : d.toISOString();
    }
    return {
      id: row.id,
      status: row.status,
      currentPeriodEnd,
      cancelAtPeriodEnd: Boolean(row.cancel_at_period_end),
    };
  } catch (err) {
    logger.warn({ err }, "Could not read synced subscriptions");
    return null;
  }
}

export const PLAN_CURRENCY = "usd";
export const PLAN_INTERVAL = "month";

/**
 * Returns the active recurring price id for the single Business OS plan from
 * the synced `stripe.prices` table, or null if it hasn't synced yet.
 * Constrained to the exact plan (name, amount, currency, monthly interval) so
 * checkout can never bind to some other product/price that happens to exist.
 */
export async function getActivePriceId(): Promise<string | null> {
  try {
    const result = await db.execute<{ id: string }>(sql`
      SELECT pr.id
      FROM stripe.prices pr
      JOIN stripe.products p ON pr.product = p.id
      WHERE pr.active = true
        AND p.active = true
        AND pr.type = 'recurring'
        AND pr.unit_amount = ${MONTHLY_PRICE_CENTS}
        AND pr.currency = ${PLAN_CURRENCY}
        AND pr.recurring->>'interval' = ${PLAN_INTERVAL}
        AND p.name = ${PLAN_NAME}
      ORDER BY pr.created DESC
      LIMIT 1
    `);
    return result.rows[0]?.id ?? null;
  } catch (err) {
    logger.warn({ err }, "Could not read synced prices");
    return null;
  }
}

function statusToAccess(subStatus: string): "active" | "past_due" | "canceled" {
  switch (subStatus) {
    case "active":
    case "trialing":
      return "active";
    case "past_due":
      return "past_due";
    default:
      // canceled, unpaid, incomplete, incomplete_expired, paused
      return "canceled";
  }
}

/**
 * Reconciles an organization's cached accessStatus against the latest synced
 * Stripe subscription. Never touches free-domain organizations or orgs without
 * a Stripe customer (still on trial). Returns the (possibly updated) org.
 */
export async function reconcileOrgAccess(
  org: Organization,
): Promise<Organization> {
  if (org.accessStatus === "free_domain") return org;
  if (!org.stripeCustomerId) return org;

  const sub = await latestSubscription(org.stripeCustomerId);
  if (!sub) return org;

  const nextAccess = statusToAccess(sub.status);
  const nextSubId = sub.id;
  if (
    nextAccess === org.accessStatus &&
    org.stripeSubscriptionId === nextSubId
  ) {
    return org;
  }

  const [updated] = await db
    .update(organizationsTable)
    .set({ accessStatus: nextAccess, stripeSubscriptionId: nextSubId })
    .where(eq(organizationsTable.id, org.id))
    .returning();
  return updated ?? org;
}

/**
 * Reconciles the org that owns the given Stripe customer id. Used by the
 * webhook handler after syncing event data into the local stripe schema.
 */
export async function reconcileByCustomer(
  stripeCustomerId: string,
): Promise<void> {
  const [org] = await db
    .select()
    .from(organizationsTable)
    .where(eq(organizationsTable.stripeCustomerId, stripeCustomerId));
  if (org) {
    await reconcileOrgAccess(org);
  }
}
