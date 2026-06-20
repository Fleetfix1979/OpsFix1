import { Router, type IRouter } from "express";
import {
  db,
  knowledgeArticlesTable,
  type KnowledgeArticle,
} from "@workspace/db";
import { eq, asc } from "drizzle-orm";

const router: IRouter = Router();

function serializeSummary(a: KnowledgeArticle) {
  return {
    id: a.id,
    title: a.title,
    source: a.source,
    category: a.category,
    groupKey: a.groupKey ?? null,
    summary: a.summary,
    updatedAt: a.updatedAt.toISOString(),
  };
}

function serializeFull(a: KnowledgeArticle) {
  return { ...serializeSummary(a), body: a.body };
}

router.get("/knowledge", async (_req, res) => {
  const rows = await db
    .select()
    .from(knowledgeArticlesTable)
    .orderBy(asc(knowledgeArticlesTable.title));
  res.json(rows.map(serializeSummary));
});

router.get("/knowledge/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: "Invalid id parameter" });
    return;
  }
  const [row] = await db
    .select()
    .from(knowledgeArticlesTable)
    .where(eq(knowledgeArticlesTable.id, id));
  if (!row) {
    res.status(404).json({ error: "Knowledge article not found" });
    return;
  }
  res.json(serializeFull(row));
});

export default router;
