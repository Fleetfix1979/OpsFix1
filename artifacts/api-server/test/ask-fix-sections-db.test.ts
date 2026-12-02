import assert from "node:assert/strict";
import test from "node:test";
import express, { type Request } from "express";
import type { AddressInfo } from "node:net";
import { eq, and } from "drizzle-orm";

test("section ranking, binding grounded recovery, logged misses and unchanged sources", { timeout: 120_000 }, async () => {
  const { db, pool, organizationsTable, knowledgeArticlesTable, knowledgeChunksTable,
    knowledgeSearchUnitsTable, assistantQueriesTable, assistantAnswerCacheTable } = await import("@workspace/db");
  const { retrieveAssistantDocuments } = await import("../src/lib/assistantSearch");
  const { searchKnowledgeArticles } = await import("../src/lib/knowledgeSearch");
  const { strongestMatch } = await import("../src/lib/assistantGrounding");
  const { openai } = await import("@workspace/integrations-openai-ai-server");
  const { default: router } = await import("../src/routes/assistant");
  const [org, other] = await db.insert(organizationsTable).values([
    { name: "Ask Fix sections" }, { name: "Foreign sections" },
  ]).returning();
  assert.ok(org && other);
  const ctx = { organizationId: org.id, organization: org, userId: 97001,
    name: "Regression Tester", email: "tester@example.invalid", clerkUserId: "test",
    role: "owner", groupKey: null };
  const chat = openai.chat.completions.create;
  const web = openai.responses.create;
  let server: ReturnType<typeof express.application.listen> | undefined;
  let calls = 0;
  let webCalls = 0;
  let mode = "sentinel";
  try {
    const [parts, script, hidden] = await db.insert(knowledgeArticlesTable).values([
      { organizationId: org.id, title: "Operations FAQ", source: "Playbook",
        body: `${"## Unrelated procedure\nKeep records.\n\n".repeat(80)}## What is the employee markup on parts bought from O'Bryan?\n\n35%.\n\n## Warranty\nDocument returns.` },
      { organizationId: org.id, title: "Phone conversations", source: "Playbook",
        body: "## Caller keeps asking for a price and won't come in — what script do I use?\n\nSay: Bring the vehicle in so we can inspect it and provide an accurate estimate." },
      { organizationId: org.id, title: "Leadership privateterm", groupKey: "leadership", body: "## Confidentialprivateterm\nSecret." },
      { organizationId: other.id, title: "Foreign employee markup", body: "## Employee markup on parts\n99%." },
      ...Array.from({ length: 85 }, (_, i) => ({ organizationId: org.id,
        title: `Distractor ${i}`, body: "Order parts for service. An employee answers the phone. Document the asking price.".repeat(i === 0 ? 2500 : 1) })),
    ]).returning();
    assert.ok(parts && script && hidden);
    await db.insert(knowledgeChunksTable).values({
      organizationId: org.id, articleId: parts.id, heading: "Original retained chunk", content: parts.body,
    });
    const snapshot = await db.select().from(knowledgeArticlesTable).where(eq(knowledgeArticlesTable.organizationId, org.id));
    const chunkSnapshot = await db.select().from(knowledgeChunksTable).where(eq(knowledgeChunksTable.organizationId, org.id));
    const q = "what is the employee parts markup";
    for (const query of [q, "employee markup on parts", "employee markpu on parts"]) {
      const knowledge = await searchKnowledgeArticles(ctx, query);
      assert.equal(knowledge.articles[0]?.id, parts.id, query);
      const ask = await retrieveAssistantDocuments(ctx, query);
      assert.equal(ask.chunks[0]?.articleId, parts.id, query);
      assert.match(ask.chunks[0]!.heading, /employee markup/);
      assert.match(ask.chunks[0]!.content, /35%/);
      assert.equal(strongestMatch(query, ask.chunks)?.source.articleId, parts.id);
    }
    const caller = "caller keeps asking for a price and wont come in what script do I use";
    assert.equal((await searchKnowledgeArticles(ctx, caller)).articles[0]?.id, script.id);
    assert.equal((await retrieveAssistantDocuments(ctx, caller)).chunks[0]?.articleId, script.id);
    assert.ok((await searchKnowledgeArticles(ctx, "35")).articles.some(a => a.id === parts.id));
    const employee = { ...ctx, role: "employee", groupKey: "technicians" };
    assert.equal((await searchKnowledgeArticles(employee, "confidentialprivateterm")).articles.length, 0);
    assert.equal((await retrieveAssistantDocuments(employee, "confidentialprivateterm")).chunks.length, 0);
    const units = await db.select().from(knowledgeSearchUnitsTable)
      .where(and(eq(knowledgeSearchUnitsTable.organizationId, org.id), eq(knowledgeSearchUnitsTable.articleId, parts.id)));
    assert.ok(units.some(u => u.ordinal === 0) && units.length > 2);
    await Promise.all([searchKnowledgeArticles(ctx, q), retrieveAssistantDocuments(ctx, q)]);
    assert.equal((await db.select().from(knowledgeSearchUnitsTable)
      .where(and(eq(knowledgeSearchUnitsTable.organizationId, org.id), eq(knowledgeSearchUnitsTable.articleId, parts.id)))).length, units.length);
    assert.deepEqual(await db.select().from(knowledgeArticlesTable).where(eq(knowledgeArticlesTable.organizationId, org.id)), snapshot);
    assert.deepEqual(await db.select().from(knowledgeChunksTable).where(eq(knowledgeChunksTable.organizationId, org.id)), chunkSnapshot);

    openai.chat.completions.create = (async (input: any) => {
      calls++;
      if (mode === "error") throw new Error("provider failure");
      const answer = mode === "cited-negative" ? "No documented company standard [1]." : "NOT_COVERED";
      if (input.stream) return (async function* () { yield { choices: [{ delta: { content: answer } }] }; })();
      return { choices: [{ message: { content: answer } }] };
    }) as typeof chat;
    openai.responses.create = (async () => { webCalls++; throw new Error("web must not be called"); }) as typeof web;
    const logs: any[] = [];
    const app = express();
    app.use(express.json(), (req, _res, next) => {
      (req as Request).orgContext = ctx;
      (req as any).log = { info: (data: unknown) => logs.push(data), warn() {}, error() {} };
      next();
    }, router);
    server = app.listen(0, "127.0.0.1");
    await new Promise<void>(resolve => server!.once("listening", resolve));
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const ask = async (question: string, stream = false) => {
      const response = await fetch(`${base}/assistant/ask`, { method: "POST",
        headers: { "content-type": "application/json", accept: stream ? "text/event-stream" : "application/json" },
        body: JSON.stringify({ question }) });
      assert.equal(response.status, 200);
      if (!stream) return response.json();
      const frames = (await response.text()).trim().split("\n\n").map(f => JSON.parse(f.slice(6)));
      assert.ok(!frames.some(f => f.type === "delta" && /NOT_COVERED|No documented/.test(f.text)));
      return frames.find(f => f.type === "done").result;
    };
    for (const failure of ["sentinel", "cited-negative", "error"]) {
      mode = failure;
      const result = await ask(`${q} ${failure === "sentinel" ? "" : "?"}`, failure !== "cited-negative");
      assert.match(result.answer, /35%/);
      assert.equal(result.citations[0]?.articleId, parts.id);
      assert.equal(result.aiAssisted, undefined);
      // Force the next failure case through generation rather than cache.
      await db.delete(assistantAnswerCacheTable).where(eq(assistantAnswerCacheTable.organizationId, org.id));
    }
    const beforeMiss = calls;
    const miss = "quasarzz nebularzz";
    for (let i = 0; i < 2; i++) {
      const result = await ask(miss, i === 1);
      assert.match(result.answer, /^## Not in your Playbook\n\nYour question has been logged for the owner/);
      assert.deepEqual(result.citations, []);
      assert.equal(result.webSources, undefined);
      assert.equal(result.aiAssisted, undefined);
    }
    assert.equal(calls, beforeMiss, "zero match never reaches a model");
    assert.equal(webCalls, 0);
    const misses = await db.select().from(assistantQueriesTable).where(and(
      eq(assistantQueriesTable.organizationId, org.id), eq(assistantQueriesTable.outcome, "not_in_playbook")));
    assert.equal(misses.length, 2);
    assert.ok(misses.every(m => m.question === miss && m.userId === ctx.userId && m.userName === ctx.name && m.createdAt instanceof Date && !m.cacheHit));
    assert.equal((await db.select().from(assistantAnswerCacheTable)
      .where(eq(assistantAnswerCacheTable.organizationId, org.id))).length, 0);
    const usage = await (await fetch(`${base}/assistant/usage`)).json();
    assert.equal(usage.recent.length, 2);
    assert.ok(usage.recent.every((m: any) => m.question === miss && m.userName === ctx.name));
    assert.ok(logs.some(l => l.sources?.some((s: any) => s.articleId === parts.id && s.score > 0)));
  } finally {
    openai.chat.completions.create = chat;
    openai.responses.create = web;
    if (server) await new Promise<void>(resolve => server!.close(() => resolve()));
    await db.delete(organizationsTable).where(eq(organizationsTable.id, org.id));
    await db.delete(organizationsTable).where(eq(organizationsTable.id, other.id));
    await pool.end();
  }
});
