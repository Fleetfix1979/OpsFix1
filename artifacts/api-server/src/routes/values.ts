import { Router, type IRouter } from "express";
import { db, valuesTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { CreateValueBody, UpdateValueBody } from "@workspace/api-zod";
import { getOrg } from "../middlewares/tenancy";

const router: IRouter = Router();

router.get("/values", async (req, res) => {
  const { organizationId } = getOrg(req);
  const rows = await db
    .select()
    .from(valuesTable)
    .where(eq(valuesTable.organizationId, organizationId))
    .orderBy(valuesTable.id);
  res.json(rows);
});

router.post("/values", async (req, res) => {
  const { organizationId } = getOrg(req);
  const body = CreateValueBody.parse(req.body);
  const [row] = await db
    .insert(valuesTable)
    .values({ ...body, organizationId })
    .returning();
  res.status(201).json(row);
});

router.patch("/values/:id", async (req, res) => {
  const { organizationId } = getOrg(req);
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) { res.status(400).json({ error: "Invalid id parameter" }); return; }
  const body = UpdateValueBody.parse(req.body);
  const [row] = await db
    .update(valuesTable)
    .set(body)
    .where(and(eq(valuesTable.id, id), eq(valuesTable.organizationId, organizationId)))
    .returning();
  if (!row) { res.status(404).json({ error: "Value not found" }); return; }
  res.json(row);
});

router.delete("/values/:id", async (req, res) => {
  const { organizationId } = getOrg(req);
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) { res.status(400).json({ error: "Invalid id parameter" }); return; }
  const [row] = await db
    .delete(valuesTable)
    .where(and(eq(valuesTable.id, id), eq(valuesTable.organizationId, organizationId)))
    .returning();
  if (!row) { res.status(404).json({ error: "Value not found" }); return; }
  res.status(204).end();
});

export default router;
