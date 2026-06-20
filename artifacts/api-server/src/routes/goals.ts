import { Router, type IRouter } from "express";
import { db, goalsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { CreateGoalBody, UpdateGoalBody } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/goals", async (_req, res) => {
  const rows = await db.select().from(goalsTable).orderBy(goalsTable.id);
  res.json(rows);
});

router.post("/goals", async (req, res) => {
  const body = CreateGoalBody.parse(req.body);
  const [row] = await db.insert(goalsTable).values(body).returning();
  res.status(201).json(row);
});

router.patch("/goals/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) { res.status(400).json({ error: "Invalid id parameter" }); return; }
  const body = UpdateGoalBody.parse(req.body);
  const [row] = await db
    .update(goalsTable)
    .set(body)
    .where(eq(goalsTable.id, id))
    .returning();
  if (!row) { res.status(404).json({ error: "Goal not found" }); return; }
  res.json(row);
});

router.delete("/goals/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) { res.status(400).json({ error: "Invalid id parameter" }); return; }
  const [row] = await db
    .delete(goalsTable)
    .where(eq(goalsTable.id, id))
    .returning();
  if (!row) { res.status(404).json({ error: "Goal not found" }); return; }
  res.status(204).end();
});

export default router;
