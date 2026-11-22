import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";
import test from "node:test";
import { inArray } from "drizzle-orm";
import express from "express";

test("OpsFix bot counts Assistant questions across organizations on Chicago month boundaries", async (t) => {
  if (!process.env.TEST_DATABASE_URL || process.env.NODE_ENV === "production") {
    t.skip("Run with the isolated API database test runner");
    return;
  }
  const { assistantQueriesTable, db, organizationsTable, pool } = await import("@workspace/db");
  const { createOpsFixActivityRouter } = await import("../src/routes/opsfixActivity");
  const token = "fixture-bot-token";
  let secret: string | undefined = token;
  const fixture = randomUUID();
  const organizations = await db.insert(organizationsTable).values([
    { name: `OpsFix activity A ${fixture}` },
    { name: `OpsFix activity B ${fixture}` },
  ]).returning({ id: organizationsTable.id });
  const first = organizations[0]!.id;
  const second = organizations[1]!.id;
  const app = express().use("/api", createOpsFixActivityRouter(
    () => secret,
    // November in UTC, but still October in Chicago.
    () => new Date("2054-11-01T04:59:59.999Z"),
  ));
  const server = app.listen(0, "127.0.0.1");
  try {
    await new Promise<void>(resolve => server.once("listening", resolve));
    await db.insert(assistantQueriesTable).values([
      { organizationId: first, createdAt: new Date("2054-11-01T04:59:59.999Z") },
      { organizationId: first, createdAt: new Date("2054-11-01T05:00:00.000Z") },
      { organizationId: second, createdAt: new Date("2054-12-01T05:59:59.999Z") },
      { organizationId: second, createdAt: new Date("2054-12-01T06:00:00.000Z") },
    ].map(row => ({ ...row, question: "Fixture", outcome: "error" })));
    const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/bot/opsfix-activity`;
    const get = (query: string, authorization?: string) =>
      fetch(url + query, { headers: authorization ? { authorization } : {} });
    const bearer = `Bearer ${token}`;

    const november = await get("?month=2054-11", bearer);
    assert.equal(november.status, 200);
    assert.deepEqual(await november.json(), {
      month: "2054-11", timezone: "America/Chicago", assistantQuestions: 2,
    });
    const defaultMonth = await get("", bearer);
    assert.equal(defaultMonth.status, 200);
    assert.deepEqual(await defaultMonth.json(), {
      month: "2054-10", timezone: "America/Chicago", assistantQuestions: 1,
    });
    for (const query of ["?month=", "?month=2054-1", "?month=2054-13", "?month=0000-01", "?month=2054-11&month=2054-12"]) {
      assert.equal((await get(query, bearer)).status, 400);
    }
    assert.equal((await get("?month=2054-11")).status, 401);
    assert.equal((await get("?month=2054-11", "Bearer wrong-bot-token")).status, 401);
    secret = undefined;
    assert.equal((await get("?month=2054-11", bearer)).status, 401);
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
    await db.delete(organizationsTable).where(inArray(organizationsTable.id, [first, second]));
    await pool.end();
  }
});
