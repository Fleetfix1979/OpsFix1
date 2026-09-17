export type RemovalTarget = {
  organizationId: number;
  userId: number;
  email: string;
};

export type RemovalDecision =
  | { allowed: true }
  | { allowed: false; reason: "self" | "last_owner" };

export function normalizeMemberEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Removal is scoped to both the organization and the identity.  The email
 * check also protects against a removed person creating a second Clerk
 * identity with the same address.
 */
export function matchesMembershipRemoval(
  removal: RemovalTarget,
  target: RemovalTarget,
): boolean {
  return (
    removal.organizationId === target.organizationId &&
    (removal.userId === target.userId ||
      normalizeMemberEmail(removal.email) === normalizeMemberEmail(target.email))
  );
}

export function canRemoveMember(input: {
  requesterUserId: number;
  targetUserId: number;
  targetRole: string;
  ownerCount: number;
}): RemovalDecision {
  if (input.requesterUserId === input.targetUserId) {
    return { allowed: false, reason: "self" };
  }
  if (input.targetRole === "owner" && input.ownerCount <= 1) {
    return { allowed: false, reason: "last_owner" };
  }
  return { allowed: true };
}

/**
 * A removed user must not be silently provisioned into a fresh self-serve
 * organization. They can only regain access through a legitimate membership
 * or an explicit owner invitation.
 */
export function shouldBlockSelfServeProvision(
  hasRemovalTombstone: boolean,
): boolean {
  return hasRemovalTombstone;
}

export type AutomaticAssignmentDecision =
  | "apply"
  | "wait_for_membership"
  | "consume"
  | "revoke"
  | "ignore";

export function matchesAutomaticAssignmentTarget(input: {
  assignmentOrganizationId: number;
  targetOrganizationId: number;
  assignmentEmail: string;
  targetEmail: string;
}): boolean {
  return (
    input.assignmentOrganizationId === input.targetOrganizationId &&
    normalizeMemberEmail(input.assignmentEmail) ===
      normalizeMemberEmail(input.targetEmail)
  );
}

/**
 * Decide the only safe transition for the one-time onboarding grant.  The
 * caller still performs the database writes inside its organization-scoped
 * transaction; keeping this guard pure makes the security invariants easy to
 * regression-test.
 */
export function decideAutomaticAssignment(input: {
  assignmentStatus: "pending" | "consumed" | "revoked";
  hasRemovalTombstone: boolean;
  membershipRole: string | null;
  membershipGroupKey: string | null;
}): AutomaticAssignmentDecision {
  if (input.assignmentStatus !== "pending") return "ignore";
  if (input.hasRemovalTombstone) return "revoke";
  if (input.membershipRole === null) return "wait_for_membership";
  // An owner must never be changed by a member onboarding grant.  A
  // pre-existing group assignment is also an owner edit and must win.
  if (input.membershipRole === "owner" || input.membershipGroupKey !== null) {
    return "consume";
  }
  return "apply";
}