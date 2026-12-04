import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";
import test from "node:test";
import express from "express";
import { eq } from "drizzle-orm";

test("pane session authenticates /me in the production shape and outranks a ghost Clerk identity", { timeout: 30_000 }, async t => {
  if (!process.env.TEST_DATABASE_URL || ["production"].includes(process.env.NODE_ENV ?? "")) {
    t.skip("Run with the isolated API database test runner");
    return;
  }
  const { db, hubPaneSessionsTable, membershipsTable, organizationsTable, usersTable } =
    await import("@workspace/db");
  const { createPaneSession, hashPaneToken, resolvePaneSession, revokePaneSession } =
    await import("../src/lib/paneSession");
  const { paneSessionAuth } = await import("../src/middlewares/paneSession");
  const { getOrg, requireAuthAndOrg } = await import("../src/middlewares/tenancy");
  const { createHubHandoffRouter } = await import("../src/routes/hubHandoff");

  const seed = randomUUID();
  const email = `pane-${seed}@example.invalid`;
  const ghostEmail = `ghost-${seed}@example.invalid`;
  const [org] = await db.insert(organizationsTable)
    .values({ name: `Pane ${seed}`, accessStatus: "free_domain" }).returning();
  const [ghostOrg] = await db.insert(organizationsTable)
    .values({ name: `Ghost ${seed}`, accessStatus: "free_domain" }).returning();
  const [user] = await db.insert(usersTable)
    .values({ clerkUserId: `pane-clerk-${seed}`, email, name: "Pane Fixture" }).returning();
  const [ghost] = await db.insert(usersTable)
    .values({ clerkUserId: `ghost-clerk-${seed}`, email: ghostEmail, name: "Ghost Fixture" }).returning();
  await db.insert(membershipsTable).values([
    { userId: user!.id, organizationId: org!.id, role: "owner" },
    { userId: ghost!.id, organizationId: ghostOrg!.id, role: "member" },
  ]);

  // Mutable Clerk identity, shaped exactly like @clerk/express expects.
  let clerkUserId: string | null = null;
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    Object.assign(req, {
      auth: Object.assign(
        () => ({ userId: clerkUserId, tokenType: "session_token" }),
        { [Symbol.for("@clerk/express.auth")]: true },
      ),
    });
    next();
  });
  app.use(paneSessionAuth);
  app.use(createHubHandoffRouter({
    bearer: () => "fixture-bearer",
    activeUserId: () => null,
    fetch: async () => Response.json({
      ok: true, shop_code: "FIXTURE", shop_id: "fixture", role: "owner", email,
    }),
    clerk: {
      users: { getUserList: async () => ({
        totalCount: 1,
        data: [{
          id: user!.clerkUserId, banned: false, locked: false,
          primaryEmailAddressId: "primary",
          emailAddresses: [{ id: "primary", emailAddress: email, verification: { status: "verified" } }],
        }],
      }) },
      signInTokens: { createSignInToken: async () => ({ token: "synthetic-clerk-ticket" }) },
    } as unknown as Parameters<typeof createHubHandoffRouter>[0]["clerk"],
    issuePaneSession: identity => createPaneSession(identity),
    revokePaneSession: token => revokePaneSession(token),
  }));
  app.use(requireAuthAndOrg);
  app.get("/whoami", (req, res) => {
    const ctx = getOrg(req);
    res.json({ userId: ctx.userId, email: ctx.email, organizationId: ctx.organizationId, role: ctx.role });
  });

  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>(resolve => server.once("listening", resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const whoami = (cookie?: string) =>
    fetch(`${base}/whoami`, { headers: cookie ? { cookie } : {} });
  try {
    // No credential of either kind: still a clean 401.
    assert.equal((await whoami()).status, 401);

    // The full production shape: Hub redeem -> pane cookie -> /me.
    const redeem = await fetch(`${base}/hub-handoff/redeem`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token: "fixture-launch" }),
    });
    assert.equal(redeem.status, 200);
    const setCookie = redeem.headers.getSetCookie().join("\n");
    const token = /opsfix_pane=([A-Za-z0-9_-]{43})/.exec(setCookie)?.[1];
    assert.ok(token, "redeem sets the pane cookie");
    // The database holds only the hash, never the token itself.
    const [row] = await db.select().from(hubPaneSessionsTable)
      .where(eq(hubPaneSessionsTable.clerkUserId, user!.clerkUserId));
    assert.equal(row!.tokenHash, hashPaneToken(token));
    assert.ok(!JSON.stringify(row).includes(token), "raw token is never stored");

    clerkUserId = null;
    const viaPane = await whoami(`opsfix_pane=${token}`);
    assert.equal(viaPane.status, 200);
    assert.deepEqual(await viaPane.json(), {
      userId: user!.id, email, organizationId: org!.id, role: "owner",
    });

    // A different (ghost) Clerk identity in the pane must not override the
    // pane session or sign the pane user out.
    clerkUserId = ghost!.clerkUserId;
    const viaPaneOverGhost = await whoami(`opsfix_pane=${token}`);
    assert.equal(viaPaneOverGhost.status, 200);
    assert.deepEqual(await viaPaneOverGhost.json(), {
      userId: user!.id, email, organizationId: org!.id, role: "owner",
    });

    // The Clerk lane is untouched when no pane cookie is presented.
    const viaClerk = await whoami();
    assert.equal(viaClerk.status, 200);
    assert.deepEqual(await viaClerk.json(), {
      userId: ghost!.id, email: ghostEmail, organizationId: ghostOrg!.id, role: "member",
    });
    clerkUserId = null;

    // Unknown and malformed tokens do not authenticate.
    assert.equal((await whoami(`opsfix_pane=${"C".repeat(43)}`)).status, 401);
    assert.equal((await whoami("opsfix_pane=not-a-token")).status, 401);

    // Expiry is enforced on read.
    const expiredToken = "D".repeat(43);
    await db.insert(hubPaneSessionsTable).values({
      tokenHash: hashPaneToken(expiredToken),
      clerkUserId: user!.clerkUserId,
      email,
      expiresAt: new Date(Date.now() - 1_000),
    });
    assert.equal(await resolvePaneSession(expiredToken), null);
    assert.equal((await whoami(`opsfix_pane=${expiredToken}`)).status, 401);

    // Revocation is enforced on read, and the redeem-issued session dies
    // with the revoke route (the pane's sign-out).
    const revoke = await fetch(`${base}/hub-handoff/revoke`, {
      method: "POST",
      headers: { cookie: `opsfix_pane=${token}` },
    });
    assert.equal(revoke.status, 204);
    assert.equal(await resolvePaneSession(token), null);
    assert.equal((await whoami(`opsfix_pane=${token}`)).status, 401);
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});
