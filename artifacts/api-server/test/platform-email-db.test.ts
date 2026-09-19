import assert from "node:assert/strict";
import test from "node:test";
import { createHmac, randomBytes } from "node:crypto";

test("platform email isolated DB + mock provider: audience, immutable snapshots, recurring hooks, replay, retries and cancellation races", async (t) => {
  if (!process.env.DATABASE_URL || process.env.NODE_ENV === "production") { t.skip("Development database required"); return; }
  const originalEnv = { NODE_ENV: process.env.NODE_ENV, SESSION_SECRET: process.env.SESSION_SECRET, OPSFIX_PUBLIC_URL: process.env.OPSFIX_PUBLIC_URL };
  const oldFetch = globalThis.fetch;
  // No test path may mutate a real network provider.
  globalThis.fetch = async () => { throw new Error("Network disabled in platform email tests"); };
  process.env.NODE_ENV = "test";
  process.env.SESSION_SECRET = "test-platform-email-session-secret-32-plus";
  process.env.OPSFIX_PUBLIC_URL = "https://opsfix.solutions";
  const { pool } = await import("@workspace/db");
  const schema = `platform_email_test_${randomBytes(8).toString("hex")}`;
  const { setResendProviderForTests, ResendHttpError } = await import("../src/lib/resendProvider");
  const { initializePlatformEmail, ensureDeliveryReady, enrollWeekly, reconcileRecipients, audienceSql, scheduleAnnouncement, requireProductionDelivery } = await import("../src/lib/platformEmailStore");
  const { processPlatformOutbox } = await import("../src/lib/platformEmailDelivery");
  const { platformEmailWebhook } = await import("../src/routes/platformEmail");
  const secret = `whsec_${Buffer.from("mock-webhook-secret").toString("base64")}`;
  const sends: any[] = [];
  const providerStates = new Map<string, string>();
  let failSend = false, raceRecipient: number | null = null, cancelCount = 0;
  let oldOptions: string | undefined;
  try {
    await pool.query(`CREATE SCHEMA ${schema}`);
    for (const table of ["organizations", "users", "memberships", "membership_removals", "platform_email_settings", "platform_email_tips", "platform_email_announcements", "platform_email_recipients", "platform_email_jobs", "platform_email_events"]) {
      await pool.query(`CREATE TABLE ${schema}.${table} (LIKE public.${table} INCLUDING ALL)`);
    }
    oldOptions = pool.options.options;
    pool.options.options = `-c search_path=${schema},public`;
    // This is the only pre-existing connection; new pool connections inherit options.
    await pool.query(`SET search_path TO ${schema},public`);
    setResendProviderForTests({
      async createWebhook() { return { id: "mock-hook", signingSecret: secret }; },
      async send(payload) {
        if (failSend) throw new ResendHttpError(429, "mock rate limit");
        sends.push(structuredClone(payload));
        if (raceRecipient) {
          await pool.query("UPDATE platform_email_recipients SET weekly_tips=false WHERE id=$1", [raceRecipient]);
          await pool.query("UPDATE platform_email_jobs SET cancel_intent=true WHERE recipient_id=$1 AND status='queued'", [raceRecipient]);
        }
        const id = `mock-email-${sends.length}`; providerStates.set(id, "scheduled"); return { id };
      },
      async get(id) { return { last_event: providerStates.get(id) ?? "scheduled" }; },
      async cancel(id) { cancelCount++; providerStates.set(id, "cancelled"); },
    });
    await initializePlatformEmail();
    assert.equal((await pool.query("SELECT weekly_enabled FROM platform_email_settings")).rows[0].weekly_enabled, false);
    assert.equal(sends.length, 0);
    process.env.NODE_ENV = "development";
    assert.throws(requireProductionDelivery, /published production app/);
    process.env.NODE_ENV = "test";
    const { rows: [org] } = await pool.query("INSERT INTO organizations(name) VALUES('platform test') RETURNING id");
    const { rows: [org2] } = await pool.query("INSERT INTO organizations(name) VALUES('platform test two') RETURNING id");
    const { rows: users } = await pool.query(`INSERT INTO users(clerk_user_id,email) VALUES
      ('test-platform-1',' Person@Example.test '),('test-platform-2','person@example.test'),
      ('test-platform-3','removed@example.test'),('test-platform-4','no-membership@example.test') RETURNING id`);
    await pool.query("INSERT INTO memberships(user_id,organization_id) VALUES($1,$4),($2,$5),($3,$4)", [users[0].id, users[1].id, users[2].id, org.id, org2.id]);
    await pool.query("INSERT INTO membership_removals(user_id,organization_id,email) VALUES($1,$2,'removed@example.test')", [users[2].id, org.id]);
    assert.deepEqual((await pool.query(audienceSql)).rows.map(r => r.email), ["person@example.test"]);
    await ensureDeliveryReady();
    const configured = (await pool.query("SELECT webhook_secret FROM platform_email_settings")).rows[0].webhook_secret;
    assert.notEqual(configured, secret);
    await pool.query("UPDATE platform_email_settings SET weekly_enabled=true");
    await reconcileRecipients();
    await enrollWeekly();
    await enrollWeekly();
    assert.equal((await pool.query("SELECT count(*)::int n FROM platform_email_jobs")).rows[0].n, 1);
    let job = (await pool.query("SELECT * FROM platform_email_jobs ORDER BY id DESC LIMIT 1")).rows[0];
    const originalPayload = structuredClone(job.payload);
    await pool.query("UPDATE platform_email_tips SET subject='Edited only for future snapshots'");
    assert.deepEqual((await pool.query("SELECT payload FROM platform_email_jobs WHERE id=$1", [job.id])).rows[0].payload, originalPayload);
    failSend = true;
    await processPlatformOutbox(1);
    let retry = (await pool.query("SELECT * FROM platform_email_jobs WHERE id=$1", [job.id])).rows[0];
    assert.equal(retry.status, "queued");
    assert.match(retry.error, /rate limited/);
    failSend = false;
    await pool.query("UPDATE platform_email_jobs SET next_attempt=now()");
    await processPlatformOutbox(1);
    assert.deepEqual(sends[0], { ...originalPayload, idempotencyKey: `opsfix-platform-${job.key}` });
    const initialProviderId = (await pool.query("SELECT provider_id FROM platform_email_jobs WHERE id=$1", [job.id])).rows[0].provider_id;
    async function hook(eventId: string, providerId: string, valid = true, type = "email.sent") {
      const raw = Buffer.from(JSON.stringify({ type, data: { email_id: providerId } }));
      const ts = String(Math.floor(Date.now() / 1000));
      const sig = createHmac("sha256", Buffer.from("mock-webhook-secret")).update(`${eventId}.${ts}.`).update(raw).digest("base64");
      let status = 200, body: any;
      await platformEmailWebhook({ body: raw, get: (name: string) => ({ "svix-id": eventId, "svix-timestamp": ts, "svix-signature": valid ? `v1,${sig}` : "v1,invalid" })[name] } as any, {
        status(n: number) { status = n; return this; }, json(value: any) { body = value; return this; },
      } as any);
      return { status, body };
    }
    assert.equal((await hook("invalid", initialProviderId, false)).status, 401);
    assert.equal((await hook("too-early", initialProviderId)).status, 503);
    await pool.query("UPDATE platform_email_jobs SET scheduled_at=now()-interval '1 minute' WHERE id=$1", [job.id]);
    providerStates.set(initialProviderId, "sent");
    assert.equal((await hook("sent-first", initialProviderId)).status, 200);
    assert.equal((await pool.query("SELECT count(*)::int n FROM platform_email_jobs")).rows[0].n, 2);
    assert.equal((await hook("sent-first", initialProviderId)).status, 200);
    assert.equal((await pool.query("SELECT count(*)::int n FROM platform_email_jobs")).rows[0].n, 2);
    job = (await pool.query("SELECT * FROM platform_email_jobs ORDER BY id DESC LIMIT 1")).rows[0];
    const priorDue = new Date(job.scheduled_at).toISOString();
    await pool.query("UPDATE platform_email_settings SET weekly_enabled=false");
    await reconcileRecipients();
    await processPlatformOutbox(1);
    assert.equal((await pool.query("SELECT cancel_intent FROM platform_email_jobs WHERE id=$1", [job.id])).rows[0].cancel_intent, true);
    await pool.query("UPDATE platform_email_jobs SET next_attempt=now() WHERE id=$1", [job.id]);
    await processPlatformOutbox(1);
    assert.equal((await pool.query("SELECT status FROM platform_email_jobs WHERE id=$1", [job.id])).rows[0].status, "cancelled");
    assert.ok(cancelCount > 0);
    await pool.query("UPDATE platform_email_settings SET weekly_enabled=true");
    await enrollWeekly();
    const resumed = (await pool.query("SELECT * FROM platform_email_jobs ORDER BY id DESC LIMIT 1")).rows[0];
    assert.notEqual(resumed.id, job.id);
    assert.equal(new Date(resumed.scheduled_at).toISOString(), priorDue);
    assert.notEqual(resumed.key, job.key);
    raceRecipient = resumed.recipient_id;
    await processPlatformOutbox(1);
    const raced = (await pool.query("SELECT * FROM platform_email_jobs WHERE id=$1", [resumed.id])).rows[0];
    assert.ok(raced.provider_id);
    assert.equal(raced.cancel_intent, true);
    assert.equal(raced.status, "scheduled");
    raceRecipient = null;
    await processPlatformOutbox(1);
    await pool.query("UPDATE platform_email_jobs SET next_attempt=now() WHERE id=$1", [raced.id]);
    await processPlatformOutbox(1);
    assert.equal((await pool.query("SELECT status FROM platform_email_jobs WHERE id=$1", [raced.id])).rows[0].status, "cancelled");
    // Announcement snapshots remain independent of weekly opt-out.
    const { rows: [a] } = await pool.query("INSERT INTO platform_email_announcements(subject,body) VALUES('Notice','Actual administrator-authored content') RETURNING id");
    await scheduleAnnouncement(a.id, new Date(Date.now() + 86400_000));
    await assert.rejects(scheduleAnnouncement(a.id, new Date(Date.now() + 86400_000)), /Only a draft/);
    await pool.query("UPDATE platform_email_jobs SET first_attempt=now()-interval '25 hours' WHERE kind='announcement'");
    const sentBeforeReview = sends.length;
    await processPlatformOutbox(1);
    assert.equal(sends.length, sentBeforeReview);
    assert.equal((await pool.query("SELECT status FROM platform_email_jobs WHERE kind='announcement'")).rows[0].status, "review");
    // Bounces suppress both streams and survive subsequent reconciliation.
    assert.equal((await hook("bounce", initialProviderId, true, "email.bounced")).status, 200);
    const prefs = (await pool.query("SELECT weekly_tips,announcements FROM platform_email_recipients")).rows[0];
    assert.deepEqual(prefs, { weekly_tips: false, announcements: false });
    // A provider lacking webhook creation cannot enable delivery.
    await pool.query("UPDATE platform_email_settings SET webhook_secret=NULL,webhook_id=NULL");
    setResendProviderForTests({ async send() { throw new Error("must not send"); }, async get() { return {}; }, async cancel() {} });
    await assert.rejects(ensureDeliveryReady(), /does not support webhook/);
  } finally {
    setResendProviderForTests(null);
    pool.options.options = oldOptions;
    await pool.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await pool.end();
    globalThis.fetch = oldFetch;
    for (const [key, value] of Object.entries(originalEnv)) { if (value === undefined) delete process.env[key]; else process.env[key] = value; }
  }
});