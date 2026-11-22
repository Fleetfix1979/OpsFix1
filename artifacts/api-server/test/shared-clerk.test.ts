import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import type { AddressInfo } from "node:net";
import test from "node:test";
import { getAuth } from "@clerk/express";
import express from "express";
import { readSharedClerkConfig, requestHostname, selectClerkMiddleware, sharedRequestHost } from "../src/middlewares/sharedClerk";

const host = "opsfix.thefixhq.co";
const origin = `https://${host}`;
const frontendApi = "clerk.auth.thefixhq.co";
const env = {
  CLERK_SHARED_APP_HOST: host,
  CLERK_SHARED_FRONTEND_API: frontendApi,
  CLERK_SHARED_PUBLISHABLE_KEY: `pk_live_${Buffer.from(`${frontendApi}$`).toString("base64url")}`,
  CLERK_SHARED_SECRET_KEY: "sk_live_fixture_shared",
};

test("Shared Clerk hostname/config is exact and gateway recovery requires consistent same-origin evidence", () => {
  assert.equal(requestHostname({ headers: { "x-forwarded-host": [" OPSFIX.THEFIXHQ.CO.:443, ignored", "other"], host: "fallback" } }), host);
  assert.equal(requestHostname({ headers: {}, hostname: "Example.COM.:8080" }), "example.com");
  assert.equal(sharedRequestHost({ headers: { host: "opsfix.thefixhq.co.example.org" } }), undefined);
  const gateway = { host: "opsfix.replit.app", "x-forwarded-host": "OpsFix.Replit.App:443", "sec-fetch-site": "same-origin" };
  assert.equal(sharedRequestHost({ headers: { ...gateway, origin } }), host);
  assert.equal(sharedRequestHost({ headers: { ...gateway, referer: `${origin}/work` } }), host);
  assert.equal(sharedRequestHost({ headers: { ...gateway, origin, referer: `${origin}/work` } }), host);
  assert.equal(sharedRequestHost({ headers: { ...gateway, origin, referer: `${origin}.example.org/work` } }), undefined);
  assert.equal(sharedRequestHost({ headers: { ...gateway, origin: `http://${host}` } }), undefined);
  assert.equal(sharedRequestHost({ headers: { ...gateway, origin, "sec-fetch-site": "cross-site" } }), undefined);
  assert.equal(sharedRequestHost({ headers: { ...gateway, origin, host: "different.replit.app" } }), undefined);
  assert.equal(sharedRequestHost({ headers: { ...gateway } }), undefined);
  assert.ok(readSharedClerkConfig(host, env));
  assert.equal(readSharedClerkConfig(host, { ...env, CLERK_SHARED_APP_HOST: undefined }), undefined);
  assert.equal(readSharedClerkConfig(host, { ...env, CLERK_SHARED_PUBLISHABLE_KEY: `pk_live_${Buffer.from("clerk.wrong.example$").toString("base64url")}` }), undefined);
});

test("Express uses shared Backend API JWKS, isolates the legacy lane, and fails closed", async (t) => {
  // The SDK uses the current fetch mock only in NODE_ENV=test.
  const nodeEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = "test";
  t.after(() => {
    if (nodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = nodeEnv;
  });
  const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const kid = "opsfix-shared-jwks-fixture";
  const jwk = { ...publicKey.export({ format: "jwk" }), kid, alg: "RS256", use: "sig" };
  const clerkCalls: { url: string; scoped: boolean }[] = [];
  const originalFetch = globalThis.fetch;
  t.mock.method(globalThis, "fetch", async (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (url.startsWith("http://127.0.0.1:")) return originalFetch(input, init);
    const headers = new Headers(input instanceof Request ? input.headers : init?.headers);
    clerkCalls.push({ url, scoped: headers.get("authorization") === `Bearer ${env.CLERK_SHARED_SECRET_KEY}` });
    return Response.json({ keys: [jwk] });
  });
  function issue(iss: string, azp = origin) {
    const now = Math.floor(Date.now() / 1000);
    const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
    const body = `${encode({ alg: "RS256", kid })}.${encode({ iss, azp, iat: now, nbf: now - 1, exp: now + 60, sub: "user_shared_fixture", sid: "sess_shared_fixture" })}`;
    return `${body}.${sign("RSA-SHA256", Buffer.from(body), privateKey).toString("base64url")}`;
  }
  let legacyCalls = 0;
  const config = { ...env };
  const app = express().use(selectClerkMiddleware((_req, res) => {
    legacyCalls++;
    res.status(202).end();
  }, config));
  app.get("/api/check", (req, res) => {
    const auth = getAuth(req);
    res.status(auth.userId ? 200 : 401).json({ user: auth.userId, host: req.headers["x-forwarded-host"], protocol: req.headers["x-forwarded-proto"] });
  });
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>(resolve => server.once("listening", resolve));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/check`;
  const get = (headers: Record<string, string>) => fetch(url, { headers, redirect: "manual" });
  try {
    assert.equal((await get({ "x-forwarded-host": "opsfix.solutions" })).status, 202);
    const forwarded = { "x-forwarded-host": host };
    assert.equal((await get(forwarded)).status, 401);
    const valid = await get({ ...forwarded, authorization: `Bearer ${issue(`https://${frontendApi}`)}` });
    assert.equal(valid.status, 200, valid.headers.get("x-clerk-auth-reason") ?? "missing Clerk auth reason");
    assert.deepEqual(await valid.json(), { user: "user_shared_fixture", host, protocol: "https" });
    assert.deepEqual(clerkCalls, [{ url: "https://api.clerk.com/v1/jwks", scoped: true }]);
    assert.equal((await get({ ...forwarded, authorization: `Bearer ${issue("https://clerk.opsfix.solutions")}` })).status, 401);
    assert.equal((await get({ ...forwarded, authorization: `Bearer ${issue(`https://${frontendApi}`, "https://opsfix.solutions")}` })).status, 401);
    config.CLERK_SHARED_SECRET_KEY = "";
    const unavailable = await get(forwarded);
    assert.equal(unavailable.status, 503);
    assert.equal(legacyCalls, 1);
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});
