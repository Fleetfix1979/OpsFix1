import { Router, type IRouter } from "express";
import { db, rolesTable, type Role } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { CreateRoleBody, UpdateRoleBody } from "@workspace/api-zod";
import { getOrg } from "../middlewares/tenancy";

const router: IRouter = Router();

function serialize(r: Role) {
  return {
    id: r.id,
    title: r.title,
    holder: r.holder,
    department: r.department,
    reportsTo: r.reportsTo ?? null,
    responsibilities: r.responsibilities,
    kpis: r.kpis,
    groupKey: r.groupKey ?? null,
  };
}

router.get("/roles", async (req, res) => {
  const { organizationId } = getOrg(req);
  const rows = await db
    .select()
    .from(rolesTable)
    .where(eq(rolesTable.organizationId, organizationId))
    .orderBy(rolesTable.id);
  res.json(rows.map(serialize));
});

router.get("/roles/:id", async (req, res) => {
  const { organizationId } = getOrg(req);
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) { res.status(400).json({ error: "Invalid id parameter" }); return; }
  const [row] = await db
    .select()
    .from(rolesTable)
    .where(and(eq(rolesTable.id, id), eq(rolesTable.organizationId, organizationId)));
  if (!row) { res.status(404).json({ error: "Role not found" }); return; }
  res.json(serialize(row));
});

router.post("/roles", async (req, res) => {
  const { organizationId } = getOrg(req);
  const body = CreateRoleBody.parse(req.body);
  const [row] = await db
    .insert(rolesTable)
    .values({ ...body, organizationId })
    .returning();
  res.status(201).json(serialize(row!));
});

router.patch("/roles/:id", async (req, res) => {
  const { organizationId } = getOrg(req);
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) { res.status(400).json({ error: "Invalid id parameter" }); return; }
  const body = UpdateRoleBody.parse(req.body);
  const [row] = await db
    .update(rolesTable)
    .set(body)
    .where(and(eq(rolesTable.id, id), eq(rolesTable.organizationId, organizationId)))
    .returning();
  if (!row) { res.status(404).json({ error: "Role not found" }); return; }
  res.json(serialize(row));
});

router.delete("/roles/:id", async (req, res) => {
  const { organizationId } = getOrg(req);
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) { res.status(400).json({ error: "Invalid id parameter" }); return; }
  const [row] = await db
    .delete(rolesTable)
    .where(and(eq(rolesTable.id, id), eq(rolesTable.organizationId, organizationId)))
    .returning();
  if (!row) { res.status(404).json({ error: "Role not found" }); return; }
  res.status(204).end();
});

export default router;
