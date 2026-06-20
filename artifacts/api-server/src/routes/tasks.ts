import { Router, type IRouter } from "express";
import { db, tasksTable, type Task } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { UpdateTaskBody } from "@workspace/api-zod";
import { getOrg } from "../middlewares/tenancy";

const router: IRouter = Router();

function serializeTask(t: Task) {
  return {
    id: t.id,
    projectId: t.projectId,
    title: t.title,
    done: t.done,
    assignee: t.assignee ?? null,
  };
}

router.patch("/tasks/:id", async (req, res) => {
  const { organizationId } = getOrg(req);
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) { res.status(400).json({ error: "Invalid id parameter" }); return; }
  const body = UpdateTaskBody.parse(req.body);
  const [row] = await db
    .update(tasksTable)
    .set(body)
    .where(and(eq(tasksTable.id, id), eq(tasksTable.organizationId, organizationId)))
    .returning();
  if (!row) { res.status(404).json({ error: "Task not found" }); return; }
  res.json(serializeTask(row));
});

router.delete("/tasks/:id", async (req, res) => {
  const { organizationId } = getOrg(req);
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) { res.status(400).json({ error: "Invalid id parameter" }); return; }
  const [row] = await db
    .delete(tasksTable)
    .where(and(eq(tasksTable.id, id), eq(tasksTable.organizationId, organizationId)))
    .returning();
  if (!row) { res.status(404).json({ error: "Task not found" }); return; }
  res.status(204).end();
});

export default router;
