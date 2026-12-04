import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";
import test from "node:test";
import type { Request } from "express";
import express from "express";
import { eq, inArray } from "drizzle-orm";

test("Shared handoff accepts current members only and leaves legacy account IDs untouched", async t => {
  if (!process.env.TEST_DATABASE_URL || process.env.NODE_ENV === "production") {
    t.skip("Run with the isolated API database test runner");
    return;
  }
  const { db, membershipsTable, usersTable, organizationsTable, membershipRemovalsTable, pool } = await import("@workspace/db");
  const { findSharedMember } = await import("../src/lib/sharedClerkIdentity");
  const { createHubHandoffRouter } = await import("../src/routes/hubHandoff");
  const seed = randomUUID();
  const member = `member-${seed}@example.invalid`;
  const owner = `owner-${seed}@example.invalid`;
  const removed = `removed-${seed}@example.invalid`;
  const [org] = await db.insert(organizationsTable).values({ name: `Shared Clerk ${seed}` }).returning();
  const local = await db.insert(usersTable).values([member, owner, removed, "", member.toUpperCase()].map((email, i) => ({
    email, name: `fixture-name-${i}`, clerkUserId: `legacy-${seed}-${i}`,
  }))).returning();
  const ids = local.map(user => user.id);
  let email = member;
  const minted: Array<{ userId: string; expiresInSeconds: number }> = [];
  const client = {
    users: { getUserList: async () => ({
      totalCount: 1, data: [{
        id: `shared-${email}`, primaryEmailAddressId: "primary",
        emailAddresses: [{ id: "primary", emailAddress: email, verification: { status: "verified" } }],
      }],
    }) },
    signInTokens: { createSignInToken: async (input: (typeof minted)[number]) => {
      minted.push(input);
      return { token: "synthetic-shared-ticket" };
    } },
  } as unknown as NonNullable<Request["sharedClerk"]>["client"];
  const app = express().use(express.json(), (req, _res, next) => {
    req.sharedClerk = { appHost: "opsfix.thefixhq.co", frontendApi: "clerk.auth.thefixhq.co", client };
    next();
  }, createHubHandoffRouter({
    bearer: () => "fixture",
    activeUserId: () => null,
    issuePaneSession: async () => "B".repeat(43),
    revokePaneSession: async () => {},
    fetch: async () => Response.json({ ok: true, shop_code: "FIXTURE", shop_id: "fixture", role: "owner", email }),
    clerk: {
      users: { getUserList: () => { assert.fail("Shared handoff must not use legacy Clerk"); } },
    } as unknown as Parameters<typeof createHubHandoffRouter>[0]["clerk"],
  }));
  const server = app.listen(0, "127.0.0.1");
  try {
    await new Promise<void>(resolve => server.once("listening", resolve));
    await db.insert(membershipsTable).values([
      { userId: ids[0]!, organizationId: org!.id, role: "member" },
      { userId: ids[1]!, organizationId: org!.id, role: "owner" },
      { userId: ids[3]!, organizationId: org!.id, role: "owner" },
    ]);
    await db.insert(membershipRemovalsTable).values({ userId: ids[2]!, organizationId: org!.id, email: removed });
    const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/hub-handoff/redeem`;
    const redeem = () => fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: "fixture-token" }) });

    assert.equal((await findSharedMember(member))?.id, ids[0]);
    assert.equal(await findSharedMember(removed), null);
    assert.equal(await findSharedMember(""), null);
    for (email of [member, owner]) {
      const response = await redeem();
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), { ticket: "synthetic-shared-ticket" });
    }
    for (email of [removed, `missing-${seed}@example.invalid`]) {
      const response = await redeem();
      assert.equal(response.status, 400);
      assert.deepEqual(await response.json(), { error: "No current OpsFix membership matches your verified email." });
    }
    await db.insert(membershipsTable).values({ userId: ids[4]!, organizationId: org!.id, role: "member" });
    email = member;
    assert.equal(await findSharedMember(member), null);
    assert.equal((await redeem()).status, 400);
    assert.deepEqual(minted, [member, owner].map(value => ({ userId: `shared-${value}`, expiresInSeconds: 300 })));
    const after = await db.select().from(usersTable).where(inArray(usersTable.id, ids)).orderBy(usersTable.id);
    assert.deepEqual(after.map(row => row.clerkUserId), local.map(row => row.clerkUserId));
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
    await db.delete(organizationsTable).where(eq(organizationsTable.id, org!.id));
    await db.delete(usersTable).where(inArray(usersTable.id, ids));
    await pool.end();
  }
});
