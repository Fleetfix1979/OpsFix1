import { Router, type IRouter } from "express";
import {
  db,
  usersTable,
  membershipsTable,
  invitationsTable,
} from "@workspace/db";
import { eq, and, desc } from "drizzle-orm";
import {
  CreateInvitationBody,
  UpdateMemberRoleBody,
  UpdateMemberGroupBody,
} from "@workspace/api-zod";
import { getOrg } from "../middlewares/tenancy";

const router: IRouter = Router();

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
  const userId = Number(req.params.userId);
  if (!Number.isInteger(userId)) {
    res.status(400).json({ error: "Invalid userId parameter" });
    return;
  }
  const body = UpdateMemberGroupBody.parse(req.body);

  const [target] = await db
    .select({ id: membershipsTable.id })
    .from(membershipsTable)
    .where(
      and(
        eq(membershipsTable.userId, userId),
        eq(membershipsTable.organizationId, ctx.organizationId),
      ),
    );
  if (!target) {
    res.status(404).json({ error: "Member not found" });
    return;
  }

  await db
    .update(membershipsTable)
    .set({ groupKey: body.groupKey ?? null })
    .where(eq(membershipsTable.id, target.id));

  const [updated] = await db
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
        eq(invitationsTable.status, "pending"),
      ),
    )
    .orderBy(desc(invitationsTable.createdAt));
  res.json(
    rows.map((r) => ({
      id: r.id,
      email: r.email,
      role: r.role,
      status: r.status,
      createdAt: r.createdAt.toISOString(),
    })),
  );
});

router.post("/team/invitations", async (req, res) => {
  const ctx = getOrg(req);
  if (ctx.role !== "owner") {
    res.status(403).json({ error: "Only owners can invite teammates" });
    return;
  }
  const body = CreateInvitationBody.parse(req.body);
  const email = body.email.toLowerCase();
  const role = body.role ?? "member";

  // Already a member?
  const [existingMember] = await db
    .select({ id: membershipsTable.id })
    .from(membershipsTable)
    .innerJoin(usersTable, eq(membershipsTable.userId, usersTable.id))
    .where(
      and(
        eq(membershipsTable.organizationId, ctx.organizationId),
        eq(usersTable.email, email),
      ),
    );
  if (existingMember) {
    res.status(409).json({ error: "That person is already a member" });
    return;
  }

  // Existing pending invitation?
  const [existingInvite] = await db
    .select()
    .from(invitationsTable)
    .where(
      and(
        eq(invitationsTable.organizationId, ctx.organizationId),
        eq(invitationsTable.email, email),
        eq(invitationsTable.status, "pending"),
      ),
    );
  if (existingInvite) {
    res.status(201).json({
      id: existingInvite.id,
      email: existingInvite.email,
      role: existingInvite.role,
      status: existingInvite.status,
      createdAt: existingInvite.createdAt.toISOString(),
    });
    return;
  }

  const [row] = await db
    .insert(invitationsTable)
    .values({
      organizationId: ctx.organizationId,
      email,
      role,
      status: "pending",
      invitedByUserId: ctx.userId,
    })
    .returning();
  res.status(201).json({
    id: row!.id,
    email: row!.email,
    role: row!.role,
    status: row!.status,
    createdAt: row!.createdAt.toISOString(),
  });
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
  const [row] = await db
    .delete(invitationsTable)
    .where(
      and(
        eq(invitationsTable.id, id),
        eq(invitationsTable.organizationId, ctx.organizationId),
      ),
    )
    .returning();
  if (!row) {
    res.status(404).json({ error: "Invitation not found" });
    return;
  }
  res.status(204).end();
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
      .where(eq(membershipsTable.id, target.id));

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
