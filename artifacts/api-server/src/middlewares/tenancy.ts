import type { Request, Response, NextFunction } from "express";
import { getAuth, clerkClient } from "@clerk/express";
import {
  db,
  usersTable,
  organizationsTable,
  membershipsTable,
  invitationsTable,
  type Organization,
} from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { reconcileOrgAccess } from "../lib/billing";

const TRIAL_DAYS = 10;

export interface OrgContext {
  userId: number;
  clerkUserId: string;
  email: string;
  name: string;
  organizationId: number;
  role: string;
  // "leadership" | "management" | "sales" | "technicians" | null
  groupKey: string | null;
  organization: Organization;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      orgContext?: OrgContext;
    }
  }
}

/**
 * Returns the resolved tenant context for the request. Throws if the
 * tenancy middleware has not run — callers behind `requireAuthAndOrg`
 * can rely on it being present.
 */
export function getOrg(req: Request): OrgContext {
  if (!req.orgContext) {
    throw new Error("Tenant context missing; requireAuthAndOrg must run first");
  }
  return req.orgContext;
}

function emailDomain(email: string): string | null {
  const at = email.lastIndexOf("@");
  if (at < 0) return null;
  const domain = email.slice(at + 1).trim().toLowerCase();
  return domain || null;
}

function deriveOrgName(email: string): string {
  const local = email.split("@")[0] || "My";
  const cleaned = local.replace(/[._-]+/g, " ").trim();
  const titled = cleaned
    ? cleaned.charAt(0).toUpperCase() + cleaned.slice(1)
    : "My";
  return `${titled}'s Organization`;
}

/**
 * Ensures a local user row exists for the authenticated Clerk user.
 * Fetches email/name from Clerk on first sight.
 */
async function ensureUser(clerkUserId: string) {
  const [existing] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.clerkUserId, clerkUserId));
  if (existing) return existing;

  const clerkUser = await clerkClient.users.getUser(clerkUserId);
  const primaryEmail =
    clerkUser.emailAddresses.find(
      (e) => e.id === clerkUser.primaryEmailAddressId,
    )?.emailAddress ??
    clerkUser.emailAddresses[0]?.emailAddress ??
    "";
  const name =
    [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(" ") ||
    clerkUser.username ||
    primaryEmail;

  await db
    .insert(usersTable)
    .values({ clerkUserId, email: primaryEmail, name })
    .onConflictDoNothing({ target: usersTable.clerkUserId });

  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.clerkUserId, clerkUserId));
  return user!;
}

/**
 * Resolves (and creates if necessary) the organization for a user that has
 * no membership yet. Order of precedence:
 *   1. An organization whose `domain` matches the user's email domain.
 *   2. A pending invitation addressed to the user's email.
 *   3. A brand-new self-serve organization with a trial.
 */
async function resolveOrganization(
  userId: number,
  email: string,
): Promise<{ organization: Organization; role: string }> {
  const domain = emailDomain(email);

  // 1. Domain-based organization (e.g. obryanautorepair.com -> O'Bryan).
  if (domain) {
    const [domainOrg] = await db
      .select()
      .from(organizationsTable)
      .where(eq(organizationsTable.domain, domain));
    if (domainOrg) {
      return { organization: domainOrg, role: "member" };
    }
  }

  // 2. Pending invitation.
  const [invite] = await db
    .select()
    .from(invitationsTable)
    .where(
      and(
        eq(invitationsTable.email, email.toLowerCase()),
        eq(invitationsTable.status, "pending"),
      ),
    );
  if (invite) {
    const [inviteOrg] = await db
      .select()
      .from(organizationsTable)
      .where(eq(organizationsTable.id, invite.organizationId));
    if (inviteOrg) {
      await db
        .update(invitationsTable)
        .set({ status: "accepted" })
        .where(eq(invitationsTable.id, invite.id));
      return { organization: inviteOrg, role: invite.role };
    }
  }

  // 3. New self-serve organization with a trial.
  const trialEndsAt = new Date(Date.now() + TRIAL_DAYS * 24 * 60 * 60 * 1000);
  const [organization] = await db
    .insert(organizationsTable)
    .values({
      name: deriveOrgName(email),
      domain: null,
      accessStatus: "trialing",
      trialEndsAt,
    })
    .returning();
  return { organization: organization!, role: "owner" };
}

/**
 * Authenticates the request via Clerk, JIT-provisions the local user, and
 * resolves the active organization. Populates `req.orgContext`.
 */
export async function requireAuthAndOrg(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const auth = getAuth(req);
    const clerkUserId = auth?.userId;
    if (!clerkUserId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const user = await ensureUser(clerkUserId);

    let [membership] = await db
      .select()
      .from(membershipsTable)
      .where(eq(membershipsTable.userId, user.id));

    let organization: Organization | undefined;
    if (membership) {
      [organization] = await db
        .select()
        .from(organizationsTable)
        .where(eq(organizationsTable.id, membership.organizationId));
    } else {
      const resolved = await resolveOrganization(user.id, user.email);
      organization = resolved.organization;
      await db
        .insert(membershipsTable)
        .values({
          userId: user.id,
          organizationId: organization.id,
          role: resolved.role,
        })
        .onConflictDoNothing({
          target: [membershipsTable.userId, membershipsTable.organizationId],
        });
      [membership] = await db
        .select()
        .from(membershipsTable)
        .where(eq(membershipsTable.userId, user.id));
      // Re-load org in case a concurrent request resolved a different one.
      [organization] = await db
        .select()
        .from(organizationsTable)
        .where(eq(organizationsTable.id, membership!.organizationId));
    }

    if (!membership || !organization) {
      res.status(500).json({ error: "Failed to resolve organization" });
      return;
    }

    // Keep the cached access status in sync with the latest Stripe subscription.
    organization = await reconcileOrgAccess(organization);

    req.orgContext = {
      userId: user.id,
      clerkUserId,
      email: user.email,
      name: user.name,
      organizationId: organization.id,
      role: membership.role,
      groupKey: membership.groupKey ?? null,
      organization,
    };
    next();
  } catch (err) {
    req.log?.error({ err }, "Tenancy middleware failed");
    res.status(500).json({ error: "Authentication failed" });
  }
}
