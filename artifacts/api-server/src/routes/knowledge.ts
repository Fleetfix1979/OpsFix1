import { Router, type IRouter } from "express";
import {
  db,
  knowledgeArticlesTable,
  type KnowledgeArticle,
} from "@workspace/db";
import { eq, and, asc } from "drizzle-orm";
import { CreateKnowledgeBody, SearchKnowledgeQueryParams, SearchKnowledgeResponse, UpdateKnowledgeBody } from "@workspace/api-zod";
import { searchKnowledgeArticles } from "../lib/knowledgeSearch";
import { getOrg, type OrgContext } from "../middlewares/tenancy";
import {
  ingestArticle,
  removeArticle,
  updateArticle,
} from "../lib/knowledgeIngest";
import {
  findVisibleKnowledgeArticle,
  knowledgeScopeFilter,
  visibleKnowledgeArticles,
} from "../lib/knowledgeAccess";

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
  const ctx: OrgContext = getOrg(req);
  const rows = await db
    .select()
    .from(knowledgeArticlesTable)
    .where(
      and(
        eq(knowledgeArticlesTable.organizationId, ctx.organizationId),
        knowledgeScopeFilter(ctx),
      ),
    )
    .orderBy(asc(knowledgeArticlesTable.title));
  res.json(visibleKnowledgeArticles(ctx, rows).map(serializeSummary));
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

router.get("/knowledge/search", async (req, res): Promise<void> => {
  if (typeof req.query.q !== "string" || !req.query.q.trim() ||
    (req.query.category !== undefined && typeof req.query.category !== "string")) {
    res.status(400).json({ error: "Enter a single search term and optional category" });
    return;
  }
  const { q, category } = SearchKnowledgeQueryParams.parse(req.query);
  const result = await searchKnowledgeArticles(getOrg(req), q.trim(), category);
  res.setHeader("Cache-Control", "no-store");
  res.json(SearchKnowledgeResponse.parse(result));
});

router.get("/knowledge/:id", async (req, res) => {
  const ctx: OrgContext = getOrg(req);
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: "Invalid id parameter" });
    return;
  }
  const rows = await db
    .select()
    .from(knowledgeArticlesTable)
    .where(
      and(
        eq(knowledgeArticlesTable.id, id),
        eq(knowledgeArticlesTable.organizationId, ctx.organizationId),
        knowledgeScopeFilter(ctx),
      ),
    );
  const row = findVisibleKnowledgeArticle(ctx, rows);
  if (!row) {
    res.status(404).json({ error: "Knowledge article not found" });
    return;
  }
  res.json(serializeFull(row));
});

router.patch("/knowledge/:id", async (req, res) => {
  const ctx = getOrg(req);
  if (ctx.role !== "owner") {
    res.status(403).json({ error: "Only owners can edit knowledge articles" });
    return;
  }
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: "Invalid id parameter" });
    return;
  }
  const body = UpdateKnowledgeBody.parse(req.body);
  const [existing] = await db
    .select()
    .from(knowledgeArticlesTable)
    .where(
      and(
        eq(knowledgeArticlesTable.id, id),
        eq(knowledgeArticlesTable.organizationId, ctx.organizationId),
      ),
    );
  if (!existing) {
    res.status(404).json({ error: "Knowledge article not found" });
    return;
  }
  await db.transaction(async (tx) =>
    updateArticle(tx, ctx.organizationId, id, {
      ...(body.title !== undefined ? { title: body.title.trim() } : {}),
      ...(body.category !== undefined ? { category: body.category.trim() } : {}),
      ...(body.groupKey !== undefined
        ? { groupKey: body.groupKey?.trim() ? body.groupKey.trim() : null }
        : {}),
      ...(body.summary !== undefined ? { summary: body.summary.trim() } : {}),
      ...(body.body !== undefined ? { body: body.body } : {}),
    }),
  );
  const [row] = await db
    .select()
    .from(knowledgeArticlesTable)
    .where(
      and(
        eq(knowledgeArticlesTable.id, id),
        eq(knowledgeArticlesTable.organizationId, ctx.organizationId),
      ),
    );
  res.json(serializeFull(row!));
});

router.delete("/knowledge/:id", async (req, res) => {
  const ctx = getOrg(req);
  if (ctx.role !== "owner") {
    res.status(403).json({ error: "Only owners can delete knowledge articles" });
    return;
  }
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: "Invalid id parameter" });
    return;
  }
  const [existing] = await db
    .select()
    .from(knowledgeArticlesTable)
    .where(
      and(
        eq(knowledgeArticlesTable.id, id),
        eq(knowledgeArticlesTable.organizationId, ctx.organizationId),
      ),
    );
  if (!existing) {
    res.status(404).json({ error: "Knowledge article not found" });
    return;
  }
  await db.transaction(async (tx) =>
    removeArticle(tx, ctx.organizationId, id),
  );
  res.status(204).end();
});

export default router;
