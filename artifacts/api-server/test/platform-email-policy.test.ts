import assert from "node:assert/strict";
import test from "node:test";
import { createHmac } from "node:crypto";
import { allowedAdmin, decryptSecret, encryptSecret, nextWeekly, renderPlatformEmail, verifyWebhook } from "../src/lib/platformEmailPolicy";

test("platform admin requires a server-verified allowlisted email, never tenant role", () => {
  assert.equal(allowedAdmin([{ emailAddress: " Admin@Example.com ", verification: { status: "verified" } }], "admin@example.com"), true);
  assert.equal(allowedAdmin([{ emailAddress: "admin@example.com", verification: { status: "unverified" } }], "admin@example.com"), false);
  assert.equal(allowedAdmin([{ emailAddress: "owner@example.com", verification: { status: "verified" } }], "admin@example.com"), false);
  assert.equal(allowedAdmin([], "admin@example.com"), false);
  assert.equal(allowedAdmin([{ emailAddress: "admin@example.com", verification: { status: "verified" } }], ""), false);
});
test("weekly slots follow Chicago DST and are strictly in the future", () => {
  assert.equal(nextWeekly(new Date("2026-03-02T15:00:00Z"), 1, 9, "America/Chicago").toISOString(), "2026-03-09T14:00:00.000Z");
  assert.equal(nextWeekly(new Date("2026-10-26T14:00:00Z"), 1, 9, "America/Chicago").toISOString(), "2026-11-02T15:00:00.000Z");
  assert.equal(nextWeekly(new Date("2026-03-07T00:00:00Z"), 0, 2, "America/Chicago").toISOString(), "2026-03-15T07:00:00.000Z");
  assert.equal(nextWeekly(new Date("2026-11-01T06:01:00Z"), 0, 1, "America/Chicago").toISOString(), "2026-11-08T07:00:00.000Z");
});
test("template escapes all authored HTML while retaining readable text", () => {
  const result = renderPlatformEmail("<script>x</script>", '<img src=x onerror="alert(1)">\n\nA & B', "https://opsfix.solutions/?a=1&b=2");
  assert.ok(!result.html.includes("<script>"));
  assert.ok(!result.html.includes("<img"));
  assert.ok(result.html.includes("&lt;img"));
  assert.ok(result.html.includes("A &amp; B"));
  assert.ok(result.text.includes("A & B"));
});
test("webhook signatures cover exact raw bytes, timestamp and event id; secrets are encrypted", () => {
  const previous = process.env.SESSION_SECRET;
  process.env.SESSION_SECRET = "test-session-secret-of-at-least-32-characters";
  try {
    const secret = `whsec_${Buffer.from("test-signing-secret").toString("base64")}`;
    const encrypted = encryptSecret(secret);
    assert.ok(!encrypted.includes(secret));
    assert.equal(decryptSecret(encrypted), secret);
    const raw = Buffer.from('{"type":"email.sent"}');
    const timestamp = "1800000000", id = "event-one";
    const signature = `v1,${createHmac("sha256", Buffer.from("test-signing-secret")).update(`${id}.${timestamp}.`).update(raw).digest("base64")}`;
    assert.equal(verifyWebhook(raw, id, timestamp, signature, secret, 1800000000000), true);
    assert.equal(verifyWebhook(Buffer.from("{}"), id, timestamp, signature, secret, 1800000000000), false);
    assert.equal(verifyWebhook(raw, "other", timestamp, signature, secret, 1800000000000), false);
    assert.equal(verifyWebhook(raw, id, timestamp, signature, secret, 1800000400000), false);
  } finally { if (previous === undefined) delete process.env.SESSION_SECRET; else process.env.SESSION_SECRET = previous; }
});