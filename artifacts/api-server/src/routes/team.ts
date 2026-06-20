import { Router, type IRouter } from "express";
import {
  db,
  usersTable,
  membershipsTable,
  invitationsTable,
} from "@workspace/db";
import { eq, and, desc } from "drizzle-orm";
import { z } from "zod/v4";
import { getOrg } from "../middlewares/tenancy";

const router: IRouter = Router();

const CreateInvitationSchema = z.object({
  email: z.string().email(),
  role: z.enum(["member", "owner"]).default("member"),
});

router.get("/team/members", async (req, res) => {
  const ctx = getOrg(req);
  const rows = await db
    .select({
      membershipId: membershipsTable.id,
      userId: usersTable.id,
      email: usersTable.email,
      name: usersTable.name,
      role: membershipsTable.role,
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
      isSelf: r.userId === ctx.userId,
    })),
  );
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
  const body = CreateInvitationSchema.parse(req.body);
  const email = body.email.toLowerCase();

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
      role: body.role,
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

export default router;
