import { createHash } from "node:crypto";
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

// Flicker containment (Dec 10, 2026): knowledge list/detail responses
// previously carried no Cache-Control at all, and Express's default weak
// ETag let browsers and the edge revalidate a previously captured —
// possibly wrong — body into 304 Not Modified responses indefinitely.
// Knowledge reads are now uncacheable: no-store, no ETag to revalidate
// against, and conditional request headers are dropped for this router,
// so a read always returns the current record with a 200.
router.use("/knowledge", (req, res, next) => {
  res.setHeader("Cache-Control", "private, no-store");
  delete req.headers["if-none-match"];
  delete req.headers["if-modified-since"];
  // Express generates the ETag inside res.send(), after middleware runs,
  // so strip it at the last moment before the headers are written.
  const writeHead = res.writeHead.bind(res);
  res.writeHead = ((...args: Parameters<typeof res.writeHead>) => {
    res.removeHeader("ETag");
    return writeHead(...args);
  }) as typeof res.writeHead;
  next();
});

let cachedDbFingerprint: string | undefined;

// sha256 fingerprint of the connected database (host + port + database
// name only — never the URL, username, or password), so serve logs can
// show which database answered without logging any credential material.
function databaseFingerprint(): string {
  if (cachedDbFingerprint !== undefined) return cachedDbFingerprint;
  const raw = process.env.DATABASE_URL;
  if (!raw) {
    cachedDbFingerprint = "unset";
    return cachedDbFingerprint;
  }
  try {
    const url = new URL(raw);
    cachedDbFingerprint = createHash("sha256")
      .update(`${url.hostname}:${url.port}/${url.pathname.replace(/^\//, "")}`)
      .digest("hex")
      .slice(0, 16);
  } catch {
    cachedDbFingerprint = "unparseable";
  }
  return cachedDbFingerprint;
}

function serializeSummary(a: KnowledgeArticle) {
  return {
    id: a.id,
    title: a.title,
    source: a.source,
    category: a.category,
    groupKey: a.groupKey ?? null,
    approved: a.approved,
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
      approved: true,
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
  const served = serializeFull(row);
  // Flicker containment (Dec 10, 2026), log-only: record exactly what was
  // served — the requested id, the record's id and title, a sha256 of the
  // served payload, and a fingerprint of the connected database — so a
  // wrong-serve event can be attributed to an instance/database from the
  // logs. This never changes the response.
  req.log?.info(
    {
      event: "knowledge.served",
      requestedId: id,
      articleId: row.id,
      title: row.title,
      contentSha256: createHash("sha256")
        .update(JSON.stringify(served))
        .digest("hex"),
      dbFingerprint: databaseFingerprint(),
    },
    "Knowledge article served",
  );
  res.json(served);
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
