import assert from "node:assert/strict";
import test from "node:test";
import { randomBytes } from "node:crypto";

test("delivery attention is global, durable, deduplicated and never changes a delivery", async (t) => {
  if (!process.env.DATABASE_URL || process.env.NODE_ENV === "production") {
    t.skip("Development database required"); return;
  }
  const { pool } = await import("@workspace/db");
  const { getPlatformDeliveryAlerts, acknowledgePlatformDeliveryAlerts } = await import("../src/lib/platformEmailRecovery");
  const schema = `email_alert_test_${randomBytes(8).toString("hex")}`;
  const options = pool.options.options;
  const fetchBefore = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error("Alerts must not call a provider"); };
  try {
    await pool.query(`CREATE SCHEMA ${schema}`);
    await pool.query(`CREATE TABLE ${schema}.platform_email_jobs
      (id serial PRIMARY KEY, status text, acceptance text, scheduled_at timestamptz, first_attempt timestamptz)`);
    await pool.query(`CREATE TABLE ${schema}.platform_email_recovery_audit
      (id serial PRIMARY KEY, job_id integer, actor_id text, action text, outcome text, confirmed boolean, created_at timestamptz DEFAULT now())`);
    pool.options.options = `-c search_path=${schema}`;
    await pool.query(`SET search_path TO ${schema}`);
    await pool.query(`INSERT INTO platform_email_jobs(status,acceptance,scheduled_at)
      VALUES ('review','ambiguous',now()), ('failed','not_accepted',now()),
      ('queued','unknown',now()-interval '25 hours'), ('scheduled','accepted',now()-interval '25 hours'),
      ('sent','ambiguous',now()-interval '25 hours'), ('cancelled','ambiguous',now()),
      ('queued','unknown',now()), ('scheduled','accepted',now()+interval '1 day')`);
    const original = (await pool.query("SELECT * FROM platform_email_jobs ORDER BY id")).rows;
    const alerts = await getPlatformDeliveryAlerts();
    assert.equal(alerts.count, 4);
    assert.deepEqual([...alerts.jobIds].sort(), [1, 2, 3, 4]);
    assert.deepEqual(Object.keys(alerts).sort(), ["count", "jobIds", "oldestAt"]);
    assert.deepEqual(await getPlatformDeliveryAlerts(), alerts);
    await Promise.all([
      acknowledgePlatformDeliveryAlerts([1, 2, 3, 4], "admin-a"),
      acknowledgePlatformDeliveryAlerts([1, 2, 3, 4], "admin-b"),
    ]);
    assert.equal((await getPlatformDeliveryAlerts()).count, 0);
    assert.equal((await pool.query("SELECT count(*)::int AS n FROM platform_email_recovery_audit")).rows[0].n, 4);
    assert.deepEqual((await pool.query("SELECT * FROM platform_email_jobs ORDER BY id")).rows, original);
    await pool.query("UPDATE platform_email_jobs SET acceptance='accepted' WHERE id=1");
    assert.equal((await getPlatformDeliveryAlerts()).count, 0, "reconciliation cannot re-alert an acknowledged job");
    await pool.query(`INSERT INTO platform_email_jobs(status,acceptance,scheduled_at)
      SELECT 'review','ambiguous',now() FROM generate_series(1,105)`);
    const batch = await getPlatformDeliveryAlerts();
    assert.equal(batch.count, 105);
    assert.equal(batch.jobIds.length, 100);
    await acknowledgePlatformDeliveryAlerts(batch.jobIds, "admin-a");
    assert.equal((await getPlatformDeliveryAlerts()).count, 5, "unseen jobs are not acknowledged");
  } finally {
    globalThis.fetch = fetchBefore;
    pool.options.options = options;
    await pool.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await pool.end();
  }
});