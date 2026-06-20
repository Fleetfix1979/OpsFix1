import { Router, type IRouter } from "express";
import { db, playbooksTable, type Playbook } from "@workspace/db";
import { eq, and, desc } from "drizzle-orm";
import { CreatePlaybookBody, UpdatePlaybookBody } from "@workspace/api-zod";
import { getOrg } from "../middlewares/tenancy";

const router: IRouter = Router();

function serialize(p: Playbook) {
  return {
    id: p.id,
    title: p.title,
    category: p.category,
    description: p.description,
    steps: p.steps,
    owner: p.owner,
    videoUrl: p.videoUrl ?? null,
    groupKey: p.groupKey ?? null,
    updatedAt: p.updatedAt.toISOString(),
  };
}

router.get("/playbooks", async (req, res) => {
  const { organizationId } = getOrg(req);
  const rows = await db
    .select()
    .from(playbooksTable)
    .where(eq(playbooksTable.organizationId, organizationId))
    .orderBy(desc(playbooksTable.updatedAt));
  res.json(rows.map(serialize));
});

router.get("/playbooks/:id", async (req, res) => {
  const { organizationId } = getOrg(req);
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) { res.status(400).json({ error: "Invalid id parameter" }); return; }
  const [row] = await db
    .select()
    .from(playbooksTable)
    .where(and(eq(playbooksTable.id, id), eq(playbooksTable.organizationId, organizationId)));
  if (!row) { res.status(404).json({ error: "Playbook not found" }); return; }
  res.json(serialize(row));
});

router.post("/playbooks", async (req, res) => {
  const { organizationId } = getOrg(req);
  const body = CreatePlaybookBody.parse(req.body);
  const [row] = await db
    .insert(playbooksTable)
    .values({ ...body, organizationId, updatedAt: new Date() })
    .returning();
  res.status(201).json(serialize(row!));
});

router.patch("/playbooks/:id", async (req, res) => {
  const { organizationId } = getOrg(req);
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) { res.status(400).json({ error: "Invalid id parameter" }); return; }
  const body = UpdatePlaybookBody.parse(req.body);
  const [row] = await db
    .update(playbooksTable)
    .set({ ...body, updatedAt: new Date() })
    .where(and(eq(playbooksTable.id, id), eq(playbooksTable.organizationId, organizationId)))
    .returning();
  if (!row) { res.status(404).json({ error: "Playbook not found" }); return; }
  res.json(serialize(row));
});

router.delete("/playbooks/:id", async (req, res) => {
  const { organizationId } = getOrg(req);
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) { res.status(400).json({ error: "Invalid id parameter" }); return; }
  const [row] = await db
    .delete(playbooksTable)
    .where(and(eq(playbooksTable.id, id), eq(playbooksTable.organizationId, organizationId)))
    .returning();
  if (!row) { res.status(404).json({ error: "Playbook not found" }); return; }
  res.status(204).end();
});

export default router;
