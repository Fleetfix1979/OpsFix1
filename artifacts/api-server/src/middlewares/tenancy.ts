import type { Request, Response, NextFunction } from "express";
import { getAuth, clerkClient } from "@clerk/express";
import {
  db,
  usersTable,
  organizationsTable,
  membershipsTable,
  invitationsTable,
  membershipRemovalsTable,
  onboardingAssignmentsTable,
  type Organization,
} from "@workspace/db";
import { eq, and, or, asc, gt } from "drizzle-orm";
import { reconcileOrgAccess } from "../lib/billing";
import {
  decideAutomaticAssignment,
  normalizeMemberEmail,
  shouldBlockSelfServeProvision,
} from "../lib/membershipAccess";
import {
  attachEmailOnboardingUser,
  createEmailOnboardingEnrollment,
  markFirstSignIn,
} from "../lib/emailOnboarding";
import { findSharedMember, SHARED_MEMBER_REQUIRED, verifiedPrimaryEmail } from "../lib/sharedClerkIdentity";
import { cascadePendingClerkId } from "../lib/botEmployees";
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

function requestedOrganizationId(req: Request): number | null {
  const raw = req.get("x-organization-id");
  if (!raw) return null;
  if (!/^[1-9]\d*$/.test(raw)) return Number.NaN;
  return Number(raw);
}

function emailDomain(email: string): string | null {
  const at = email.lastIndexOf("@");
  if (at < 0) return null;
  const domain = email
    .slice(at + 1)
    .trim()
    .toLowerCase();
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

  // Direction #5: adopt a cascade-created placeholder user (same
  // verified primary email) so the membership the Hub restore created
  // belongs to this Clerk identity instead of a duplicate row.
  if (primaryEmail) {
    const [adopted] = await db
      .update(usersTable)
      .set({ clerkUserId, name })
      .where(eq(usersTable.clerkUserId, cascadePendingClerkId(primaryEmail)))
      .returning();
    if (adopted) return adopted;
  }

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
 *   1. A pending invitation addressed to the user's email.
 *   2. An organization whose `domain` matches the user's email domain,
 *      unless a removal tombstone exists for that organization.
 *   3. A brand-new self-serve organization with a trial.
 */
async function resolveOrganization(
  userId: number,
  email: string,
): Promise<
  | {
      organization: Organization;
      role: string;
      groupKey: string | null;
      invitationId: number | null;
      onboardingSource:
        | { source: "invite"; sourceEventKey: string }
        | { source: "signup"; sourceEventKey: string };
    }
  | { blocked: true }
> {
  const normalizedEmail = normalizeMemberEmail(email);

  // Invitations are checked before domain enrollment so an explicit owner
  // re-invite can restore the requested role instead of silently taking the
  // domain's default member role. A tombstone is never consumed by this path.
  const invites = await db
    .select()
    .from(invitationsTable)
    .where(
      and(
        eq(invitationsTable.email, normalizedEmail),
        eq(invitationsTable.status, "pending"),
        gt(invitationsTable.expiresAt, new Date()),
      ),
    );
  for (const invite of invites) {
    const [inviteOrg] = await db
      .select()
      .from(organizationsTable)
      .where(eq(organizationsTable.id, invite.organizationId));
    if (!inviteOrg) continue;

    const [removal] = await db
      .select({ id: membershipRemovalsTable.id })
      .from(membershipRemovalsTable)
      .where(
        and(
          eq(membershipRemovalsTable.organizationId, invite.organizationId),
          or(
            eq(membershipRemovalsTable.userId, userId),
            eq(membershipRemovalsTable.email, normalizedEmail),
          ),
        ),
      );
    if (removal) continue;

    return {
      organization: inviteOrg,
      role: invite.role,
      groupKey: invite.groupKey,
      invitationId: invite.id,
      onboardingSource: {
        source: "invite",
        sourceEventKey: `invite:${invite.id}`,
      },
    };
  }

  const domain = emailDomain(normalizedEmail);

  // 1. Domain-based organization (e.g. obryanautorepair.com -> O'Bryan).
  if (domain) {
    const [domainOrg] = await db
      .select()
      .from(organizationsTable)
      .where(eq(organizationsTable.domain, domain));
    if (domainOrg) {
      const [removal] = await db
        .select({ id: membershipRemovalsTable.id })
        .from(membershipRemovalsTable)
        .where(
          and(
            eq(membershipRemovalsTable.organizationId, domainOrg.id),
            or(
              eq(membershipRemovalsTable.userId, userId),
              eq(membershipRemovalsTable.email, normalizedEmail),
            ),
          ),
        );
      if (removal) return { blocked: true };
      return {
        organization: domainOrg,
        role: "member",
        groupKey: null,
        invitationId: null,
        onboardingSource: {
          source: "signup",
          sourceEventKey: `signup:${domainOrg.id}:${userId}`,
        },
      };
    }
  }

  // A null-domain organization has no domain branch to stop a removed user
  // from falling through to the self-serve bootstrap below. If any removal
  // tombstone exists and there is no legitimate invite/membership, deny the
  // request instead of creating a new organization and onboarding session.
  const [anyRemoval] = await db
    .select({ id: membershipRemovalsTable.id })
    .from(membershipRemovalsTable)
    .where(
      or(
        eq(membershipRemovalsTable.userId, userId),
        eq(membershipRemovalsTable.email, normalizedEmail),
      ),
    );
  if (shouldBlockSelfServeProvision(Boolean(anyRemoval))) {
    return { blocked: true };
  }

  // 2. New self-serve organization with a trial.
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
  return {
    organization: organization!,
    role: "owner",
    groupKey: null,
    invitationId: null,
    onboardingSource: {
      source: "signup",
      sourceEventKey: `signup:${organization!.id}:${userId}`,
    },
  };
}

/**
 * Authenticates the request (Hub pane session first, Clerk otherwise),
 * JIT-provisions the local user, and resolves the active organization.
 * Populates `req.orgContext`.
 */
export async function requireAuthAndOrg(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    // A Hub pane session is authoritative whenever it is present: it was
    // minted from a Hub-verified identity at redeem time, and it is the
    // only credential that survives in the cross-site pane. A Clerk
    // identity riding along in the pane's partition — including a
    // different, stale one — must not override or kill it. Either way,
    // identity acquisition ends with the local `user`; everything below
    // (membership, organization, onboarding) is shared by both lanes.
    let user;
    const pane = req.paneSession;
    if (pane) {
      user = req.sharedClerk
        ? await findSharedMember(pane.email)
        : await ensureUser(pane.clerkUserId);
      if (!user) {
        res.status(403).set("Cache-Control", "no-store").json({ error: SHARED_MEMBER_REQUIRED });
        return;
      }
    } else {
      const auth = getAuth(req);
      const clerkUserId = auth?.userId;
      if (!clerkUserId) {
        res.status(401).json({ error: "Unauthorized" });
        return;
      }
      if (req.sharedClerk) {
        let email: string | null;
        try {
          email = verifiedPrimaryEmail(await req.sharedClerk.client.users.getUser(clerkUserId));
        } catch {
          res.status(503).json({ error: "Shared sign-in is temporarily unavailable." });
          return;
        }
        user = email ? await findSharedMember(email) : null;
        if (!user) {
          res.status(403).set("Cache-Control", "no-store").json({ error: SHARED_MEMBER_REQUIRED });
          return;
        }
      } else {
        user = await ensureUser(clerkUserId);
      }
    }

    const requestedOrgId = requestedOrganizationId(req);
    if (Number.isNaN(requestedOrgId)) {
      res.status(400).json({ error: "Invalid organization selection" });
      return;
    }

    let [membership] = await db
      .select()
      .from(membershipsTable)
      .where(
        requestedOrgId === null
          ? eq(membershipsTable.userId, user.id)
          : and(
              eq(membershipsTable.userId, user.id),
              eq(membershipsTable.organizationId, requestedOrgId),
            ),
      )
      .orderBy(asc(membershipsTable.organizationId))
      .limit(1);

    if (requestedOrgId !== null && !membership) {
      res.status(403).json({ error: "You are not a member of that organization" });
      return;
    }

    let organization: Organization | undefined;
    let onboardingSource:
      | { source: "invite"; sourceEventKey: string }
      | { source: "signup"; sourceEventKey: string }
      | null = null;
    if (membership) {
      [organization] = await db
        .select()
        .from(organizationsTable)
        .where(eq(organizationsTable.id, membership.organizationId));
    } else if (req.sharedClerk) {
      res.status(403).set("Cache-Control", "no-store").json({ error: SHARED_MEMBER_REQUIRED });
      return;
    } else {
      const resolved = await resolveOrganization(user.id, user.email);
      if ("blocked" in resolved) {
        res
          .status(403)
          .json({ error: "Access to this organization was removed" });
        return;
      }
      organization = resolved.organization;
      onboardingSource = resolved.onboardingSource;
      await db.transaction(async (tx) => {
        if (resolved.invitationId !== null) {
          const [acceptedInvitation] = await tx
            .update(invitationsTable)
            .set({ status: "accepted" })
            .where(
              and(
                eq(invitationsTable.id, resolved.invitationId),
                eq(invitationsTable.status, "pending"),
                gt(invitationsTable.expiresAt, new Date()),
              ),
            )
            .returning({ id: invitationsTable.id });
          if (!acceptedInvitation) {
            throw new Error("Invitation expired before it could be accepted");
          }
        }
        await tx
          .insert(membershipsTable)
          .values({
            userId: user.id,
            organizationId: resolved.organization.id,
            role: resolved.role,
            groupKey: resolved.groupKey,
            onboardingSourceEventKey: resolved.onboardingSource.sourceEventKey,
          })
          .onConflictDoNothing({
            target: [membershipsTable.userId, membershipsTable.organizationId],
          });
      });
      [membership] = await db
        .select()
        .from(membershipsTable)
        .where(eq(membershipsTable.userId, user.id))
        .orderBy(asc(membershipsTable.organizationId))
        .limit(1);
      // Re-load org in case a concurrent request resolved a different one.
      [organization] = await db
        .select()
        .from(organizationsTable)
        .where(eq(organizationsTable.id, membership!.organizationId));
      if (onboardingSource) {
        await createEmailOnboardingEnrollment({
          organization: organization!,
          email: user.email,
          userId: user.id,
          source: onboardingSource.source,
          sourceEventKey: onboardingSource.sourceEventKey,
        });
        if (onboardingSource.source === "invite") {
          await attachEmailOnboardingUser(
            organization!.id,
            onboardingSource.sourceEventKey,
            user.id,
          );
        }
        await db
          .update(membershipsTable)
          .set({ onboardingSourceEventKey: null })
          .where(
            and(
              eq(membershipsTable.id, membership!.id),
              eq(
                membershipsTable.onboardingSourceEventKey,
                onboardingSource.sourceEventKey,
              ),
            ),
          );
      }
    }

    // Membership creation and this marker are committed together. If the
    // request died before the email outbox transaction completed, a later
    // authenticated request retries only this explicit new-event marker.
    if (
      !onboardingSource &&
      membership?.onboardingSourceEventKey &&
      organization
    ) {
      const sourceEventKey = membership.onboardingSourceEventKey;
      const source = sourceEventKey.startsWith("invite:")
        ? ("invite" as const)
        : ("signup" as const);
      await createEmailOnboardingEnrollment({
        organization,
        email: user.email,
        userId: user.id,
        source,
        sourceEventKey,
      });
      if (source === "invite") {
        await attachEmailOnboardingUser(
          organization.id,
          sourceEventKey,
          user.id,
        );
      }
      await db
        .update(membershipsTable)
        .set({ onboardingSourceEventKey: null })
        .where(
          and(
            eq(membershipsTable.id, membership.id),
            eq(membershipsTable.onboardingSourceEventKey, sourceEventKey),
          ),
        );
    }

    if (!membership || !organization) {
      res.status(500).json({ error: "Failed to resolve organization" });
      return;
    }

    // Consume the narrowly-scoped, one-time Justin onboarding grant only
    // after Clerk authentication and exact organization membership have both
    // been established. This also handles a first login after the updater
    // queued the grant before the user existed locally.
    const resolvedGroupKey = await db.transaction(async (tx) => {
      // Keep the lock order shared with removal and the startup updater:
      // organization -> membership -> onboarding assignment.
      await tx
        .select({ id: organizationsTable.id })
        .from(organizationsTable)
        .where(eq(organizationsTable.id, organization!.id))
        .for("update");

      const [currentMembership] = await tx
        .select({
          id: membershipsTable.id,
          role: membershipsTable.role,
          groupKey: membershipsTable.groupKey,
        })
        .from(membershipsTable)
        .where(
          and(
            eq(membershipsTable.organizationId, organization!.id),
            eq(membershipsTable.userId, user.id),
          ),
        )
        .for("update");
      if (!currentMembership) return null;

      const [assignment] = await tx
        .select()
        .from(onboardingAssignmentsTable)
        .where(
          and(
            eq(onboardingAssignmentsTable.organizationId, organization!.id),
            eq(
              onboardingAssignmentsTable.email,
              normalizeMemberEmail(user.email),
            ),
          ),
        )
        .for("update");
      if (!assignment) return currentMembership.groupKey ?? null;

      const decision = decideAutomaticAssignment({
        assignmentStatus: assignment.status as
          | "pending"
          | "consumed"
          | "revoked",
        hasRemovalTombstone: false,
        membershipRole: currentMembership.role,
        membershipGroupKey: currentMembership.groupKey ?? null,
      });
      if (decision === "apply") {
        await tx
          .update(membershipsTable)
          .set({ groupKey: assignment.groupKey })
          .where(
            and(
              eq(membershipsTable.id, currentMembership.id),
              eq(membershipsTable.organizationId, organization!.id),
              eq(membershipsTable.userId, user.id),
              eq(membershipsTable.role, "member"),
            ),
          );
        await tx
          .update(onboardingAssignmentsTable)
          .set({ status: "consumed", consumedAt: new Date() })
          .where(eq(onboardingAssignmentsTable.id, assignment.id));
        return assignment.groupKey ?? currentMembership.groupKey ?? null;
      } else if (decision === "consume") {
        await tx
          .update(onboardingAssignmentsTable)
          .set({ status: "consumed", consumedAt: new Date() })
          .where(eq(onboardingAssignmentsTable.id, assignment.id));
      }
      return currentMembership.groupKey ?? null;
    });
    membership = { ...membership, groupKey: resolvedGroupKey };
    // Idempotent: only the first authenticated session cancels Day2.
    await markFirstSignIn(organization.id, user.id, user.email);

    // Keep the cached access status in sync with the latest Stripe subscription.
    organization = await reconcileOrgAccess(organization);

    req.orgContext = {
      userId: user.id,
      clerkUserId: user.clerkUserId,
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
