import { and, eq, isNull, or, sql } from "drizzle-orm";
import {
  db,
  organizationsTable,
  usersTable,
  membershipsTable,
  membershipRemovalsTable,
  onboardingAssignmentsTable,
} from "@workspace/db";
import { logger } from "../lib/logger";
import {
  decideAutomaticAssignment,
  matchesAutomaticAssignmentTarget,
  normalizeMemberEmail,
} from "../lib/membershipAccess";

const ORG_DOMAIN = "obryanautorepair.com";
const TARGET_EMAIL = "justing@obryanautorepair.com";
const TARGET_GROUP = "technicians";

/**
 * Queue and, when Justin has already authenticated, consume exactly one
 * member/technicians assignment.  This updater is intentionally scoped to
 * one normalized email and one organization domain.  It never creates a
 * Clerk identity, sends mail, creates a membership, or changes an owner.
 */
export async function maybeApplyJustinOnboarding(): Promise<void> {
  if (!process.env.DATABASE_URL) return;

  try {
    const [organization] = await db
      .select()
      .from(organizationsTable)
      .where(eq(organizationsTable.domain, ORG_DOMAIN));
    if (!organization) return;

    await db.transaction(async (tx) => {
      // Keep the lock order shared with removal and authenticated consumption:
      // organization -> membership -> onboarding assignment.
      await tx
        .select({ id: organizationsTable.id })
        .from(organizationsTable)
        .where(eq(organizationsTable.id, organization.id))
        .for("update");

      const email = normalizeMemberEmail(TARGET_EMAIL);
      const [targetUser] = await tx
        .select({ id: usersTable.id, email: usersTable.email })
        .from(usersTable)
        .where(sql`lower(${usersTable.email}) = ${email}`);

      const removal = targetUser
        ? await tx
            .select({ id: membershipRemovalsTable.id })
            .from(membershipRemovalsTable)
            .where(
              and(
                eq(membershipRemovalsTable.organizationId, organization.id),
                or(
                  eq(membershipRemovalsTable.userId, targetUser.id),
                  eq(membershipRemovalsTable.email, email),
                ),
              ),
            )
        : await tx
            .select({ id: membershipRemovalsTable.id })
            .from(membershipRemovalsTable)
            .where(
              and(
                eq(membershipRemovalsTable.organizationId, organization.id),
                eq(membershipRemovalsTable.email, email),
              ),
            );

      const [membership] = targetUser
        ? await tx
            .select({
              id: membershipsTable.id,
              role: membershipsTable.role,
              groupKey: membershipsTable.groupKey,
            })
            .from(membershipsTable)
            .where(
              and(
                eq(membershipsTable.organizationId, organization.id),
                eq(membershipsTable.userId, targetUser.id),
              ),
            )
            .for("update")
        : [];

      await tx
        .insert(onboardingAssignmentsTable)
        .values({
          organizationId: organization.id,
          email,
          role: "member",
          groupKey: TARGET_GROUP,
          status: removal[0] ? "revoked" : "pending",
        })
        .onConflictDoNothing({
          target: [
            onboardingAssignmentsTable.organizationId,
            onboardingAssignmentsTable.email,
          ],
        });

      const [assignment] = await tx
        .select()
        .from(onboardingAssignmentsTable)
        .where(
          and(
            eq(onboardingAssignmentsTable.organizationId, organization.id),
            eq(onboardingAssignmentsTable.email, email),
          ),
        )
        .for("update");
      if (!assignment) return;
      if (
        !matchesAutomaticAssignmentTarget({
          assignmentOrganizationId: assignment.organizationId,
          targetOrganizationId: organization.id,
          assignmentEmail: assignment.email,
          targetEmail: TARGET_EMAIL,
        })
      ) {
        return;
      }

      const decision = decideAutomaticAssignment({
        assignmentStatus: assignment.status as
          | "pending"
          | "consumed"
          | "revoked",
        hasRemovalTombstone: removal.length > 0,
        membershipRole: membership?.role ?? null,
        membershipGroupKey: membership?.groupKey ?? null,
      });

      if (decision === "revoke") {
        await tx
          .update(onboardingAssignmentsTable)
          .set({ status: "revoked" })
          .where(eq(onboardingAssignmentsTable.id, assignment.id));
      } else if (decision === "apply" && membership) {
        await tx
          .update(membershipsTable)
          .set({ groupKey: TARGET_GROUP })
          .where(
            and(
              eq(membershipsTable.id, membership.id),
              eq(membershipsTable.organizationId, organization.id),
              eq(membershipsTable.userId, targetUser!.id),
              eq(membershipsTable.role, "member"),
              isNull(membershipsTable.groupKey),
            ),
          );
        await tx
          .update(onboardingAssignmentsTable)
          .set({ status: "consumed", consumedAt: new Date() })
          .where(eq(onboardingAssignmentsTable.id, assignment.id));
      } else if (decision === "consume") {
        await tx
          .update(onboardingAssignmentsTable)
          .set({ status: "consumed", consumedAt: new Date() })
          .where(eq(onboardingAssignmentsTable.id, assignment.id));
      }
      // "wait_for_membership" remains pending for the first authenticated
      // request to consume after normal domain membership resolution.
    });

    logger.info({ orgDomain: ORG_DOMAIN }, "Justin onboarding assignment checked");
  } catch (err) {
    // A missing pre-publish table must not prevent the rest of the app from
    // serving. Publish applies the schema diff before this updater is needed.
    logger.error({ err }, "maybeApplyJustinOnboarding failed");
  }
}