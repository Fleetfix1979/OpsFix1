import assert from "node:assert/strict";
import test from "node:test";
import { createHmac, randomBytes } from "node:crypto";
import { createServer, request as httpRequest } from "node:http";
import express from "express";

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
  const { processPlatformOutbox, finishAnnouncements } = await import("../src/lib/platformEmailDelivery");
  const { listPlatformDeliveries, getPlatformDelivery, recoverPlatformDelivery } = await import("../src/lib/platformEmailRecovery");
  const { platformEmailWebhook, default: platformRouter } = await import("../src/routes/platformEmail");
  const secret = `whsec_${Buffer.from("mock-webhook-secret").toString("base64")}`;
  const sends: any[] = [];
  const providerStates = new Map<string, string>();
  const acceptedKeys = new Map<string, string>();
  let failSend = false, raceRecipient: number | null = null, cancelCount = 0;
  let rejectSend = false, ambiguousSend = false, unavailableGet = false;
  let loseResponse = false;
  let onGet: (() => Promise<void>) | undefined;
  let oldOptions: string | undefined;
  try {
    await pool.query(`CREATE SCHEMA ${schema}`);
    for (const table of ["organizations", "users", "memberships", "membership_removals", "platform_email_settings", "platform_email_tips", "platform_email_announcements", "platform_email_recipients", "platform_email_jobs", "platform_email_events", "platform_email_recovery_audit"]) {
      await pool.query(`CREATE TABLE ${schema}.${table} (LIKE public.${table} INCLUDING ALL)`);
    }
    oldOptions = pool.options.options;
    pool.options.options = `-c search_path=${schema},public`;
    // This is the only pre-existing connection; new pool connections inherit options.
    await pool.query(`SET search_path TO ${schema},public`);
    setResendProviderForTests({
      async createWebhook() { return { id: "mock-hook", signingSecret: secret }; },
      async send(payload) {
        if (ambiguousSend) throw new Error("timeout containing private@example.test");
        if (rejectSend) throw new ResendHttpError(422, "sensitive provider rejection with secret body");
        if (failSend) throw new ResendHttpError(429, "mock rate limit");
        const accepted = acceptedKeys.get(payload.idempotencyKey);
        if (accepted) return { id: accepted };
        sends.push(structuredClone(payload));
        if (raceRecipient) {
          await pool.query("UPDATE platform_email_recipients SET weekly_tips=false WHERE id=$1", [raceRecipient]);
          await pool.query("UPDATE platform_email_jobs SET cancel_intent=true WHERE recipient_id=$1 AND status='queued'", [raceRecipient]);
        }
        const id = `mock-email-${sends.length}`; providerStates.set(id, "scheduled"); acceptedKeys.set(payload.idempotencyKey, id);
        if (loseResponse) throw new Error("Accepted but response lost");
        return { id };
      },
      async get(id) { await onGet?.(); if (unavailableGet) throw new ResendHttpError(404, "private provider details"); return { last_event: providerStates.get(id) ?? "scheduled" }; },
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
    // Recovery never infers non-acceptance from age, no provider ID, or a GET 404.
    const legacy = (await pool.query("SELECT id FROM platform_email_jobs WHERE kind='announcement'")).rows[0].id;
    const beforeRecovery = sends.length;
    const reconciledLegacy = await recoverPlatformDelivery(legacy, "admin-test", "reconcile");
    assert.equal(reconciledLegacy.delivery.reconciliation, "no_provider_id");
    await assert.rejects(recoverPlatformDelivery(legacy, "admin-test", "retry", true), /non-acceptance/);
    assert.equal(sends.length, beforeRecovery);
    const { rows: [recoveryAnnouncement] } = await pool.query("INSERT INTO platform_email_announcements(subject,body) VALUES('Recovery','Immutable content') RETURNING id");
    await scheduleAnnouncement(recoveryAnnouncement.id, new Date(Date.now() + 86400_000));
    const recoverable = (await pool.query("SELECT * FROM platform_email_jobs WHERE announcement_id=$1", [recoveryAnnouncement.id])).rows[0];
    rejectSend = true;
    await processPlatformOutbox(1);
    let reviewed = await getPlatformDelivery(recoverable.id);
    assert.equal(reviewed.acceptance, "not_accepted");
    assert.equal(reviewed.failureCategory, "provider_rejected");
    assert.equal(reviewed.retryAllowed, true);
    await assert.rejects(recoverPlatformDelivery(recoverable.id, "admin-test", "retry"), /confirmation/);
    process.env.NODE_ENV = "development";
    await assert.rejects(recoverPlatformDelivery(recoverable.id, "admin-test", "retry", true), /production/);
    process.env.NODE_ENV = "test";
    await pool.query("UPDATE platform_email_recipients SET announcements=false WHERE id=$1", [recoverable.recipient_id]);
    await assert.rejects(recoverPlatformDelivery(recoverable.id, "admin-test", "retry", true), /opted out/);
    await pool.query("UPDATE platform_email_recipients SET announcements=true,suppressed=true WHERE id=$1", [recoverable.recipient_id]);
    await assert.rejects(recoverPlatformDelivery(recoverable.id, "admin-test", "retry", true), /suppressed/);
    await pool.query("UPDATE platform_email_recipients SET suppressed=false WHERE id=$1", [recoverable.recipient_id]);
    await pool.query("UPDATE platform_email_jobs SET cancel_intent=true WHERE id=$1", [recoverable.id]);
    await assert.rejects(recoverPlatformDelivery(recoverable.id, "admin-test", "retry", true), /Cancellation/);
    await pool.query("UPDATE platform_email_jobs SET cancel_intent=false WHERE id=$1", [recoverable.id]);
    await pool.query("UPDATE platform_email_announcements SET status='cancelled' WHERE id=$1", [recoveryAnnouncement.id]);
    await assert.rejects(recoverPlatformDelivery(recoverable.id, "admin-test", "retry", true), /no longer scheduled/);
    await pool.query("UPDATE platform_email_announcements SET status='scheduled' WHERE id=$1", [recoveryAnnouncement.id]);
    await pool.query("INSERT INTO membership_removals(organization_id,user_id,email) VALUES($1,$3,'person@example.test'),($2,$4,'person@example.test')", [org.id, org2.id, users[0].id, users[1].id]);
    await assert.rejects(recoverPlatformDelivery(recoverable.id, "admin-test", "retry", true), /active membership/);
    await pool.query("DELETE FROM membership_removals WHERE email='person@example.test'");
    const firstAttempt = (await pool.query("SELECT first_attempt FROM platform_email_jobs WHERE id=$1", [recoverable.id])).rows[0].first_attempt;
    await pool.query("UPDATE platform_email_jobs SET first_attempt=now()-interval '24 hours' WHERE id=$1", [recoverable.id]);
    await assert.rejects(recoverPlatformDelivery(recoverable.id, "admin-test", "retry", true), /window has expired/);
    await pool.query("UPDATE platform_email_jobs SET first_attempt=$2 WHERE id=$1", [recoverable.id, firstAttempt]);
    assert.equal(sends.length, beforeRecovery);
    rejectSend = false;
    const simultaneous = await Promise.allSettled([
      recoverPlatformDelivery(recoverable.id, "admin-test", "retry", true),
      recoverPlatformDelivery(recoverable.id, "admin-test", "retry", true),
    ]);
    assert.equal(simultaneous.filter(r => r.status === "fulfilled").length, 1);
    await processPlatformOutbox(1);
    assert.equal(sends.length, beforeRecovery + 1);
    assert.deepEqual(sends.at(-1), { ...recoverable.payload, idempotencyKey: `opsfix-platform-${recoverable.key}` });
    const recoveredRow = (await pool.query("SELECT * FROM platform_email_jobs WHERE id=$1", [recoverable.id])).rows[0];
    assert.deepEqual(recoveredRow.payload, recoverable.payload);
    assert.equal(recoveredRow.key, recoverable.key);
    assert.equal(recoveredRow.first_attempt.toISOString(), firstAttempt.toISOString());
    await assert.rejects(recoverPlatformDelivery(recoverable.id, "admin-test", "retry", true), /accepted/);
    unavailableGet = true;
    assert.equal((await recoverPlatformDelivery(recoverable.id, "admin-test", "reconcile")).delivery.reconciliation, "provider_unavailable");
    await assert.rejects(recoverPlatformDelivery(recoverable.id, "admin-test", "retry", true), /accepted/);
    unavailableGet = false;
    assert.equal((await recoverPlatformDelivery(recoverable.id, "admin-test", "reconcile")).delivery.reconciliation, "scheduled");
    // A recovery lookup holds the same cross-instance lock as delivery workers.
    let releaseGet!: () => void, startedGet!: () => void;
    const getStarted = new Promise<void>(resolve => { startedGet = resolve; });
    const getReleased = new Promise<void>(resolve => { releaseGet = resolve; });
    onGet = async () => { startedGet(); await getReleased; };
    const pendingReconcile = recoverPlatformDelivery(recoverable.id, "admin-test", "reconcile");
    await getStarted;
    try {
      await assert.rejects(recoverPlatformDelivery(recoverable.id, "admin-test", "retry", true), /busy/);
      await processPlatformOutbox(1);
      assert.equal(sends.length, beforeRecovery + 1);
    } finally { releaseGet(); await pendingReconcile; onGet = undefined; }
    // A timeout followed by a 422 is still ambiguous, not evidence of rejection.
    const { rows: [ambiguousAnnouncement] } = await pool.query("INSERT INTO platform_email_announcements(subject,body) VALUES('Ambiguous','No blind resend') RETURNING id");
    await scheduleAnnouncement(ambiguousAnnouncement.id, new Date(Date.now() + 86400_000));
    const ambiguous = (await pool.query("SELECT * FROM platform_email_jobs WHERE announcement_id=$1", [ambiguousAnnouncement.id])).rows[0];
    ambiguousSend = true;
    await processPlatformOutbox(1);
    ambiguousSend = false; rejectSend = true;
    await pool.query("UPDATE platform_email_jobs SET next_attempt=now() WHERE id=$1", [ambiguous.id]);
    await processPlatformOutbox(1);
    rejectSend = false;
    assert.equal((await getPlatformDelivery(ambiguous.id)).acceptance, "ambiguous");
    await assert.rejects(recoverPlatformDelivery(ambiguous.id, "admin-test", "retry", true), /non-acceptance/);
    await pool.query("UPDATE platform_email_jobs SET first_attempt=now()-interval '25 hours' WHERE id=$1", [ambiguous.id]);
    await recoverPlatformDelivery(ambiguous.id, "admin-test", "reconcile");
    await assert.rejects(recoverPlatformDelivery(ambiguous.id, "admin-test", "retry", true), /non-acceptance/);
    // Cancel intent with ambiguous acceptance must not replay even inside the window.
    await pool.query("UPDATE platform_email_jobs SET status='queued',cancel_intent=true,first_attempt=now(),next_attempt=now() WHERE id=$1", [ambiguous.id]);
    await processPlatformOutbox(1);
    assert.equal(sends.length, beforeRecovery + 1);
    const page = await listPlatformDeliveries(2);
    assert.equal(page.deliveries.length, 2);
    assert.ok(page.nextCursor);
    const secondPage = await listPlatformDeliveries(2, page.nextCursor!);
    assert.ok(secondPage.deliveries.every(j => j.id < page.nextCursor!));
    const selectedIds = secondPage.deliveries.map(j => j.id);
    const stateBeforeLookup = (await pool.query("SELECT * FROM platform_email_jobs ORDER BY id")).rows;
    const auditBeforeLookup = (await pool.query("SELECT * FROM platform_email_recovery_audit ORDER BY id")).rows;
    const focused = await listPlatformDeliveries(1, undefined, selectedIds);
    assert.deepEqual(focused.deliveries.map(j => j.id), selectedIds.slice(0, 1));
    assert.ok(focused.nextCursor);
    const focusedNext = await listPlatformDeliveries(1, focused.nextCursor!, selectedIds);
    assert.deepEqual(focusedNext.deliveries.map(j => j.id), selectedIds.slice(1));
    assert.equal(focusedNext.nextCursor, null);
    assert.deepEqual((await listPlatformDeliveries(50, undefined, [2147483647])).deliveries, []);
    assert.deepEqual((await pool.query("SELECT * FROM platform_email_jobs ORDER BY id")).rows, stateBeforeLookup);
    assert.deepEqual((await pool.query("SELECT * FROM platform_email_recovery_audit ORDER BY id")).rows, auditBeforeLookup);
    for (const secretValue of ["example.test", "sensitive provider", "secret body", '"payload"', '"key"', '"provider_id"', '"token"']) {
      assert.ok(!JSON.stringify(focused).includes(secretValue), secretValue);
    }
    const serialized = JSON.stringify(await listPlatformDeliveries(100));
    for (const secretValue of ["example.test", "sensitive provider", "secret body", '"payload"', '"key"', '"provider_id"', '"token"']) assert.ok(!serialized.includes(secretValue), secretValue);
    const auditRows = (await pool.query("SELECT * FROM platform_email_recovery_audit WHERE job_id=$1", [recoverable.id])).rows;
    assert.equal(auditRows.filter(a => a.action === "retry" && a.outcome === "queued").length, 1);
    assert.ok(auditRows.every(a => a.actor_id === "admin-test"));
    assert.ok(auditRows.some(a => !a.confirmed && a.outcome === "blocked"));
    // Provider accepted, connection failed: manual recovery never sends; the ordinary
    // worker can only replay the same key within its original safety window.
    const { rows: [lostAnnouncement] } = await pool.query("INSERT INTO platform_email_announcements(subject,body) VALUES('Lost response','One logical message') RETURNING id");
    await scheduleAnnouncement(lostAnnouncement.id, new Date(Date.now() + 86400_000));
    const lost = (await pool.query("SELECT * FROM platform_email_jobs WHERE announcement_id=$1", [lostAnnouncement.id])).rows[0];
    const beforeLost = sends.length;
    loseResponse = true;
    await processPlatformOutbox(1);
    loseResponse = false;
    assert.equal(sends.length, beforeLost + 1);
    assert.equal((await getPlatformDelivery(lost.id)).acceptance, "ambiguous");
    await recoverPlatformDelivery(lost.id, "admin-test", "reconcile");
    assert.equal(sends.length, beforeLost + 1);
    await pool.query("UPDATE platform_email_jobs SET next_attempt=now() WHERE id=$1", [lost.id]);
    await processPlatformOutbox(1);
    assert.equal(sends.length, beforeLost + 1);
    assert.equal((await getPlatformDelivery(lost.id)).acceptance, "accepted");
    // Losing another accepted response beyond the window must leave the job in review.
    const { rows: [expiredAnnouncement] } = await pool.query("INSERT INTO platform_email_announcements(subject,body) VALUES('Expired','No second message') RETURNING id");
    await scheduleAnnouncement(expiredAnnouncement.id, new Date(Date.now() + 86400_000));
    const expired = (await pool.query("SELECT * FROM platform_email_jobs WHERE announcement_id=$1", [expiredAnnouncement.id])).rows[0];
    loseResponse = true;
    await processPlatformOutbox(1);
    loseResponse = false;
    const acceptedBeforeExpiry = sends.length;
    await pool.query("UPDATE platform_email_jobs SET first_attempt=now()-interval '25 hours',next_attempt=now() WHERE id=$1", [expired.id]);
    await processPlatformOutbox(1);
    await recoverPlatformDelivery(expired.id, "admin-test", "reconcile");
    await assert.rejects(recoverPlatformDelivery(expired.id, "admin-test", "retry", true), /non-acceptance/);
    assert.equal(sends.length, acceptedBeforeExpiry);
    // Opt-out after confirmation but before dispatch still cancels without a send.
    const { rows: [optoutAnnouncement] } = await pool.query("INSERT INTO platform_email_announcements(subject,body) VALUES('Opt-out race','Must not send') RETURNING id");
    await scheduleAnnouncement(optoutAnnouncement.id, new Date(Date.now() + 86400_000));
    const optout = (await pool.query("SELECT * FROM platform_email_jobs WHERE announcement_id=$1", [optoutAnnouncement.id])).rows[0];
    rejectSend = true;
    await processPlatformOutbox(1);
    rejectSend = false;
    await recoverPlatformDelivery(optout.id, "admin-test", "retry", true);
    await pool.query("UPDATE platform_email_recipients SET announcements=false WHERE id=$1", [optout.recipient_id]);
    await processPlatformOutbox(1);
    assert.equal(sends.length, acceptedBeforeExpiry);
    assert.equal((await getPlatformDelivery(optout.id)).cancelIntent, true);
    await pool.query("UPDATE platform_email_recipients SET announcements=true WHERE id=$1", [optout.recipient_id]);
    // A partially completed announcement remains a valid source for its own
    // rejected snapshot, without resending the already successful recipient.
    await pool.query("INSERT INTO memberships(user_id,organization_id) VALUES($1,$2)", [users[3].id, org.id]);
    await reconcileRecipients();
    await pool.query("UPDATE platform_email_recipients SET weekly_tips=false WHERE email='no-membership@example.test'");
    const { rows: [partialAnnouncement] } = await pool.query("INSERT INTO platform_email_announcements(subject,body) VALUES('Partial completion','Retain independent delivery recovery') RETURNING id");
    await scheduleAnnouncement(partialAnnouncement.id, new Date(Date.now() + 86400_000));
    const partialJobs = (await pool.query("SELECT * FROM platform_email_jobs WHERE announcement_id=$1 ORDER BY id", [partialAnnouncement.id])).rows;
    assert.equal(partialJobs.length, 2);
    const [successfulJob, rejectedJob] = partialJobs;
    const beforePartial = sends.length;
    await processPlatformOutbox(1);
    assert.equal(sends.length, beforePartial + 1);
    rejectSend = true;
    await processPlatformOutbox(1);
    rejectSend = false;
    assert.equal((await getPlatformDelivery(rejectedJob.id)).acceptance, "not_accepted");
    // Establish the terminal-success fixture while retaining the rejected
    // recipient's future immutable snapshot and original first-attempt window.
    await pool.query("UPDATE platform_email_jobs SET status='sent' WHERE id=$1", [successfulJob.id]);
    await finishAnnouncements();
    assert.equal((await pool.query("SELECT status FROM platform_email_announcements WHERE id=$1", [partialAnnouncement.id])).rows[0].status, "sent");
    assert.equal((await getPlatformDelivery(rejectedJob.id)).retryAllowed, true);
    await assert.rejects(recoverPlatformDelivery(rejectedJob.id, "admin-test", "retry"), /confirmation/);
    await recoverPlatformDelivery(rejectedJob.id, "admin-test", "retry", true);
    await processPlatformOutbox(1);
    assert.equal(sends.length, beforePartial + 2);
    assert.deepEqual(sends.at(-1), { ...rejectedJob.payload, idempotencyKey: `opsfix-platform-${rejectedJob.key}` });
    assert.equal(sends.filter(s => s.idempotencyKey === `opsfix-platform-${successfulJob.key}`).length, 1);
    assert.equal(sends.filter(s => s.idempotencyKey === `opsfix-platform-${rejectedJob.key}`).length, 1);
    await assert.rejects(recoverPlatformDelivery(rejectedJob.id, "admin-test", "retry", true), /accepted/);
    const recoveredPartial = (await pool.query("SELECT * FROM platform_email_jobs WHERE id=$1", [rejectedJob.id])).rows[0];
    assert.deepEqual(recoveredPartial.payload, rejectedJob.payload);
    assert.equal(recoveredPartial.key, rejectedJob.key);
    assert.equal(recoveredPartial.scheduled_at.toISOString(), rejectedJob.scheduled_at.toISOString());
    providerStates.set(recoveredRow.provider_id, "bounced");
    await recoverPlatformDelivery(recoverable.id, "admin-test", "reconcile");
    assert.equal((await pool.query("SELECT suppressed FROM platform_email_recipients WHERE id=$1", [recoverable.recipient_id])).rows[0].suppressed, true);
    // Bounces suppress both streams and survive subsequent reconciliation.
    assert.equal((await hook("bounce", initialProviderId, true, "email.bounced")).status, 200);
    const prefs = (await pool.query("SELECT weekly_tips,announcements FROM platform_email_recipients WHERE id=$1", [recoverable.recipient_id])).rows[0];
    assert.deepEqual(prefs, { weekly_tips: false, announcements: false });
    // Exercise actual routing with synthetic Clerk-authenticated identities. All
    // provider calls remain mocked; the HTTP server is local to this test only.
    const { clerkClient } = await import("@clerk/express");
    const oldAllowlist = process.env.OPSFIX_PLATFORM_ADMIN_EMAILS;
    process.env.OPSFIX_PLATFORM_ADMIN_EMAILS = "admin@example.test";
    let identity: "anonymous" | "owner" | "unverified" | "admin" = "anonymous";
    const getUserMock = t.mock.method(clerkClient.users, "getUser", async () => ({
      emailAddresses: [{ emailAddress: identity === "owner" ? "owner@example.test" : "admin@example.test", verification: { status: identity === "unverified" ? "unverified" : "verified" } }],
    }));
    const app = express();
    app.use(express.json());
    app.use((req, _res, next) => {
      // Match the branded handler installed by Clerk middleware, not client input.
      Object.assign(req, { auth: Object.assign(() => ({ userId: identity === "anonymous" ? null : "synthetic-admin", tokenType: "session_token" }), { [Symbol.for("@clerk/express.auth")]: true }) });
      next();
    });
    app.use(platformRouter);
    const server = createServer(app);
    await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    const route = (path: string, method = "GET", body?: unknown) => new Promise<{status: number; body: any}>((resolve, reject) => {
      const req = httpRequest({ hostname: "127.0.0.1", port: address.port, path, method, headers: { "content-type": "application/json" } }, res => {
        let data = ""; res.on("data", chunk => { data += chunk; }); res.on("end", () => {
          try { resolve({ status: res.statusCode!, body: JSON.parse(data) }); } catch (e) { reject(e); }
        });
      });
      req.on("error", reject); req.end(body === undefined ? undefined : JSON.stringify(body));
    });
    try {
      for (const who of ["anonymous", "owner", "unverified"] as const) {
        identity = who;
        assert.equal((await route("/deliveries")).status, 403);
        assert.equal((await route(`/deliveries?jobIds=${legacy}`)).status, 403);
        assert.equal((await route(`/deliveries/${legacy}/reconcile`, "POST", {})).status, 403);
        assert.equal((await route(`/deliveries/${legacy}/retry`, "POST", { confirm: true })).status, 403);
      }
      identity = "admin";
      assert.equal((await route("/deliveries")).status, 200);
      assert.equal((await route("/deliveries?limit=101")).status, 400);
      const lookup = await route(`/deliveries?jobIds=${legacy}`);
      assert.equal(lookup.status, 200);
      assert.deepEqual(lookup.body.deliveries.map((j: { id: number }) => j.id), [legacy]);
      for (const ids of ["", "0", "-1", "1.5", "1,,2", "2147483648", "1&jobIds=2", Array(101).fill("1").join(",")]) {
        assert.equal((await route(`/deliveries?jobIds=${ids}`)).status, 400, ids);
      }
      assert.equal((await route("/deliveries/not-an-id/reconcile", "POST", {})).status, 400);
      assert.equal((await route("/deliveries/2147483647/reconcile", "POST", {})).status, 404);
      assert.equal((await route(`/deliveries/${legacy}/retry`, "POST", { confirm: "true" })).status, 400);
      assert.equal((await route(`/deliveries/${legacy}/reconcile`, "POST", {})).status, 200);
      const token = (await pool.query("SELECT token FROM platform_email_recipients WHERE id=$1", [recoverable.recipient_id])).rows[0].token;
      process.env.NODE_ENV = "development"; // preference writes must not kick test sends
      const resubscribe = await route(`/preferences?token=${token}`, "PATCH", { weeklyTips: true, announcements: true });
      assert.equal(resubscribe.status, 200);
      assert.deepEqual(resubscribe.body, { weeklyTips: false, announcements: false });
    } finally {
      process.env.NODE_ENV = "test";
      await new Promise<void>((resolve, reject) => server.close(e => e ? reject(e) : resolve()));
      getUserMock.mock.restore();
      if (oldAllowlist === undefined) delete process.env.OPSFIX_PLATFORM_ADMIN_EMAILS; else process.env.OPSFIX_PLATFORM_ADMIN_EMAILS = oldAllowlist;
    }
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