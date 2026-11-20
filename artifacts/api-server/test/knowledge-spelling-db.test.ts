import assert from "node:assert/strict";
import test from "node:test";
import express, { type Request } from "express";
import type { AddressInfo } from "node:net";
import { eq } from "drizzle-orm";

test("Knowledge and Ask share scoped spelling and indexed body search", { timeout: 60_000 }, async () => {
  const { db, pool, organizationsTable, knowledgeArticlesTable } = await import("@workspace/db");
  const { default: knowledge } = await import("../src/routes/knowledge");
  const { retrieveAssistantDocuments } = await import("../src/lib/assistantSearch");
  const { spellingDistance } = await import("../src/lib/knowledgeSpelling");
  const organizations = await db.insert(organizationsTable)
    .values([{ name: "Search regression" }, { name: "Separate search tenant" }]).returning();
  const [organization, foreign] = organizations;
  assert.ok(organization && foreign);
  const ctx = {
    organizationId: organization.id, organization, userId: 88002, name: "Tester",
    role: "employee", groupKey: "technicians", email: "search@example.invalid", clerkUserId: "search-test",
  };
  let server: ReturnType<typeof express.application.listen> | undefined;
  try {
    const [rates, concerns, carrier, tools] = await db.insert(knowledgeArticlesTable).values([
      { organizationId: organization.id, title: "Hot-Shot Courier Rules", category: "Dispatch",
        body: "Get approval for the courier fee of $275 to $1,275 before dispatch." },
      { organizationId: organization.id, title: "Managing Courier Fee Concerns", category: "Dispatch",
        body: "Explain the courier fee and give the customer a standard freight option." },
      { organizationId: organization.id, title: "Carrier rates", category: "Parts",
        body: "A carrier transports shipments." },
      { organizationId: organization.id, title: "Handheld tools", category: "Tools",
        body: "Calibrate the pyrometer each shift. The tool supports 42 presets." },
      { organizationId: organization.id, groupKey: "leadership", title: "Hidden confidential laservex", body: "Confidential $275." },
      { organizationId: foreign.id, title: "Foreign laservex courier", body: "Confidential $275." },
    ]).returning();
    assert.ok(rates && concerns && carrier && tools);
    // "Carrier" is actually closer: pricing phrase evidence for "courier" is
    // what distinguishes the two without changing the original query.
    assert.ok(spellingDistance("currier", "carrier") < spellingDistance("currier", "courier"));
    const app = express();
    app.use((req, _res, next) => {
      (req as Request).orgContext = ctx;
      next();
    }, knowledge);
    server = app.listen(0, "127.0.0.1");
    await new Promise<void>(resolve => server!.once("listening", resolve));
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/knowledge/search`;
    const search = async (q: string, category?: string) => {
      const params = new URLSearchParams({ q, ...(category ? { category } : {}) });
      const response = await fetch(`${base}?${params}`);
      assert.equal(response.status, 200);
      return await response.json() as { correctedWords?: string; articles: Array<{ id: number; body?: string }> };
    };
    const question = "what is the retail for currier";
    const knowledgeResult = await search(question);
    assert.equal(knowledgeResult.correctedWords, "courier");
    assert.deepEqual(new Set(knowledgeResult.articles.slice(0, 2).map(a => a.id)), new Set([rates.id, concerns.id]));
    assert.ok(knowledgeResult.articles.every(a => !("body" in a)));
    assert.deepEqual((await search("275")).articles.map(a => a.id), [rates.id]);
    assert.deepEqual((await search("42", "Tools")).articles.map(a => a.id), [tools.id]);
    const bodyTypo = await search("pyromter", "Tools");
    assert.equal(bodyTypo.correctedWords, "pyrometer");
    assert.deepEqual(bodyTypo.articles.map(a => a.id), [tools.id]);
    assert.deepEqual(await search("laservez"), { articles: [] });
    assert.equal((await search("carrier")).correctedWords, undefined);

    const ask = await retrieveAssistantDocuments(ctx, question);
    assert.equal(ask.spelling.correctedWords, "courier");
    assert.equal(ask.chunks[0]?.articleId, rates.id);
    assert.deepEqual(new Set(ask.chunks.slice(0, 2).map(a => a.articleId)), new Set([rates.id, concerns.id]));
    assert.deepEqual((await retrieveAssistantDocuments(ctx, "275")).chunks.map(a => a.articleId), [rates.id]);
    assert.equal((await fetch(base)).status, 400);
  } finally {
    if (server) await new Promise<void>(resolve => server!.close(() => resolve()));
    for (const org of organizations) await db.delete(organizationsTable).where(eq(organizationsTable.id, org.id));
    await pool.end();
  }
});
