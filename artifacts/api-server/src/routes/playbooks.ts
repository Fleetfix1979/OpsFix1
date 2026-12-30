import { Router, type IRouter } from "express";
import { db, playbooksTable, type Playbook } from "@workspace/db";
import { eq, and, desc } from "drizzle-orm";
import { CreatePlaybookBody, UpdatePlaybookBody } from "@workspace/api-zod";
import { getOrg } from "../middlewares/tenancy";
import { ingestPlaybook, removeArticle } from "../lib/knowledgeIngest";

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
    approved: p.approved,
    knowledgeArticleId: p.knowledgeArticleId ?? null,
    updatedAt: p.updatedAt.toISOString(),
  };
}

router.get("/playbooks", async (req, res) => {
  const ctx = getOrg(req);
  const rows = await db
    .select()
    .from(playbooksTable)
    .where(
      ctx.role === "owner"
        ? eq(playbooksTable.organizationId, ctx.organizationId)
        : and(
            eq(playbooksTable.organizationId, ctx.organizationId),
            eq(playbooksTable.approved, true),
          ),
    )
    .orderBy(desc(playbooksTable.updatedAt));
  res.json(rows.map(serialize));
});

router.get("/playbooks/:id", async (req, res) => {
  const ctx = getOrg(req);
  const { organizationId } = ctx;
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) { res.status(400).json({ error: "Invalid id parameter" }); return; }
  const [row] = await db
    .select()
    .from(playbooksTable)
    .where(and(eq(playbooksTable.id, id), eq(playbooksTable.organizationId, organizationId)));
  if (!row || (ctx.role !== "owner" && !row.approved)) { res.status(404).json({ error: "Playbook not found" }); return; }
  res.json(serialize(row));
});

router.post("/playbooks", async (req, res) => {
  const ctx = getOrg(req);
  if (ctx.role !== "owner") { res.status(403).json({ error: "Only owners can change playbooks" }); return; }
  const { organizationId } = ctx;
  const body = CreatePlaybookBody.parse(req.body);
  const row = await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(playbooksTable)
      .values({ ...body, approved: true, organizationId, updatedAt: new Date() })
      .returning();
    // Mirror the playbook into the knowledge base so the assistant can cite it.
    const articleId = await ingestPlaybook(tx, organizationId, {
      title: created!.title,
      category: created!.category,
      description: created!.description,
      steps: created!.steps,
      groupKey: created!.groupKey,
      approved: true,
      videoUrl: created!.videoUrl,
    });
    if (articleId !== null) {
      const [linked] = await tx
        .update(playbooksTable)
        .set({ knowledgeArticleId: articleId })
        .where(
          and(
            eq(playbooksTable.id, created!.id),
            eq(playbooksTable.organizationId, organizationId),
          ),
        )
        .returning();
      return linked!;
    }
    return created!;
  });
  res.status(201).json(serialize(row));
});

router.patch("/playbooks/:id", async (req, res) => {
  const ctx = getOrg(req);
  if (ctx.role !== "owner") { res.status(403).json({ error: "Only owners can change playbooks" }); return; }
  const { organizationId } = ctx;
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) { res.status(400).json({ error: "Invalid id parameter" }); return; }
  const body = UpdatePlaybookBody.parse(req.body);
  const row = await db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(playbooksTable)
      .where(and(eq(playbooksTable.id, id), eq(playbooksTable.organizationId, organizationId)));
    if (!existing) return null;
    // Replace the previously ingested article with the updated content.
    if (existing.knowledgeArticleId !== null) {
      await removeArticle(tx, organizationId, existing.knowledgeArticleId);
    }
    const merged = { ...existing, ...body };
    const articleId = await ingestPlaybook(tx, organizationId, {
      title: merged.title,
      category: merged.category,
      description: merged.description,
      steps: merged.steps,
      groupKey: merged.groupKey,
      approved: merged.approved,
      videoUrl: merged.videoUrl,
    });
    const [updated] = await tx
      .update(playbooksTable)
      .set({ ...body, knowledgeArticleId: articleId, updatedAt: new Date() })
      .where(and(eq(playbooksTable.id, id), eq(playbooksTable.organizationId, organizationId)))
      .returning();
    return updated ?? null;
  });
  if (!row) { res.status(404).json({ error: "Playbook not found" }); return; }
  res.json(serialize(row));
});

router.delete("/playbooks/:id", async (req, res) => {
  const ctx = getOrg(req);
  if (ctx.role !== "owner") { res.status(403).json({ error: "Only owners can change playbooks" }); return; }
  const { organizationId } = ctx;
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) { res.status(400).json({ error: "Invalid id parameter" }); return; }
  const deleted = await db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(playbooksTable)
      .where(and(eq(playbooksTable.id, id), eq(playbooksTable.organizationId, organizationId)));
    if (!existing) return false;
    if (existing.knowledgeArticleId !== null) {
      await removeArticle(tx, organizationId, existing.knowledgeArticleId);
    }
    await tx
      .delete(playbooksTable)
      .where(and(eq(playbooksTable.id, id), eq(playbooksTable.organizationId, organizationId)));
    return true;
  });
  if (!deleted) { res.status(404).json({ error: "Playbook not found" }); return; }
  res.status(204).end();
});

export default router;
