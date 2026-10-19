import { clerkClient } from "@clerk/express";
import { and, asc, eq, inArray } from "drizzle-orm";
import {
  db,
  membershipsTable,
  membershipRemovalsTable,
  organizationsTable,
  usersTable,
} from "@workspace/db";
import { logger } from "../lib/logger";

export interface CompanyAccountLink {
  username: string;
  expectedClerkUserId: string;
  sourceMembershipId: number;
  sourceOrganizationId: number;
  targetDomain: string;
  approvingOwnerEmail: string;
}

type ResolveIdentity = (username: string) => Promise<string | null>;

const resolveIdentity: ResolveIdentity = async (username) => {
  const result = await clerkClient.users.getUserList({ username: [username] });
  const matches = result.data.filter((user) => user.username === username);
  return matches.length === 1 ? matches[0]!.id : null;
};

/**
 * Move only an explicitly configured, existing bootstrap membership.
 * Its original membership ID is the one-use condition: after the move,
 * subsequent boots cannot undo a demotion, removal, or other admin decision.
 * No company data, passwords, Clerk identities or other memberships change.
 */
export async function linkCompanyAccount(
  config: CompanyAccountLink,
  resolve: ResolveIdentity = resolveIdentity,
): Promise<"applied" | "already-applied" | "source-missing"> {
  const [source] = await db.select().from(membershipsTable)
    .where(eq(membershipsTable.id, config.sourceMembershipId));
  if (!source) return "source-missing";
  // Avoid contacting Clerk again after the original membership has been spent.
  if (source.organizationId !== config.sourceOrganizationId) return "already-applied";

  const identityId = await resolve(config.username);
  if (identityId !== config.expectedClerkUserId) {
    throw new Error("Company account link refused: Clerk identity does not match");
  }

  return db.transaction(async (tx) => {
    const targets = await tx.select().from(organizationsTable)
      .where(eq(organizationsTable.domain, config.targetDomain));
    if (targets.length !== 1) {
      throw new Error("Company account link refused: target company is ambiguous or missing");
    }
    const target = targets[0]!;
    if (target.id === config.sourceOrganizationId) {
      throw new Error("Company account link refused: source and target must differ");
    }
    // Same organization-before-membership order as normal membership removal.
    const organizations = await tx.select().from(organizationsTable)
      .where(inArray(organizationsTable.id, [config.sourceOrganizationId, target.id]))
      .orderBy(asc(organizationsTable.id)).for("update");
    const bootstrap = organizations.find((org) => org.id === config.sourceOrganizationId);
    if (!bootstrap || bootstrap.domain !== null) {
      throw new Error("Company account link refused: source is not a bootstrap company");
    }
    const owners = await tx.select({ id: membershipsTable.id }).from(membershipsTable)
      .innerJoin(usersTable, eq(usersTable.id, membershipsTable.userId))
      .where(and(
        eq(membershipsTable.organizationId, target.id),
        eq(membershipsTable.role, "owner"),
        eq(usersTable.email, config.approvingOwnerEmail),
      )).for("update");
    if (owners.length !== 1) {
      throw new Error("Company account link refused: approving company owner not found");
    }
    const [user] = await tx.select().from(usersTable)
      .where(eq(usersTable.clerkUserId, identityId)).for("update");
    if (!user || user.email !== "" || user.name !== config.username) {
      throw new Error("Company account link refused: username-only local identity does not match");
    }
    const memberships = await tx.select().from(membershipsTable)
      .where(eq(membershipsTable.userId, user.id)).for("update");
    const membership = memberships.find((row) => row.id === config.sourceMembershipId);
    if (!membership) return "source-missing";
    if (membership.organizationId !== config.sourceOrganizationId) return "already-applied";
    if (memberships.length !== 1 || membership.role !== "owner") {
      throw new Error("Company account link refused: unexpected existing company access");
    }
    const removals = await tx.select({ id: membershipRemovalsTable.id })
      .from(membershipRemovalsTable)
      .where(and(
        eq(membershipRemovalsTable.organizationId, target.id),
        eq(membershipRemovalsTable.userId, user.id),
      ));
    if (removals.length) {
      throw new Error("Company account link refused: company access was previously revoked");
    }
    await tx.update(membershipsTable).set({
      organizationId: target.id,
      role: "owner",
      groupKey: null,
      onboardingSourceEventKey: null,
    }).where(and(
      eq(membershipsTable.id, config.sourceMembershipId),
      eq(membershipsTable.userId, user.id),
      eq(membershipsTable.organizationId, config.sourceOrganizationId),
    ));
    return "applied";
  });
}

export function parseCompanyAccountLink(raw: string): CompanyAccountLink {
  const value: unknown = JSON.parse(raw);
  if (!value || typeof value !== "object") throw new Error("Invalid company account link configuration");
  const config = value as Record<string, unknown>;
  for (const key of ["username", "expectedClerkUserId", "targetDomain", "approvingOwnerEmail"]) {
    if (typeof config[key] !== "string" || !config[key]) {
      throw new Error(`Invalid company account link field: ${key}`);
    }
  }
  for (const key of ["sourceMembershipId", "sourceOrganizationId"]) {
    if (!Number.isSafeInteger(config[key]) || Number(config[key]) <= 0) {
      throw new Error(`Invalid company account link field: ${key}`);
    }
  }
  return config as unknown as CompanyAccountLink;
}

export async function maybeLinkCompanyAccount(): Promise<void> {
  const raw = process.env.COMPANY_ACCOUNT_LINK;
  if (process.env.NODE_ENV !== "production" || !raw) return;
  try {
    const result = await linkCompanyAccount(parseCompanyAccountLink(raw));
    logger.info({ result }, "One-time company account link checked");
  } catch (err) {
    // Refuse the grant without taking the existing application offline.
    logger.error({ err }, "One-time company account link failed; no access granted");
  }
}
