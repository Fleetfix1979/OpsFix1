import { Router, type IRouter } from "express";
import { db, projectsTable, tasksTable, type Task } from "@workspace/db";
import { eq, and, inArray } from "drizzle-orm";
import {
  CreateProjectBody,
  UpdateProjectBody,
  CreateTaskBody,
} from "@workspace/api-zod";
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

router.get("/projects", async (req, res) => {
  const { organizationId } = getOrg(req);
  const projects = await db
    .select()
    .from(projectsTable)
    .where(eq(projectsTable.organizationId, organizationId))
    .orderBy(projectsTable.id);
  const ids = projects.map((p) => p.id);
  const tasks = ids.length
    ? await db
        .select()
        .from(tasksTable)
        .where(
          and(
            eq(tasksTable.organizationId, organizationId),
            inArray(tasksTable.projectId, ids),
          ),
        )
    : [];
  res.json(
    projects.map((p) => {
      const pTasks = tasks.filter((t) => t.projectId === p.id);
      return {
        id: p.id,
        name: p.name,
        description: p.description,
        status: p.status,
        owner: p.owner,
        dueDate: p.dueDate ?? null,
        taskCount: pTasks.length,
        doneCount: pTasks.filter((t) => t.done).length,
      };
    }),
  );
});

router.get("/projects/:id", async (req, res) => {
  const { organizationId } = getOrg(req);
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) { res.status(400).json({ error: "Invalid id parameter" }); return; }
  const [project] = await db
    .select()
    .from(projectsTable)
    .where(and(eq(projectsTable.id, id), eq(projectsTable.organizationId, organizationId)));
  if (!project) { res.status(404).json({ error: "Project not found" }); return; }
  const tasks = await db
    .select()
    .from(tasksTable)
    .where(and(eq(tasksTable.projectId, id), eq(tasksTable.organizationId, organizationId)))
    .orderBy(tasksTable.id);
  res.json({
    id: project.id,
    name: project.name,
    description: project.description,
    status: project.status,
    owner: project.owner,
    dueDate: project.dueDate ?? null,
    tasks: tasks.map(serializeTask),
  });
});

router.post("/projects", async (req, res) => {
  const { organizationId } = getOrg(req);
  const body = CreateProjectBody.parse(req.body);
  const [row] = await db
    .insert(projectsTable)
    .values({ ...body, organizationId })
    .returning();
  res.status(201).json({
    ...row!,
    dueDate: row!.dueDate ?? null,
    taskCount: 0,
    doneCount: 0,
  });
});

router.patch("/projects/:id", async (req, res) => {
  const { organizationId } = getOrg(req);
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) { res.status(400).json({ error: "Invalid id parameter" }); return; }
  const body = UpdateProjectBody.parse(req.body);
  const [row] = await db
    .update(projectsTable)
    .set(body)
    .where(and(eq(projectsTable.id, id), eq(projectsTable.organizationId, organizationId)))
    .returning();
  if (!row) { res.status(404).json({ error: "Project not found" }); return; }
  const tasks = await db
    .select()
    .from(tasksTable)
    .where(and(eq(tasksTable.projectId, id), eq(tasksTable.organizationId, organizationId)));
  res.json({
    ...row,
    dueDate: row.dueDate ?? null,
    taskCount: tasks.length,
    doneCount: tasks.filter((t) => t.done).length,
  });
});

router.delete("/projects/:id", async (req, res) => {
  const { organizationId } = getOrg(req);
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) { res.status(400).json({ error: "Invalid id parameter" }); return; }
  const [row] = await db
    .delete(projectsTable)
    .where(and(eq(projectsTable.id, id), eq(projectsTable.organizationId, organizationId)))
    .returning();
  if (!row) { res.status(404).json({ error: "Project not found" }); return; }
  res.status(204).end();
});

router.post("/projects/:id/tasks", async (req, res) => {
  const { organizationId } = getOrg(req);
  const projectId = Number(req.params.id);
  if (!Number.isInteger(projectId)) { res.status(400).json({ error: "Invalid id parameter" }); return; }
  const [project] = await db
    .select()
    .from(projectsTable)
    .where(and(eq(projectsTable.id, projectId), eq(projectsTable.organizationId, organizationId)));
  if (!project) { res.status(404).json({ error: "Project not found" }); return; }
  const body = CreateTaskBody.parse(req.body);
  const [row] = await db
    .insert(tasksTable)
    .values({ ...body, projectId, organizationId })
    .returning();
  res.status(201).json(serializeTask(row!));
});

export default router;
