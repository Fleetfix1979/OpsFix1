import { db, membershipsTable, usersTable } from "@workspace/db";
import { and, eq, exists, sql } from "drizzle-orm";
import type { User } from "@clerk/express";

export const SHARED_MEMBER_REQUIRED = "No current OpsFix membership matches your verified email.";

export function verifiedPrimaryEmail(user: User): string | null {
  const primary = user.emailAddresses.find(email => email.id === user.primaryEmailAddressId);
  if (user.banned || user.locked || primary?.verification?.status !== "verified") return null;
  return primary.emailAddress.trim().toLowerCase() || null;
}

// Coexistence: resolve to the existing local record on each request, never
// overwrite its legacy Clerk ID or provision a user or membership by email.
export async function findSharedMember(email: string) {
  if (!email) return null;
  const matches = await db.select().from(usersTable).where(and(
    sql`lower(btrim(${usersTable.email})) = ${email}`,
    exists(db.select({ id: membershipsTable.id }).from(membershipsTable)
      .where(eq(membershipsTable.userId, usersTable.id))),
  )).limit(2);
  return matches.length === 1 ? matches[0]! : null;
}
