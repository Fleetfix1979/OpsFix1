import { Router, type IRouter } from "express";
import { db, organizationsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { getOrg } from "../middlewares/tenancy";
import { getUncachableStripeClient } from "../lib/stripeClient";
import {
  isGated,
  latestSubscription,
  getActivePriceId,
  reconcileOrgAccess,
  MONTHLY_PRICE_CENTS,
  PLAN_NAME,
} from "../lib/billing";

const router: IRouter = Router();

/** Origins this app trusts for post-checkout/portal redirects. */
function allowedOrigins(): string[] {
  return (process.env.REPLIT_DOMAINS ?? "")
    .split(",")
    .map((d) => d.trim())
    .filter(Boolean)
    .map((d) => `https://${d}`);
}

function defaultReturnUrl(): string {
  return allowedOrigins()[0] ?? "";
}

/**
 * Returns a client-supplied return URL only when it points at a trusted origin,
 * otherwise falls back to the server-derived default. Prevents open-redirects
 * through Stripe success/cancel/portal return URLs.
 */
function safeReturnUrl(candidate: unknown): string {
  const fallback = defaultReturnUrl();
  if (typeof candidate !== "string" || !candidate) return fallback;
  try {
    const url = new URL(candidate);
    return allowedOrigins().includes(url.origin) ? candidate : fallback;
  } catch {
    return fallback;
  }
}

/**
 * Ensures the organization has a Stripe customer, creating one if needed and
 * persisting its id. Free-domain orgs never get a customer.
 */
async function ensureCustomer(
  organizationId: number,
  existingCustomerId: string | null,
  email: string,
  orgName: string,
): Promise<string> {
  if (existingCustomerId) return existingCustomerId;
  const stripe = await getUncachableStripeClient();
  const customer = await stripe.customers.create({
    email,
    name: orgName,
    metadata: { organizationId: String(organizationId) },
  });
  await db
    .update(organizationsTable)
    .set({ stripeCustomerId: customer.id })
    .where(eq(organizationsTable.id, organizationId));
  return customer.id;
}

// Current billing status for the organization.
router.get("/billing/status", async (req, res) => {
  const ctx = getOrg(req);
  const org = await reconcileOrgAccess(ctx.organization);

  const subscription = org.stripeCustomerId
    ? await latestSubscription(org.stripeCustomerId)
    : null;

  res.json({
    accessStatus: org.accessStatus,
    trialEndsAt: org.trialEndsAt ? org.trialEndsAt.toISOString() : null,
    gated: isGated(org),
    role: ctx.role,
    plan: {
      name: PLAN_NAME,
      amount: MONTHLY_PRICE_CENTS,
      currency: "usd",
      interval: "month",
    },
    subscription,
  });
});

// Start a Stripe Checkout session to subscribe.
router.post("/billing/checkout", async (req, res) => {
  const ctx = getOrg(req);

  if (ctx.organization.accessStatus === "free_domain") {
    res.status(400).json({ error: "This organization is not billable." });
    return;
  }
  if (ctx.role !== "owner") {
    res
      .status(403)
      .json({ error: "Only an owner can manage the subscription." });
    return;
  }

  const returnUrl = safeReturnUrl(req.body?.returnUrl);

  // Don't let an org open a second checkout while it already has a live
  // subscription -- route them to the portal to manage the existing one.
  if (ctx.organization.stripeCustomerId) {
    const existing = await latestSubscription(
      ctx.organization.stripeCustomerId,
    );
    if (
      existing &&
      ["active", "trialing", "past_due"].includes(existing.status)
    ) {
      const stripe = await getUncachableStripeClient();
      const portal = await stripe.billingPortal.sessions.create({
        customer: ctx.organization.stripeCustomerId,
        return_url: returnUrl,
      });
      res.json({ url: portal.url });
      return;
    }
  }

  const priceId = await getActivePriceId();
  if (!priceId) {
    res.status(503).json({
      error:
        "No subscription plan is configured yet. Please try again shortly.",
    });
    return;
  }

  const customerId = await ensureCustomer(
    ctx.organization.id,
    ctx.organization.stripeCustomerId,
    ctx.email,
    ctx.organization.name,
  );

  const stripe = await getUncachableStripeClient();
  const sep = returnUrl.includes("?") ? "&" : "?";
  const session = await stripe.checkout.sessions.create({
    customer: customerId,
    mode: "subscription",
    line_items: [{ price: priceId, quantity: 1 }],
    success_url: `${returnUrl}${sep}checkout=success`,
    cancel_url: `${returnUrl}${sep}checkout=cancel`,
    allow_promotion_codes: true,
  });

  res.json({ url: session.url });
});

// Open the Stripe Customer Portal to manage/cancel the subscription.
router.post("/billing/portal", async (req, res) => {
  const ctx = getOrg(req);

  if (ctx.role !== "owner") {
    res
      .status(403)
      .json({ error: "Only an owner can manage the subscription." });
    return;
  }
  if (!ctx.organization.stripeCustomerId) {
    res.status(400).json({ error: "No subscription to manage yet." });
    return;
  }

  const returnUrl = safeReturnUrl(req.body?.returnUrl);

  const stripe = await getUncachableStripeClient();
  const session = await stripe.billingPortal.sessions.create({
    customer: ctx.organization.stripeCustomerId,
    return_url: returnUrl,
  });

  res.json({ url: session.url });
});

export default router;
