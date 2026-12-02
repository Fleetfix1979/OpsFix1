import assert from "node:assert/strict";
import test from "node:test";
import express, { type Request } from "express";
import type { AddressInfo } from "node:net";
import { eq } from "drizzle-orm";

test("indexed top-six retrieval, scoped cache, persistence, streaming and usage", { timeout: 60_000 }, async () => {
  const {
    db, pool, organizationsTable, knowledgeArticlesTable, knowledgeChunksTable,
    assistantQueriesTable,
  } = await import("@workspace/db");
  const { searchAssistantDocuments, assistantCorpusVersion } = await import("../src/lib/assistantSearch");
  const { answerCacheKey, cacheAssistantAnswer, getCachedAnswer, loadAssistantSession, saveAssistantTurn } = await import("../src/lib/assistantSession");
  const { withConversation, assistantReasoningEffort } = await import("../src/lib/assistantGeneration");
  assert.equal(assistantReasoningEffort("What are the board time rules for inspections?"), "minimal");
  assert.equal(assistantReasoningEffort("Does that count as approval?"), "low");
  assert.equal(assistantReasoningEffort("Does a board move count as customer approval?"), "low");
  const { openai } = await import("@workspace/integrations-openai-ai-server");
  const { default: router } = await import("../src/routes/assistant");
  const marker = `speed-${Date.now()}`;
  const [org, foreign] = await db.insert(organizationsTable).values([
    { name: marker, domain: null, accessStatus: "trialing" },
    { name: `${marker}-foreign`, domain: null, accessStatus: "trialing" },
  ]).returning();
  assert.ok(org && foreign);
  const ctx = {
    organizationId: org.id, userId: 81001, name: "Alex", email: "test@example.invalid",
    clerkUserId: marker, role: "member", groupKey: "technicians", organization: org,
  };
  const otherCtx = { ...ctx, userId: 81002 };
  const result = {
    answer: "Record authorization before starting repair [1].",
    citations: [{ articleId: 0, title: "Authorization", heading: "", source: "Standard" }],
    attachments: [],
  };
  let server: ReturnType<typeof express.application.listen> | undefined;
  const originalChat = openai.chat.completions.create;
  const originalResponses = openai.responses.create;
  let generationCount = 0;
  const prompts: Array<Array<{ role: string; content: string }>> = [];
  try {
    const articles = await db.insert(knowledgeArticlesTable).values([
      ...Array.from({ length: 9 }, (_, i) => ({
        organizationId: org.id, title: `Repair authorization ${i}`, source: "Standard",
        summary: "Record customer authorization.", body: `Record customer authorization before repair work. Procedure ${i}.`,
      })),
      { organizationId: org.id, title: "Repair authorization secret", source: "Standard",
        summary: "Restricted.", body: "MANAGEMENT_ONLY_SECRET customer authorization.", groupKey: "management" },
      { organizationId: foreign.id, title: "Repair authorization foreign", source: "Standard",
        summary: "Foreign.", body: "FOREIGN_TENANT_SECRET customer authorization." },
    ]).returning();
    // Publish must see plain-column indexes, not truncated SQL expressions.
    const searchIndexes = await pool.query(`
      SELECT c.relname, i.indexprs IS NULL AS plain_column
      FROM pg_index i JOIN pg_class c ON c.oid = i.indexrelid
      WHERE c.relname IN ('knowledge_fts_idx', 'knowledge_trgm_idx')`);
    assert.equal(searchIndexes.rows.length, 2);
    assert.ok(searchIndexes.rows.every(row => row.plain_column));
    const generated = await pool.query(`
      SELECT search_text,
        search_vector = (
          setweight(to_tsvector('english', title), 'A') ||
          setweight(to_tsvector('english', summary), 'B') ||
          setweight(to_tsvector('english', body), 'C')
        ) AS matches
      FROM knowledge_articles WHERE id = $1`, [articles[0]!.id]);
    assert.equal(generated.rows[0].matches, true);
    assert.match(generated.rows[0].search_text, /customer authorization/);
    await db.insert(knowledgeChunksTable).values(articles.map(a => ({
      organizationId: a.organizationId, articleId: a.id, heading: a.title, content: a.body,
    })));
    const top = await searchAssistantDocuments(ctx, "customer repair authorization");
    assert.equal(top.length, 6);
    assert.ok(top.every(row => !row.content.includes("SECRET")));
    assert.ok(top.every(row => row.groupKey === null));
    const typo = await searchAssistantDocuments(ctx, "authorizaton");
    assert.ok(typo.length > 0, "trigram retrieval recovers a misspelled word");
    result.citations[0]!.articleId = top[0]!.articleId;

    const session = await loadAssistantSession(ctx);
    const key = answerCacheKey(ctx, null, "Customer repair authorization", []);
    assert.notEqual(key, answerCacheKey(ctx, null, "  CUSTOMER   repair authorization ", []),
      "the key covers the literal model input, not just a normalized approximation");
    assert.notEqual(key, answerCacheKey(ctx, "sales", "Customer repair authorization", []));
    assert.notEqual(key, answerCacheKey(otherCtx, null, "Customer repair authorization", []));
    assert.notEqual(key, answerCacheKey({ ...ctx, organizationId: foreign.id }, null, "Customer repair authorization", []));
    assert.equal(key, answerCacheKey(ctx, null, "Customer repair authorization", [{ question: "Unrelated prior topic", result }]),
      "independent repeated questions can reuse completed answers");
    assert.notEqual(answerCacheKey(ctx, null, "What about that?", []),
      answerCacheKey(ctx, null, "What about that?", [{ question: "Prior topic", result }]),
      "follow-up caches must account for their conversation");
    await cacheAssistantAnswer(ctx, key, session.version, result, "grounded");
    assert.ok(await getCachedAnswer(key, session.version));
    for (let i = 0; i < 5; i++) await saveAssistantTurn(ctx, session.key, session.version, { question: `Prior ${i}`, result });
    const restored = await loadAssistantSession(ctx);
    assert.equal(restored.turns.length, 5);
    assert.equal((await loadAssistantSession(otherCtx)).turns.length, 0);
    const messages = withConversation([{ role: "system", content: "Rules" }, { role: "user", content: "Now" }], restored.turns, "What about that?");
    assert.equal(messages.length, 8);
    assert.equal(messages[1]!.content, "Prior 2");
    await db.update(knowledgeArticlesTable).set({
      body: "Updated authorization requirement.", updatedAt: new Date(Date.now() + 1000),
    }).where(eq(knowledgeArticlesTable.id, top[0]!.articleId));
    const refreshed = await pool.query(`
      SELECT search_text, search_vector @@ to_tsquery('english', 'updated') AS matches
      FROM knowledge_articles WHERE id = $1`, [top[0]!.articleId]);
    assert.equal(refreshed.rows[0].matches, true, "edits refresh the stored search vector");
    assert.match(refreshed.rows[0].search_text, /updated authorization requirement/);
    const editedVersion = await assistantCorpusVersion(ctx);
    assert.notEqual(editedVersion, session.version);
    assert.equal(await getCachedAnswer(key, editedVersion), undefined);
    assert.equal((await loadAssistantSession(ctx)).turns.length, 0, "old cited answers cannot re-enter context after an edit");

    // The real router's non-streaming and streaming contracts use the same
    // access, coverage, citation and question-logging paths.
    openai.chat.completions.create = (async (input: any) => {
      generationCount++;
      prompts.push(input.messages);
      const answer = input.messages.at(-1).content.includes("uncovered-case")
        ? "NOT_COVERED" : result.answer;
      if (input.stream) return (async function* () {
        for (const content of [answer.slice(0, 10), answer.slice(10)]) {
          yield { choices: [{ delta: { content } }] };
        }
      })();
      return { choices: [{ message: { content: answer } }] };
    }) as typeof originalChat;
    openai.responses.create = (async (input: any) => {
      const text = "What is not documented: shop policy. This is general guidance.";
      if (input.stream) return (async function* () {
        yield { type: "response.output_text.delta", delta: text };
        yield { type: "response.completed", response: {
          output: [{ type: "message", content: [{ type: "output_text", text, annotations: [] }] }],
        } };
      })();
      return { output_text: text, output: [] };
    }) as typeof originalResponses;
    const app = express();
    app.use(express.json());
    app.use((req, _res, next) => {
      (req as Request).orgContext = { ...ctx, userId: Number(req.get("x-test-user") ?? ctx.userId) };
      next();
    });
    app.use(router);
    server = app.listen(0, "127.0.0.1");
    await new Promise<void>(resolve => server!.once("listening", resolve));
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const ask = (userId: number, question: string, stream = false) => fetch(`${base}/assistant/ask`, {
      method: "POST", headers: { "content-type": "application/json", "x-test-user": String(userId),
        accept: stream ? "text/event-stream" : "application/json" },
      body: JSON.stringify({ question }),
    });
    const streamResponse = await ask(82001, "customer repair authorization", true);
    assert.match(streamResponse.headers.get("content-type")!, /text\/event-stream/);
    const frames = (await streamResponse.text()).trim().split("\n\n").map(frame => JSON.parse(frame.slice(6)));
    assert.ok(frames.some(frame => frame.type === "delta"));
    const done = frames.find(frame => frame.type === "done");
    assert.equal(done.result.citations.length, 1);
    assert.ok(!JSON.stringify(prompts).includes("SECRET"));
    const conversation = await fetch(`${base}/assistant/conversation`, { headers: { "x-test-user": "82001" } }).then(r => r.json());
    assert.equal(conversation.turns.length, 1);
    // Repeating a standalone question in the same conversation is a real hit.
    const before = generationCount;
    const cachedResponse = await ask(82001, "customer repair authorization", true);
    assert.match(await cachedResponse.text(), /"type":"done"/);
    assert.equal(generationCount, before, "cache hits skip generation");
    const fallbackResponse = await ask(82002, "customer repair authorization uncovered-case", true);
    const fallbackFrames = (await fallbackResponse.text()).trim().split("\n\n").map(frame => JSON.parse(frame.slice(6)));
    assert.ok(!JSON.stringify(fallbackFrames).includes("NOT_COVERED"));
    const fallback = fallbackFrames.find(frame => frame.type === "done").result;
    assert.equal(fallback.aiAssisted, undefined);
    assert.equal(fallback.citations.length, 0);
    assert.match(fallback.answer, /^## Not in your Playbook/);
    // Fire-and-forget usage inserts settle before reading report evidence.
    for (let i = 0; i < 20; i++) {
      const logs = await db.select().from(assistantQueriesTable).where(eq(assistantQueriesTable.organizationId, org.id));
      if (logs.length >= 3) {
        assert.equal(logs.length, 3);
        assert.equal(logs.filter(row => row.cacheHit).length, 1);
        assert.ok(logs.every(row => row.totalMs !== null && row.documentsRetrieved! <= 6));
        break;
      }
      if (i === 19) assert.fail("all questions, including cache hits, must be logged");
      await new Promise(resolve => setTimeout(resolve, 20));
    }
  } finally {
    openai.chat.completions.create = originalChat;
    openai.responses.create = originalResponses;
    if (server) await new Promise<void>(resolve => server!.close(() => resolve()));
    await db.delete(knowledgeChunksTable).where(eq(knowledgeChunksTable.organizationId, org.id));
    await db.delete(knowledgeChunksTable).where(eq(knowledgeChunksTable.organizationId, foreign.id));
    await db.delete(organizationsTable).where(eq(organizationsTable.id, org.id));
    await db.delete(organizationsTable).where(eq(organizationsTable.id, foreign.id));
    await pool.end();
  }
});
