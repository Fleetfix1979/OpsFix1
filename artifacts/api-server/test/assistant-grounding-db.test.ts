import assert from "node:assert/strict";
import test from "node:test";
import express, { type Request } from "express";
import type { AddressInfo } from "node:net";
import { and, eq, sql } from "drizzle-orm";

test("grounding route recovers, isolates history, logs evidence and never caches misses", { timeout: 60_000 }, async () => {
  const { db, pool, organizationsTable, knowledgeArticlesTable, assistantAnswerCacheTable } = await import("@workspace/db");
  const { openai } = await import("@workspace/integrations-openai-ai-server");
  const { default: router } = await import("../src/routes/assistant");
  const { loadAssistantSession, saveAssistantTurn, answerCacheKey, cacheAssistantAnswer } = await import("../src/lib/assistantSession");
  const { withConversation } = await import("../src/lib/assistantGeneration");
  const { GROUNDING_VERSION } = await import("../src/lib/assistantGrounding");
  const [organization] = await db.insert(organizationsTable).values({ name: "Grounding recovery regression" }).returning();
  assert.ok(organization);
  const ctx = { organizationId: organization.id, organization, userId: 87001, name: "Test",
    email: "grounding@example.invalid", clerkUserId: "grounding-test", role: "owner", groupKey: null };
  const originalChat = openai.chat.completions.create;
  const originalWeb = openai.responses.create;
  const attempts: any[] = [];
  const logs: any[] = [];
  let mode = "sentinel";
  let webPrompt = "";
  let server: ReturnType<typeof express.application.listen> | undefined;
  try {
    const [article] = await db.insert(knowledgeArticlesTable).values({
      organizationId: organization.id, title: "Time sheet", source: "Playbook", category: "Operations",
      summary: "Complete your time sheet.", body: "Complete your time sheet in HireFix.\n11. SEARCH TERMS — how do i complete my time sheet",
    }).returning();
    assert.ok(article);
    openai.chat.completions.create = (async (input: any) => {
      attempts.push(input);
      const answer = mode === "retry" && input.reasoning_effort === "medium"
        ? "Complete your time sheet in HireFix [1]." : "NOT_COVERED";
      if (input.stream) return (async function* () {
        yield { choices: [{ delta: { content: answer } }] };
      })();
      return { choices: [{ message: { content: answer } }] };
    }) as typeof originalChat;
    openai.responses.create = (async (input: any) => {
      webPrompt = JSON.stringify(input);
      return { output_text: "No matching company standard was found. General guidance only.", output: [] };
    }) as typeof originalWeb;
    const app = express();
    app.use(express.json(), (req, _res, next) => {
      (req as Request).orgContext = ctx;
      (req as any).log = { info: (e: any) => logs.push(e), warn() {}, error() {} };
      next();
    });
    app.use(router);
    server = app.listen(0, "127.0.0.1");
    await new Promise<void>(resolve => server!.once("listening", resolve));
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const ask = async (question: string, streaming = false) => {
      const response = await fetch(`${base}/assistant/ask`, {
        method: "POST", headers: { "content-type": "application/json",
          accept: streaming ? "text/event-stream" : "application/json" },
        body: JSON.stringify({ question, groupKey: null }),
      });
      assert.equal(response.status, 200);
      if (!streaming) return response.json();
      const frames = (await response.text()).trim().split("\n\n").map(frame => JSON.parse(frame.slice(6)));
      assert.ok(!JSON.stringify(frames).includes("NOT_COVERED"), "unvalidated text must remain private");
      return frames.find(frame => frame.type === "done")!.result;
    };
    const session = await loadAssistantSession(ctx);
    const prior = { question: "Unrelated company secret", result: {
      answer: "PRIOR_COMPANY_PROCEDURE must not leak.", citations: [], attachments: [],
    } };
    await saveAssistantTurn(ctx, session.key, session.version, prior);
    const q = "how do i complete my time sheet";
    const excerpt = await ask(q, true);
    assert.equal(excerpt.aiAssisted, undefined);
    assert.match(excerpt.answer, /verbatim source excerpt/);
    assert.ok(excerpt.answer.endsWith(article.body));
    assert.equal(excerpt.citations[0].articleId, article.id);
    assert.equal(attempts.length, 2);
    assert.deepEqual(attempts.map(a => a.reasoning_effort), ["minimal", "medium"]);
    assert.ok(attempts.every(a => a.messages.length === 2 && !JSON.stringify(a).includes("PRIOR_COMPANY_PROCEDURE")));
    const cached = await ask(q, true);
    assert.equal(cached.answer, excerpt.answer);
    assert.equal(attempts.length, 2, "cached validated excerpt skips model generation");
    const lastEvidence = logs.filter(l => l.groundingVersion === GROUNDING_VERSION && "cacheHit" in l).at(-1);
    assert.equal(lastEvidence.cacheHit, true);
    assert.equal(lastEvidence.sources[0].articleId, article.id);
    assert.equal(lastEvidence.sources[0].fingerprint.length, 64);
    assert.equal(typeof lastEvidence.sources[0].score, "number");
    assert.deepEqual(withConversation([{ role: "system", content: "Rules" }, { role: "user", content: q }], [prior], q)
      .map(m => m.role), ["system", "user"]);
    assert.equal(withConversation([{ role: "system", content: "Rules" }, { role: "user", content: "What about that?" }],
      [prior], "What about that?").length, 4);

    await db.delete(assistantAnswerCacheTable).where(eq(assistantAnswerCacheTable.organizationId, organization.id));
    mode = "retry";
    const recovered = await ask(q);
    assert.equal(recovered.citations[0].articleId, article.id);
    assert.match(recovered.answer, /HireFix/);
    mode = "sentinel";
    const unresolved = await ask("complete time sheet");
    assert.equal(unresolved.aiAssisted, undefined);
    assert.match(unresolved.answer, /verbatim source excerpt/);
    assert.equal(unresolved.citations[0].articleId, article.id);
    assert.ok(logs.some(l => l.groundingMode === "verbatim" && l.fallbackReason === "sentinel:sentinel"));
    const before = attempts.length;
    await ask("complete time sheet");
    assert.equal(attempts.length, before, "validated strong-match excerpts may be cached");
    const general = await ask("astronomy quasars");
    assert.equal(general.aiAssisted, undefined);
    assert.match(general.answer, /^## Not in your Playbook/);
    assert.equal(webPrompt, "");
    assert.deepEqual(general.citations, []);
    assert.ok(!webPrompt.includes("HireFix") && !webPrompt.includes("PRIOR_COMPANY_PROCEDURE"));
    const rows = await db.select().from(assistantAnswerCacheTable)
      .where(eq(assistantAnswerCacheTable.organizationId, organization.id));
    assert.ok(rows.every(r => r.outcome === "grounded"));
    const key = answerCacheKey(ctx, null, q, []);
    assert.notEqual(key, answerCacheKey(ctx, null, q, [], { sources: ["changed"] }));
    assert.notEqual(key, answerCacheKey(ctx, null, q, [], { streaming: true }));
    assert.notEqual(key, answerCacheKey(ctx, null, q, [], { corpusVersion: "changed" }));
    await cacheAssistantAnswer(ctx, "negative-must-not-cache", session.version, general, "web");
    assert.equal((await db.select().from(assistantAnswerCacheTable).where(and(
      eq(assistantAnswerCacheTable.organizationId, organization.id),
      eq(assistantAnswerCacheTable.key, "negative-must-not-cache"),
    ))).length, 0);
    // Ensure all queued usage inserts have completed before cleanup.
    await new Promise(resolve => setTimeout(resolve, 50));
    await db.execute(sql`select 1`);
  } finally {
    openai.chat.completions.create = originalChat;
    openai.responses.create = originalWeb;
    if (server) await new Promise<void>(resolve => server!.close(() => resolve()));
    await db.delete(organizationsTable).where(eq(organizationsTable.id, organization.id));
    await pool.end();
  }
});
