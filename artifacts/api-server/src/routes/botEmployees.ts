import { Router, type IRouter } from "express";
import { and, eq, or, sql } from "drizzle-orm";
import {
  db,
  employeeCascadeRemovalsTable,
  invitationsTable,
  membershipRemovalsTable,
  membershipsTable,
  onboardingAssignmentsTable,
  organizationsTable,
  usersTable,
} from "@workspace/db";
import {
  cascadePendingClerkId,
  createBotEmployeeHandlers,
  encodePriorRole,
  type BotEmployee,
  type BotEmployeeStore,
  type CascadeRemovalRecord,
  type MembershipRecord,
} from "../lib/botEmployees";
import { normalizeMemberEmail } from "../lib/membershipAccess";
import { stopEmailOnboardingForRecipientInTransaction } from "../lib/emailOnboarding";

/**
 * OpsFix Direction #3 — Hub #65 cascade endpoints. Mounted in app.ts
 * after the JSON body parser and before pane/Clerk auth: these are
 * machine-to-machine routes authenticated only by the bot bearer
 * (GEORGE_API_TOKEN, sent by the Hub as EMPLOYEE_SYNC_BOT_TOKEN).
 * See lib/botEmployees.ts for the contract and model mapping.
 */

const dbStore: BotEmployeeStore = {
  async listEmployees(organizationId): Promise<BotEmployee[]> {
    // Direction #5: both reads in parallel — the list is on the Hub's
    // 10s clock and neither query depends on the other.
    const [activeRows, removalRows] = await Promise.all([
      db
      .select({
        id: membershipsTable.id,
        email: usersTable.email,
        name: usersTable.name,
        role: membershipsTable.role,
        groupKey: membershipsTable.groupKey,
      })
      .from(membershipsTable)
      .innerJoin(usersTable, eq(membershipsTable.userId, usersTable.id))
      .where(
        organizationId === null
          ? undefined
          : eq(membershipsTable.organizationId, organizationId),
      )
      .orderBy(membershipsTable.id),
      db
      .select({
        id: employeeCascadeRemovalsTable.priorMembershipId,
        email: employeeCascadeRemovalsTable.email,
        name: usersTable.name,
        priorRole: employeeCascadeRemovalsTable.priorRole,
        priorGroupKey: employeeCascadeRemovalsTable.priorGroupKey,
      })
      .from(employeeCascadeRemovalsTable)
      .innerJoin(usersTable, eq(employeeCascadeRemovalsTable.userId, usersTable.id))
      .where(
        organizationId === null
          ? undefined
          : eq(employeeCascadeRemovalsTable.organizationId, organizationId),
      )
      .orderBy(employeeCascadeRemovalsTable.id),
    ]);
    return [
      ...activeRows.map((r) => ({
        id: r.id,
        email: r.email,
        phone: null,
        name: r.name,
        role: encodePriorRole(r.role, r.groupKey),
        active: true,
      })),
      ...removalRows.map((r) => ({
        id: r.id,
        email: r.email,
        phone: null,
        name: r.name,
        role: encodePriorRole(r.priorRole, r.priorGroupKey),
        active: false,
      })),
    ];
  },

  async getMembershipById(recordId): Promise<MembershipRecord | null> {
    const [row] = await db
      .select({
        id: membershipsTable.id,
        organizationId: membershipsTable.organizationId,
        userId: membershipsTable.userId,
        email: usersTable.email,
        name: usersTable.name,
        role: membershipsTable.role,
        groupKey: membershipsTable.groupKey,
      })
      .from(membershipsTable)
      .innerJoin(usersTable, eq(membershipsTable.userId, usersTable.id))
      .where(eq(membershipsTable.id, recordId));
    return row ?? null;
  },

  async getRemovalByPriorMembershipId(
    recordId,
  ): Promise<CascadeRemovalRecord | null> {
    const [row] = await db
      .select({
        id: employeeCascadeRemovalsTable.id,
        organizationId: employeeCascadeRemovalsTable.organizationId,
        userId: employeeCascadeRemovalsTable.userId,
        email: employeeCascadeRemovalsTable.email,
        name: usersTable.name,
        priorRole: employeeCascadeRemovalsTable.priorRole,
        priorGroupKey: employeeCascadeRemovalsTable.priorGroupKey,
        priorMembershipId: employeeCascadeRemovalsTable.priorMembershipId,
      })
      .from(employeeCascadeRemovalsTable)
      .innerJoin(usersTable, eq(employeeCascadeRemovalsTable.userId, usersTable.id))
      .where(eq(employeeCascadeRemovalsTable.priorMembershipId, recordId));
    return row ?? null;
  },

  async applyDeactivation(membership): Promise<boolean> {
    const email = normalizeMemberEmail(membership.email);
    let applied = true;
    await db.transaction(async (tx) => {
      // Direction #5: answer inside the Hub's 10s timeout — a lock
      // wait or slow statement errors (flagged + retried) instead of
      // hanging the request into an operation timeout.
      await tx.execute(sql`set local statement_timeout = '8000'`);
      // Same organization-row lock order as team removal / role change /
      // re-invite, so cascade and owner operations cannot race.
      await tx
        .select({ id: organizationsTable.id })
        .from(organizationsTable)
        .where(eq(organizationsTable.id, membership.organizationId))
        .for("update");

      // Direction #4 last-owner guard (mirrors BooksFix #28): a
      // cascade deactivate that would remove the organization's last
      // owner refuses and changes nothing. Checked inside the
      // transaction, under the organization-row lock, so a concurrent
      // owner removal cannot race past it.
      if (membership.role === "owner") {
        const owners = await tx
          .select({ id: membershipsTable.id })
          .from(membershipsTable)
          .where(
            and(
              eq(membershipsTable.organizationId, membership.organizationId),
              eq(membershipsTable.role, "owner"),
            ),
          );
        if (owners.length <= 1) {
          applied = false;
          return;
        }
      }

      await stopEmailOnboardingForRecipientInTransaction(
        tx,
        membership.organizationId,
        email,
      );

      // Direction #6: delete-then-insert under the organization-row
      // lock, NOT ON CONFLICT upserts. The cascade-removal upsert was
      // the only deactivate-only statement never proven live, and it
      // 500'd every real removal in production (list/reactivate,
      // which only select/delete that table, worked): it depended on
      // the production table carrying the (organization_id, user_id)
      // unique constraint for its ON CONFLICT target and a removed_at
      // default from the Publish schema diff. Plain delete + insert
      // with explicit removed_at depends on neither, and clearing by
      // prior_membership_id too removes any stale row that would
      // trip that unique constraint. The org lock above makes the
      // delete/insert pair race-safe, same as team removal.
      //
      // Tenancy tombstone: a terminated employee must not be silently
      // re-provisioned by a domain rule or stale invitation.
      await tx
        .delete(membershipRemovalsTable)
        .where(
          and(
            eq(membershipRemovalsTable.organizationId, membership.organizationId),
            eq(membershipRemovalsTable.userId, membership.userId),
          ),
        );
      await tx.insert(membershipRemovalsTable).values({
        organizationId: membership.organizationId,
        userId: membership.userId,
        email,
        removedByUserId: null,
        removedAt: new Date(),
      });

      // Exact prior role/group + record_id for idempotent deactivate
      // and exact reactivate.
      await tx
        .delete(employeeCascadeRemovalsTable)
        .where(
          or(
            and(
              eq(
                employeeCascadeRemovalsTable.organizationId,
                membership.organizationId,
              ),
              eq(employeeCascadeRemovalsTable.userId, membership.userId),
            ),
            eq(employeeCascadeRemovalsTable.priorMembershipId, membership.id),
          ),
        );
      await tx.insert(employeeCascadeRemovalsTable).values({
        organizationId: membership.organizationId,
        userId: membership.userId,
        email,
        priorRole: membership.role,
        priorGroupKey: membership.groupKey,
        priorMembershipId: membership.id,
        removedAt: new Date(),
      });

      // A pending invite or onboarding grant must not become an implicit
      // re-entry path (mirrors team removal).
      await tx
        .delete(invitationsTable)
        .where(
          and(
            eq(invitationsTable.organizationId, membership.organizationId),
            eq(invitationsTable.email, email),
            eq(invitationsTable.status, "pending"),
          ),
        );
      await tx
        .update(onboardingAssignmentsTable)
        .set({ status: "revoked" })
        .where(
          and(
            eq(onboardingAssignmentsTable.organizationId, membership.organizationId),
            eq(onboardingAssignmentsTable.email, email),
            eq(onboardingAssignmentsTable.status, "pending"),
          ),
        );

      // Safe removal: only the membership (access) goes. The user row
      // and all history (tasks, memos, goals, meetings…) stay intact.
      await tx
        .delete(membershipsTable)
        .where(
          and(
            eq(membershipsTable.id, membership.id),
            eq(membershipsTable.organizationId, membership.organizationId),
          ),
        );
    });
    return applied;
  },

  async getUserByEmail(email) {
    // Emails are stored as supplied at signup; match case-insensitively
    // against the normalized address the Hub sends.
    const [row] = await db
      .select({ id: usersTable.id, email: usersTable.email, name: usersTable.name })
      .from(usersTable)
      .where(sql`lower(${usersTable.email}) = ${email}`);
    return row ?? null;
  },

  async createUser(email, name) {
    // Direction #5 restore-or-create. users.clerk_user_id is NOT NULL
    // unique and real rows are Clerk-created, so a cascade-created
    // user carries a marked placeholder id; tenancy's ensureUser
    // adopts the row (same verified email) on first Clerk sign-in.
    const [row] = await db
      .insert(usersTable)
      .values({ clerkUserId: cascadePendingClerkId(email), email, name })
      .onConflictDoUpdate({
        target: usersTable.clerkUserId,
        set: { email, name },
      })
      .returning({ id: usersTable.id, email: usersTable.email, name: usersTable.name });
    return row!;
  },

  async listOrganizationIds() {
    const rows = await db
      .select({ id: organizationsTable.id })
      .from(organizationsTable)
      .orderBy(organizationsTable.id);
    return rows.map((r) => r.id);
  },

  async getRemovalForUser(organizationId, userId, email) {
    const [row] = await db
      .select({
        id: employeeCascadeRemovalsTable.id,
        organizationId: employeeCascadeRemovalsTable.organizationId,
        userId: employeeCascadeRemovalsTable.userId,
        email: employeeCascadeRemovalsTable.email,
        name: usersTable.name,
        priorRole: employeeCascadeRemovalsTable.priorRole,
        priorGroupKey: employeeCascadeRemovalsTable.priorGroupKey,
        priorMembershipId: employeeCascadeRemovalsTable.priorMembershipId,
      })
      .from(employeeCascadeRemovalsTable)
      .innerJoin(usersTable, eq(employeeCascadeRemovalsTable.userId, usersTable.id))
      .where(
        and(
          organizationId === null
            ? undefined
            : eq(employeeCascadeRemovalsTable.organizationId, organizationId),
          or(
            eq(employeeCascadeRemovalsTable.userId, userId),
            eq(employeeCascadeRemovalsTable.email, email),
          ),
        ),
      );
    return row ?? null;
  },

  async getMembership(userId, organizationId) {
    const [row] = await db
      .select({
        id: membershipsTable.id,
        organizationId: membershipsTable.organizationId,
        userId: membershipsTable.userId,
        email: usersTable.email,
        name: usersTable.name,
        role: membershipsTable.role,
        groupKey: membershipsTable.groupKey,
      })
      .from(membershipsTable)
      .innerJoin(usersTable, eq(membershipsTable.userId, usersTable.id))
      .where(
        and(
          eq(membershipsTable.userId, userId),
          eq(membershipsTable.organizationId, organizationId),
        ),
      );
    return row ?? null;
  },

  async listMembershipsForUser(userId) {
    return db
      .select({
        id: membershipsTable.id,
        organizationId: membershipsTable.organizationId,
        userId: membershipsTable.userId,
        email: usersTable.email,
        name: usersTable.name,
        role: membershipsTable.role,
        groupKey: membershipsTable.groupKey,
      })
      .from(membershipsTable)
      .innerJoin(usersTable, eq(membershipsTable.userId, usersTable.id))
      .where(eq(membershipsTable.userId, userId));
  },

  async applyReactivation(input): Promise<void> {
    await db.transaction(async (tx) => {
      await tx.execute(sql`set local statement_timeout = '8000'`);
      await tx
        .select({ id: organizationsTable.id })
        .from(organizationsTable)
        .where(eq(organizationsTable.id, input.organizationId))
        .for("update");

      await tx
        .delete(employeeCascadeRemovalsTable)
        .where(
          and(
            eq(employeeCascadeRemovalsTable.organizationId, input.organizationId),
            eq(employeeCascadeRemovalsTable.userId, input.userId),
          ),
        );
      await tx
        .delete(membershipRemovalsTable)
        .where(
          and(
            eq(membershipRemovalsTable.organizationId, input.organizationId),
            or(
              eq(membershipRemovalsTable.userId, input.userId),
              eq(membershipRemovalsTable.email, input.email),
            ),
          ),
        );

      // Restore access with the exact prior role/group — upsert so a
      // repeat reactivate (or a membership an owner already restored)
      // converges on the recorded role instead of erroring.
      await tx
        .insert(membershipsTable)
        .values({
          userId: input.userId,
          organizationId: input.organizationId,
          role: input.role,
          groupKey: input.groupKey,
        })
        .onConflictDoUpdate({
          target: [membershipsTable.userId, membershipsTable.organizationId],
          set: { role: input.role, groupKey: input.groupKey },
        });
    });
  },
};

export function createBotEmployeesRouter(
  store: BotEmployeeStore = dbStore,
  token: () => string | undefined = () => process.env.GEORGE_API_TOKEN,
): IRouter {
  const router: IRouter = Router();
  const handlers = createBotEmployeeHandlers({ store, token });
  router.get("/bot/employees", (req, res) => void handlers.list(req, res));
  router.post("/bot/employees/deactivate", (req, res) =>
    void handlers.deactivate(req, res),
  );
  router.post("/bot/employees/reactivate", (req, res) =>
    void handlers.reactivate(req, res),
  );
  return router;
}

export default createBotEmployeesRouter();
