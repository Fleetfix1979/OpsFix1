import { Router, type IRouter } from "express";
import {
  db,
  knowledgeArticlesTable,
  type KnowledgeArticle,
} from "@workspace/db";
import { eq, and, asc } from "drizzle-orm";
import { CreateKnowledgeBody } from "@workspace/api-zod";
import { getOrg } from "../middlewares/tenancy";
import { ingestArticle } from "../lib/knowledgeIngest";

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

router.get("/knowledge", async (req, res) => {
  const { organizationId } = getOrg(req);
  const rows = await db
    .select()
    .from(knowledgeArticlesTable)
    .where(eq(knowledgeArticlesTable.organizationId, organizationId))
    .orderBy(asc(knowledgeArticlesTable.title));
  res.json(rows.map(serializeSummary));
});

router.post("/knowledge", async (req, res) => {
  const ctx = getOrg(req);
  if (ctx.role !== "owner") {
    res.status(403).json({ error: "Only owners can add knowledge articles" });
    return;
  }
  const body = CreateKnowledgeBody.parse(req.body);
  const groupKey = body.groupKey?.trim() ? body.groupKey.trim() : null;
  const articleId = await db.transaction(async (tx) =>
    ingestArticle(tx, ctx.organizationId, {
      title: body.title.trim(),
      source: "Standard",
      category: body.category.trim(),
      groupKey,
      summary: body.summary.trim(),
      body: body.body,
    }),
  );
  if (!articleId) {
    res.status(500).json({ error: "Failed to create knowledge article" });
    return;
  }
  const [row] = await db
    .select()
    .from(knowledgeArticlesTable)
    .where(
      and(
        eq(knowledgeArticlesTable.id, articleId),
        eq(knowledgeArticlesTable.organizationId, ctx.organizationId),
      ),
    );
  res.status(201).json(serializeFull(row!));
});

router.get("/knowledge/:id", async (req, res) => {
  const { organizationId } = getOrg(req);
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: "Invalid id parameter" });
    return;
  }
  const [row] = await db
    .select()
    .from(knowledgeArticlesTable)
    .where(
      and(
        eq(knowledgeArticlesTable.id, id),
        eq(knowledgeArticlesTable.organizationId, organizationId),
      ),
    );
  if (!row) {
    res.status(404).json({ error: "Knowledge article not found" });
    return;
  }
  res.json(serializeFull(row));
});

export default router;
