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