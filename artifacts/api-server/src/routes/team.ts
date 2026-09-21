import { Router, type IRouter } from "express";
import {
  db,
  usersTable,
  organizationsTable,
  membershipsTable,
  invitationsTable,
  membershipRemovalsTable,
  onboardingAssignmentsTable,
} from "@workspace/db";
import { eq, and, desc, inArray, or, ne, gt } from "drizzle-orm";
import {
  CreateInvitationBody,
  RemoveMemberParams,
  UpdateMemberRoleBody,
  UpdateMemberGroupBody,
  UpdateMemberGroupParams,
} from "@workspace/api-zod";
import { getOrg } from "../middlewares/tenancy";
import { canRemoveMember, normalizeMemberEmail } from "../lib/membershipAccess";
import {
  createEmailOnboardingEnrollmentInTransaction,
  maintainEmailOnboarding,
  stopEmailOnboardingForRecipient,
  stopEmailOnboardingForRecipientInTransaction,
  stopEmailOnboardingForSourceInTransaction,
  stopEmailOnboarding,
  listEmailOnboarding,
  retryEmailOnboarding,
} from "../lib/emailOnboarding";
import { sendInvitationEmail } from "../lib/invitationEmail";

const router: IRouter = Router();
const INVITATION_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

function invitationExpiresAt() {
  return new Date(Date.now() + INVITATION_LIFETIME_MS);
}

function invitationResponse(row: typeof invitationsTable.$inferSelect) {
  const status =
    row.status === "pending" && row.expiresAt.getTime() <= Date.now()
      ? "expired"
      : row.status;
  return {
    id: row.id,
    email: row.email,
    role: row.role,
    groupKey: row.groupKey ?? null,
    status,
    createdAt: row.createdAt.toISOString(),
    expiresAt: row.expiresAt.toISOString(),
    emailStatus: row.emailStatus,
  };
}

router.get("/team/members", async (req, res) => {
  const ctx = getOrg(req);
  const rows = await db
    .select({
      membershipId: membershipsTable.id,
      userId: usersTable.id,
      email: usersTable.email,
      name: usersTable.name,
      role: membershipsTable.role,
      groupKey: membershipsTable.groupKey,
    })
    .from(membershipsTable)
    .innerJoin(usersTable, eq(membershipsTable.userId, usersTable.id))
    .where(eq(membershipsTable.organizationId, ctx.organizationId))
    .orderBy(membershipsTable.id);
  res.json(
    rows.map((r) => ({
      id: r.membershipId,
      userId: r.userId,
      email: r.email,
      name: r.name,
      role: r.role,
      groupKey: r.groupKey ?? null,
      isSelf: r.userId === ctx.userId,
    })),
  );
});

router.patch("/team/members/:userId/group", async (req, res) => {
  const ctx = getOrg(req);
  if (ctx.role !== "owner") {
    res.status(403).json({ error: "Only owners can change role groups" });
    return;
  }
  const params = UpdateMemberGroupParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid userId parameter" });
    return;
  }
  const userId = params.data.userId;
  const body = UpdateMemberGroupBody.parse(req.body);

  const updated = await db.transaction(async (tx) => {
    // Share the organization -> membership lock order with removal,
    // startup assignment, and first-login assignment consumption.
    await tx
      .select({ id: organizationsTable.id })
      .from(organizationsTable)
      .where(eq(organizationsTable.id, ctx.organizationId))
      .for("update");

    const [target] = await tx
      .select({ id: membershipsTable.id })
      .from(membershipsTable)
      .where(
        and(
          eq(membershipsTable.userId, userId),
          eq(membershipsTable.organizationId, ctx.organizationId),
        ),
      )
      .for("update");
    if (!target) return null;

    await tx
      .update(membershipsTable)
      .set({ groupKey: body.groupKey ?? null })
      .where(
        and(
          eq(membershipsTable.id, target.id),
          eq(membershipsTable.organizationId, ctx.organizationId),
        ),
      );

    const [updated] = await tx
      .select({
        membershipId: membershipsTable.id,
        userId: usersTable.id,
        email: usersTable.email,
        name: usersTable.name,
        role: membershipsTable.role,
        groupKey: membershipsTable.groupKey,
      })
      .from(membershipsTable)
      .innerJoin(usersTable, eq(membershipsTable.userId, usersTable.id))
      .where(eq(membershipsTable.id, target.id));
    return updated ?? null;
  });
  if (!updated) {
    res.status(404).json({ error: "Member not found" });
    return;
  }

  res.json({
    id: updated!.membershipId,
    userId: updated!.userId,
    email: updated!.email,
    name: updated!.name,
    role: updated!.role,
    groupKey: updated!.groupKey ?? null,
    isSelf: updated!.userId === ctx.userId,
  });
});

router.get("/team/invitations", async (req, res) => {
  const ctx = getOrg(req);
  const rows = await db
    .select()
    .from(invitationsTable)
    .where(
      and(
        eq(invitationsTable.organizationId, ctx.organizationId),
        ne(invitationsTable.status, "accepted"),
      ),
    )
    .orderBy(desc(invitationsTable.createdAt));
  res.json(rows.map(invitationResponse));
});

router.post("/team/invitations", async (req, res) => {
  const ctx = getOrg(req);
  if (ctx.role !== "owner") {
    res.status(403).json({ error: "Only owners can invite teammates" });
    return;
  }
  const body = CreateInvitationBody.parse(req.body);
  const email = normalizeMemberEmail(body.email);
  const role = body.role ?? "member";
  const groupKey = body.groupKey ?? null;

  // Serialize explicit re-invites with removals and role/removal changes on
  // the organization row. Clearing the tombstone here is the only way a
  // removed identity can regain access.
  const result = await db.transaction(async (tx) => {
    await tx
      .select({ id: organizationsTable.id })
      .from(organizationsTable)
      .where(eq(organizationsTable.id, ctx.organizationId))
      .for("update");

    const targetUsers = await tx
      .select({ id: usersTable.id })
      .from(usersTable)
      .where(eq(usersTable.email, email));
    const removalMatch =
      targetUsers.length > 0
        ? or(
            eq(membershipRemovalsTable.email, email),
            inArray(
              membershipRemovalsTable.userId,
              targetUsers.map((user) => user.id),
            ),
          )
        : eq(membershipRemovalsTable.email, email);
    await tx
      .delete(membershipRemovalsTable)
      .where(
        and(
          eq(membershipRemovalsTable.organizationId, ctx.organizationId),
          removalMatch,
        ),
      );

    const [existingMember] = await tx
      .select({ id: membershipsTable.id })
      .from(membershipsTable)
      .innerJoin(usersTable, eq(membershipsTable.userId, usersTable.id))
      .where(
        and(
          eq(membershipsTable.organizationId, ctx.organizationId),
          eq(usersTable.email, email),
        ),
      );
    if (existingMember) return { kind: "member" as const };

    const [existingInvite] = await tx
      .select()
      .from(invitationsTable)
      .where(
        and(
          eq(invitationsTable.organizationId, ctx.organizationId),
          eq(invitationsTable.email, email),
          eq(invitationsTable.status, "pending"),
          gt(invitationsTable.expiresAt, new Date()),
        ),
      );
    if (existingInvite)
      return { kind: "invite" as const, row: existingInvite, created: false };

    const [row] = await tx
      .insert(invitationsTable)
      .values({
        organizationId: ctx.organizationId,
        email,
        role,
        groupKey,
        status: "pending",
        invitedByUserId: ctx.userId,
        expiresAt: invitationExpiresAt(),
      })
      .returning();
    const onboarding = await createEmailOnboardingEnrollmentInTransaction(tx, {
      organization: ctx.organization,
      email: row!.email,
      source: "invite",
      sourceEventKey: `invite:${row!.id}`,
    });
    return {
      kind: "invite" as const,
      row: row!,
      created: true,
      onboardingCreated: onboarding.created,
    };
  });

  if (result.kind === "member") {
    res.status(409).json({ error: "That person is already a member" });
    return;
  }
  const row = result.row;
  if (result.created && result.onboardingCreated) {
    void maintainEmailOnboarding().catch(() => undefined);
  }
  await sendInvitationEmail(ctx.organizationId, row!.id, {
    newDelivery: !result.created,
  });
  const [delivered] = await db
    .select()
    .from(invitationsTable)
    .where(eq(invitationsTable.id, row!.id));
  res.status(201).json(invitationResponse(delivered!));
});

router.post("/team/invitations/:id/resend", async (req, res) => {
  const ctx = getOrg(req);
  if (ctx.role !== "owner") {
    res.status(403).json({ error: "Only owners can manage invitations" });
    return;
  }
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: "Invalid id parameter" });
    return;
  }
  const [invitation] = await db
    .update(invitationsTable)
    .set({
      status: "pending",
      expiresAt: invitationExpiresAt(),
      emailStatus: "pending",
      emailError: null,
    })
    .where(
      and(
        eq(invitationsTable.id, id),
        eq(invitationsTable.organizationId, ctx.organizationId),
        inArray(invitationsTable.status, ["pending", "expired"]),
      ),
    )
    .returning();
  if (!invitation) {
    res.status(404).json({ error: "Invitation not found" });
    return;
  }
  await sendInvitationEmail(ctx.organizationId, invitation.id, {
    newDelivery: true,
  });
  const [updated] = await db
    .select()
    .from(invitationsTable)
    .where(eq(invitationsTable.id, invitation.id));
  res.json(invitationResponse(updated!));
});

router.delete("/team/invitations/:id", async (req, res) => {
  const ctx = getOrg(req);
  if (ctx.role !== "owner") {
    res.status(403).json({ error: "Only owners can manage invitations" });
    return;
  }
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: "Invalid id parameter" });
    return;
  }
  const row = await db.transaction(async (tx) => {
    const [invitation] = await tx
      .select()
      .from(invitationsTable)
      .where(
        and(
          eq(invitationsTable.id, id),
          eq(invitationsTable.organizationId, ctx.organizationId),
        ),
      )
      .for("update");
    if (!invitation) return null;
    if (invitation.status === "accepted" || invitation.status === "revoked") {
      return null;
    }
    await tx
      .update(invitationsTable)
      .set({ status: "revoked" })
      .where(
        and(
          eq(invitationsTable.id, invitation.id),
          eq(invitationsTable.organizationId, ctx.organizationId),
        ),
      );
    await tx
      .update(onboardingAssignmentsTable)
      .set({ status: "revoked" })
      .where(
        and(
          eq(onboardingAssignmentsTable.organizationId, ctx.organizationId),
          eq(onboardingAssignmentsTable.email, invitation.email),
          eq(onboardingAssignmentsTable.status, "pending"),
        ),
      );
    await stopEmailOnboardingForSourceInTransaction(
      tx,
      ctx.organizationId,
      `invite:${invitation.id}`,
    );
    return invitation;
  });
  if (!row) {
    res.status(404).json({ error: "Invitation not found" });
    return;
  }
  await maintainEmailOnboarding().catch(() => undefined);
  res.status(204).end();
});

router.delete("/team/members/:userId", async (req, res) => {
  const ctx = getOrg(req);
  if (ctx.role !== "owner") {
    res.status(403).json({ error: "Only owners can remove teammates" });
    return;
  }

  const params = RemoveMemberParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid userId parameter" });
    return;
  }
  const userId = params.data.userId;
  if (userId === ctx.userId) {
    res.status(400).json({ error: "You cannot remove yourself" });
    return;
  }

  // Lock the organization before reading the target and owner count. Role
  // changes and explicit re-invites take the same lock, so concurrent owner
  // operations cannot bypass the last-owner invariant or clear a removal
  // tombstone after it has been committed.
  const result = await db.transaction(async (tx) => {
    await tx
      .select({ id: organizationsTable.id })
      .from(organizationsTable)
      .where(eq(organizationsTable.id, ctx.organizationId))
      .for("update");

    const [target] = await tx
      .select({
        id: membershipsTable.id,
        userId: membershipsTable.userId,
        role: membershipsTable.role,
      })
      .from(membershipsTable)
      .where(
        and(
          eq(membershipsTable.userId, userId),
          eq(membershipsTable.organizationId, ctx.organizationId),
        ),
      )
      .for("update");
    if (!target) return { error: "not_found" as const };

    const [targetUser] = await tx
      .select({ email: usersTable.email })
      .from(usersTable)
      .where(eq(usersTable.id, target.userId));
    if (!targetUser) return { error: "not_found" as const };

    const owners = await tx
      .select({ id: membershipsTable.id })
      .from(membershipsTable)
      .where(
        and(
          eq(membershipsTable.organizationId, ctx.organizationId),
          eq(membershipsTable.role, "owner"),
        ),
      )
      .for("update");
    const decision = canRemoveMember({
      requesterUserId: ctx.userId,
      targetUserId: target.userId,
      targetRole: target.role,
      ownerCount: owners.length,
    });
    if (!decision.allowed) return { error: decision.reason };

    const email = normalizeMemberEmail(targetUser.email);
    await stopEmailOnboardingForRecipientInTransaction(
      tx,
      ctx.organizationId,
      email,
    );
    await tx
      .insert(membershipRemovalsTable)
      .values({
        organizationId: ctx.organizationId,
        userId: target.userId,
        email,
        removedByUserId: ctx.userId,
      })
      .onConflictDoUpdate({
        target: [
          membershipRemovalsTable.organizationId,
          membershipRemovalsTable.userId,
        ],
        set: {
          email,
          removedByUserId: ctx.userId,
          removedAt: new Date(),
        },
      });

    // A pending invite must not survive removal and become an implicit
    // re-entry path. Owners can send a fresh invite later.
    await tx
      .delete(invitationsTable)
      .where(
        and(
          eq(invitationsTable.organizationId, ctx.organizationId),
          eq(invitationsTable.email, email),
          eq(invitationsTable.status, "pending"),
        ),
      );
    await tx
      .delete(membershipsTable)
      .where(
        and(
          eq(membershipsTable.id, target.id),
          eq(membershipsTable.organizationId, ctx.organizationId),
        ),
      );
    // A consumed grant is already durable and cannot re-add access. Mark a
    // pending one revoked as well so a later startup/login never restores a
    // membership that an owner intentionally removed.
    await tx
      .update(onboardingAssignmentsTable)
      .set({ status: "revoked" })
      .where(
        and(
          eq(onboardingAssignmentsTable.organizationId, ctx.organizationId),
          eq(onboardingAssignmentsTable.email, email),
          eq(onboardingAssignmentsTable.status, "pending"),
        ),
      );
    // Email cancellation happens after the membership transaction commits so
    // the provider call cannot hold the organization lock.
    return { error: null };
  });

  if (result.error === "not_found") {
    res.status(404).json({ error: "Member not found" });
    return;
  }
  if (result.error === "last_owner") {
    res.status(409).json({ error: "There must be at least one owner" });
    return;
  }
  const [removedUser] = await db
    .select({ email: usersTable.email })
    .from(usersTable)
    .where(eq(usersTable.id, userId));
  if (removedUser) {
    await stopEmailOnboardingForRecipient(
      ctx.organizationId,
      removedUser.email,
    );
  }
  await maintainEmailOnboarding().catch(() => undefined);
  res.status(204).end();
});

router.get("/team/email-onboarding", async (req, res) => {
  const ctx = getOrg(req);
  if (ctx.role !== "owner") {
    res.status(403).json({ error: "Only owners can view email onboarding" });
    return;
  }
  const enabled =
    ctx.organization.domain?.trim().toLowerCase() === "obryanautorepair.com";
  res.json({
    enabled,
    ...(enabled
      ? {}
      : {
          reason: "Email onboarding is only enabled for obryanautorepair.com",
        }),
    enrollments: enabled ? await listEmailOnboarding(ctx.organizationId) : [],
  });
});

router.post("/team/email-onboarding/:id/stop", async (req, res) => {
  const ctx = getOrg(req);
  if (ctx.role !== "owner") {
    res.status(403).json({ error: "Only owners can manage email onboarding" });
    return;
  }
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: "Invalid enrollment id" });
    return;
  }
  await stopEmailOnboarding(ctx.organizationId, id);
  res.json({ success: true });
});

router.post("/team/email-onboarding/:id/retry", async (req, res) => {
  const ctx = getOrg(req);
  if (ctx.role !== "owner") {
    res.status(403).json({ error: "Only owners can manage email onboarding" });
    return;
  }
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: "Invalid enrollment id" });
    return;
  }
  await retryEmailOnboarding(ctx.organizationId, id);
  res.json({ success: true });
});

router.patch("/team/members/:userId/role", async (req, res) => {
  const ctx = getOrg(req);
  if (ctx.role !== "owner") {
    res.status(403).json({ error: "Only owners can change roles" });
    return;
  }
  const userId = Number(req.params.userId);
  if (!Number.isInteger(userId)) {
    res.status(400).json({ error: "Invalid userId parameter" });
    return;
  }
  const body = UpdateMemberRoleBody.parse(req.body);

  // Run the read/guard/write atomically so concurrent demotions can never
  // leave the organization with zero owners. Lock the org's owner rows for
  // the duration of the transaction.
  const result = await db.transaction(async (tx) => {
    // Use the organization row as the shared lock with remove and re-invite.
    await tx
      .select({ id: organizationsTable.id })
      .from(organizationsTable)
      .where(eq(organizationsTable.id, ctx.organizationId))
      .for("update");

    const [target] = await tx
      .select({ id: membershipsTable.id, role: membershipsTable.role })
      .from(membershipsTable)
      .where(
        and(
          eq(membershipsTable.userId, userId),
          eq(membershipsTable.organizationId, ctx.organizationId),
        ),
      );
    if (!target) {
      return { error: "not_found" as const };
    }

    if (target.role === "owner" && body.role !== "owner") {
      const owners = await tx
        .select({ id: membershipsTable.id })
        .from(membershipsTable)
        .where(
          and(
            eq(membershipsTable.organizationId, ctx.organizationId),
            eq(membershipsTable.role, "owner"),
          ),
        )
        .for("update");
      if (owners.length <= 1) {
        return { error: "last_owner" as const };
      }
    }

    await tx
      .update(membershipsTable)
      .set({ role: body.role })
      .where(
        and(
          eq(membershipsTable.id, target.id),
          eq(membershipsTable.organizationId, ctx.organizationId),
        ),
      );

    const [updated] = await tx
      .select({
        membershipId: membershipsTable.id,
        userId: usersTable.id,
        email: usersTable.email,
        name: usersTable.name,
        role: membershipsTable.role,
        groupKey: membershipsTable.groupKey,
      })
      .from(membershipsTable)
      .innerJoin(usersTable, eq(membershipsTable.userId, usersTable.id))
      .where(eq(membershipsTable.id, target.id));

    return { updated: updated! };
  });

  if ("error" in result) {
    if (result.error === "not_found") {
      res.status(404).json({ error: "Member not found" });
      return;
    }
    res.status(409).json({ error: "There must be at least one owner" });
    return;
  }

  const updated = result.updated;
  res.json({
    id: updated.membershipId,
    userId: updated.userId,
    email: updated.email,
    name: updated.name,
    role: updated.role,
    groupKey: updated.groupKey ?? null,
    isSelf: updated.userId === ctx.userId,
  });
});

export default router;
