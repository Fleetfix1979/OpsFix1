import assert from "node:assert/strict";
import test from "node:test";
import express from "express";
import type { AddressInfo } from "node:net";
import { createHubHandoffRouter } from "../src/routes/hubHandoff";

test("Hub exchange validates the issuer, account and session without provisioning", async () => {
  const identity = { ok: true, shop_code: "OBRYAN", shop_id: "fixture-shop", email: "fixture@example.invalid", role: "owner" };
  let hub: unknown = identity;
  let upstreamStatus = 200;
  let providerFailure = false;
  let active: string | null = null;
  let bearer: string | undefined = "synthetic-bearer";
  let verified = true;
  let banned = false;
  let count = 1;
  let requests = 0;
  let tickets = 0;
  const app = express().use(express.json(), createHubHandoffRouter({
    bearer: () => bearer,
    activeUserId: () => active,
    fetch: async (url, init) => {
      requests++;
      assert.equal(url, "https://thefixhq.co/api/hub/handoff/redeem");
      assert.equal(init?.method, "POST");
      assert.equal(init?.redirect, "error");
      assert.ok(init?.signal instanceof AbortSignal);
      assert.equal(new Headers(init?.headers).get("authorization"), "Bearer synthetic-bearer");
      assert.deepEqual(JSON.parse(String(init?.body)), { token: "fixture-launch", module_key: "opsfix" });
      if (providerFailure) throw new Error("synthetic transport failure");
      return Response.json(hub, { status: upstreamStatus });
    },
    clerk: {
      users: { getUserList: async ({ emailAddress }: { emailAddress: string[] }) => {
        assert.deepEqual(emailAddress, [identity.email]);
        return { totalCount: count, data: [{ id: "user_fixture", banned, primaryEmailAddressId: "fixture-primary",
          emailAddresses: [{ id: "fixture-primary", emailAddress: identity.email,
            verification: { status: verified ? "verified" : "unverified" } }] }] };
      } },
      signInTokens: { createSignInToken: async (params: unknown) => {
        assert.deepEqual(params, { userId: "user_fixture", expiresInSeconds: 60 });
        tickets++;
        return { token: "synthetic-clerk-ticket" };
      } },
    } as Parameters<typeof createHubHandoffRouter>[0]["clerk"],
  }));
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>(resolve => server.once("listening", resolve));
  try {
    const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/hub-handoff/redeem`;
    const post = (body: object = { token: "fixture-launch", email: "ignored@example.invalid" }, headers = {}) =>
      fetch(url, { method: "POST", body: JSON.stringify(body), headers: { "content-type": "application/json", ...headers } });
    assert.equal((await post({ token: 123 })).status, 400);
    assert.equal((await post({}, { "sec-fetch-site": "cross-site" })).status, 400);
    assert.equal((await post(undefined, { origin: "https://untrusted.example" })).status, 400);
    assert.equal(requests, 0);
    bearer = undefined;
    assert.equal((await post()).status, 503);
    assert.equal(requests, 0);
    bearer = "synthetic-bearer";
    upstreamStatus = 302;
    assert.equal((await post()).status, 400);
    upstreamStatus = 200;
    hub = { ...identity, ok: false };
    assert.equal((await post()).status, 400);
    hub = identity;
    providerFailure = true;
    assert.equal((await post()).status, 400);
    providerFailure = false;
    verified = false;
    assert.equal((await post()).status, 400);
    verified = true;
    banned = true;
    assert.equal((await post()).status, 400);
    banned = false;
    count = 2;
    assert.equal((await post()).status, 400);
    count = 1;
    active = "another-account";
    assert.equal((await post()).status, 400);
    assert.equal(tickets, 0);
    active = "user_fixture";
    assert.deepEqual(await (await post()).json(), { ticket: null });
    assert.equal(tickets, 0);
    active = null;
    const response = await post();
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.deepEqual(await response.json(), { ticket: "synthetic-clerk-ticket" });
    assert.equal(tickets, 1);
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});
