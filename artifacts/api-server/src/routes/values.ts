import { Router, type IRouter } from "express";
import { db, valuesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { CreateValueBody, UpdateValueBody } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/values", async (_req, res) => {
  const rows = await db.select().from(valuesTable).orderBy(valuesTable.id);
  res.json(rows);
});

router.post("/values", async (req, res) => {
  const body = CreateValueBody.parse(req.body);
  const [row] = await db.insert(valuesTable).values(body).returning();
  res.status(201).json(row);
});

router.patch("/values/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) { res.status(400).json({ error: "Invalid id parameter" }); return; }
  const body = UpdateValueBody.parse(req.body);
  const [row] = await db
    .update(valuesTable)
    .set(body)
    .where(eq(valuesTable.id, id))
    .returning();
  if (!row) { res.status(404).json({ error: "Value not found" }); return; }
  res.json(row);
});

router.delete("/values/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) { res.status(400).json({ error: "Invalid id parameter" }); return; }
  const [row] = await db
    .delete(valuesTable)
    .where(eq(valuesTable.id, id))
    .returning();
  if (!row) { res.status(404).json({ error: "Value not found" }); return; }
  res.status(204).end();
});

export default router;
