import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import express, { type Request } from "express";
import { eq, sql } from "drizzle-orm";

// Explicitly opt in: this test makes real model calls. All writes are confined
// to the runner's disposable database, never development/production articles.
test("live development grounding: fresh/cache x empty/populated history and RoadSync", {
  skip: process.env.RUN_ASSISTANT_GROUNDING_LIVE !== "1", timeout: 300_000,
}, async () => {
  const { db, pool, organizationsTable, knowledgeArticlesTable,
    assistantAnswerCacheTable, assistantConversationsTable } = await import("@workspace/db");
  const identity = await db.execute(sql`select current_database() AS name`);
  assert.match(String(identity.rows[0]?.name), /^opsfix_test_/, "requires a disposable development test database");
  const fixtures = JSON.parse(await readFile(new URL("../../../.local/assistant-grounding-fixtures.json", import.meta.url), "utf8")) as
    Array<{ id: number; title: string; source: string; category: string; summary: string; body: string }>;
  assert.deepEqual(fixtures.map(f => f.id).sort(), [341, 342]);
  const { default: router } = await import("../src/routes/assistant");
  const { loadAssistantSession, saveAssistantTurn } = await import("../src/lib/assistantSession");
  const [organization] = await db.insert(organizationsTable).values({ name: "Isolated live grounding verification" }).returning();
  assert.ok(organization);
  const ctx = { organizationId: organization.id, organization, userId: 88001, name: "Tester",
    email: "grounding-live@example.invalid", clerkUserId: "grounding-live", role: "owner", groupKey: null };
  const evidence: any[] = [];
  let server: ReturnType<typeof express.application.listen> | undefined;
  try {
    await db.insert(knowledgeArticlesTable).values(fixtures.map(f => ({ ...f, organizationId: organization.id })));
    const app = express();
    app.use(express.json(), (req, _res, next) => {
      (req as Request).orgContext = ctx;
      (req as any).log = { info: (e: any) => evidence.push(e), warn() {}, error: (e: any) => evidence.push({ error: true }) };
      next();
    });
    app.use(router);
    server = app.listen(0, "127.0.0.1");
    await new Promise<void>(resolve => server!.once("listening", resolve));
    const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/assistant/ask`;
    const clearHistory = () => db.delete(assistantConversationsTable).where(eq(assistantConversationsTable.organizationId, organization.id));
    const clearCache = () => db.delete(assistantAnswerCacheTable).where(eq(assistantAnswerCacheTable.organizationId, organization.id));
    const ask = async (label: string, question: string, expectedId: number, hit: boolean, streaming = true) => {
      const start = evidence.length;
      const response = await fetch(url, { method: "POST", headers: {
        "content-type": "application/json", accept: streaming ? "text/event-stream" : "application/json",
      }, body: JSON.stringify({ question, groupKey: null }) });
      assert.equal(response.status, 200);
      const result = streaming
        ? (await response.text()).trim().split("\n\n").map(f => JSON.parse(f.slice(6))).find(f => f.type === "done")?.result
        : await response.json();
      assert.ok(result);
      assert.notEqual(result.aiAssisted, true);
      assert.ok(result.citations.some((c: { articleId: number }) => c.articleId === expectedId));
      const decision = evidence.slice(start).find(e => "cacheHit" in e);
      assert.equal(decision?.cacheHit, hit);
      console.log(JSON.stringify({ label, badge: "Playbook (aiAssisted=false/omitted)", citations: result.citations.map((c: any) => c.articleId),
        cacheHit: decision.cacheHit, groundingMode: decision.groundingMode, fallbackReason: decision.fallbackReason }));
      return result;
    };
    const q = "how do i complete my time sheet";
    await ask("empty history / fresh / SSE", q, 342, false);
    await clearHistory();
    await ask("empty history / cache / SSE", q, 342, true);
    await clearHistory();
    const session = await loadAssistantSession(ctx);
    await saveAssistantTurn(ctx, session.key, session.version, { question: "Unrelated prior topic",
      result: { answer: "Unrelated prior discussion.", citations: [], attachments: [] } });
    await clearCache();
    await ask("populated history / fresh / SSE", q, 342, false);
    await ask("populated history / cache / SSE", q, 342, true);
    await clearCache();
    await ask("populated history / second fresh / SSE", q, 342, false);
    await ask("populated history / second cache / SSE", q, 342, true);
    const road = "How do I send a RoadSync payment request?";
    await ask("RoadSync control / fresh / SSE", road, 341, false);
    await ask("RoadSync control / cache / SSE", road, 341, true);
    await ask("time sheet / fresh / JSON", q, 342, false, false);
    await ask("time sheet / cache / JSON", q, 342, true, false);
  } finally {
    if (server) await new Promise<void>(resolve => server!.close(() => resolve()));
    await new Promise(resolve => setTimeout(resolve, 100));
    await db.delete(organizationsTable).where(eq(organizationsTable.id, organization.id));
    await pool.end();
  }
});
