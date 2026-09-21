import { pool } from "@workspace/db";
import { audienceSql, requireProductionDelivery } from "./platformEmailStore";
import { observeProvider, recordProviderStatus } from "./platformEmailDelivery";

export class RecoveryError extends Error {
  constructor(public readonly status: number, message: string) { super(message); }
}

// One acknowledgement per immutable job, shared by administrators. Read-only
// reconciliation must not re-alert the same ambiguous delivery on every poll.
const attentionSql = `SELECT j.id, COALESCE(j.first_attempt,j.scheduled_at) AS since
  FROM platform_email_jobs j
  WHERE (j.status IN ('review','failed')
    OR (j.status NOT IN ('sent','cancelled') AND j.acceptance='ambiguous')
    OR (j.status IN ('queued','scheduled') AND j.scheduled_at <= now() - interval '24 hours'))
  AND NOT EXISTS (SELECT 1 FROM platform_email_recovery_audit a
    WHERE a.job_id=j.id AND a.action='acknowledge_alert')`;

export async function getPlatformDeliveryAlerts() {
  const { rows: [summary] } = await pool.query(`WITH attention AS (${attentionSql})
    SELECT count(*)::int AS count, min(since) AS "oldestAt",
      ARRAY(SELECT id FROM attention ORDER BY since,id LIMIT 100) AS "jobIds"
    FROM attention`);
  return summary;
}

export async function acknowledgePlatformDeliveryAlerts(jobIds: number[], actorId: string) {
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    // Separate from the sender lock: acknowledgement never touches delivery state.
    await c.query("SELECT pg_advisory_xact_lock(74189202)");
    await c.query(`INSERT INTO platform_email_recovery_audit(job_id,actor_id,action,outcome,confirmed)
      SELECT id,$2,'acknowledge_alert','acknowledged',false FROM (${attentionSql}) attention
      WHERE id=ANY($1::integer[])`, [jobIds, actorId]);
    await c.query("COMMIT");
  } catch (e) { await c.query("ROLLBACK"); throw e; }
  finally { c.release(); }
  return getPlatformDeliveryAlerts();
}

// Deliberately exclude payload, recipient address/token, key and provider error text.
const reviewSql = `SELECT j.id,j.recipient_id,j.kind,j.announcement_id,j.status,j.scheduled_at,
  j.attempts,j.first_attempt,j.cancel_intent,j.provider_id IS NOT NULL AS has_provider_id,
  j.acceptance,j.reconciliation,j.reconciled_at,j.lease_until,
  r.suppressed,
  (NOT r.suppressed AND CASE WHEN j.kind='weekly' THEN r.weekly_tips ELSE r.announcements END
    AND EXISTS(SELECT 1 FROM (${audienceSql}) a WHERE a.email=r.email)) AS recipient_eligible,
  CASE WHEN j.kind='weekly' THEN COALESCE(s.weekly_enabled,false)
    ELSE EXISTS(SELECT 1 FROM platform_email_announcements a WHERE a.id=j.announcement_id AND a.status IN ('scheduled','sent')) END AS source_active,
  (s.webhook_id IS NOT NULL AND s.webhook_secret IS NOT NULL) AS configured
  FROM platform_email_jobs j JOIN platform_email_recipients r ON r.id=j.recipient_id
  LEFT JOIN platform_email_settings s ON s.id=1`;

function blockedReason(j: Record<string, any>): string | null {
  if (j.cancel_intent) return "Cancellation was requested; this delivery cannot be retried.";
  if (j.suppressed) return "Recipient is suppressed after a bounce or complaint.";
  if (!j.recipient_eligible) return "Recipient has opted out or no longer has active membership.";
  if (!j.source_active) return "Weekly delivery is paused or the announcement is no longer scheduled.";
  if (j.has_provider_id || j.acceptance === "accepted") return "The provider accepted this delivery; resending is not safe.";
  if (!["failed", "review"].includes(j.status)) return "Only failed or review deliveries can be retried.";
  if (j.acceptance !== "not_accepted") return "Provider non-acceptance has not been established; resending is not safe.";
  if (!j.first_attempt || Date.now() - new Date(j.first_attempt).getTime() >= 23 * 3600_000) return "The safe provider idempotency window has expired.";
  if (new Date(j.scheduled_at).getTime() <= Date.now() + 60_000) return "The immutable delivery schedule is no longer in the future.";
  if (j.lease_until && new Date(j.lease_until).getTime() > Date.now()) return "Delivery is being processed; try again later.";
  if (!j.configured) return "Verified provider webhook configuration is required.";
  try { requireProductionDelivery(); } catch { return "Retries are available only in the published production app."; }
  return null;
}

async function view(j: Record<string, any>) {
  const retryBlockedReason = blockedReason(j);
  const { rows: audit } = await pool.query(`SELECT action,outcome,confirmed,created_at AS "createdAt"
    FROM platform_email_recovery_audit WHERE job_id=$1 ORDER BY id DESC LIMIT 20`, [j.id]);
  return {
    id: j.id, recipientId: j.recipient_id, kind: j.kind, announcementId: j.announcement_id,
    status: j.status, scheduledAt: j.scheduled_at, attempts: j.attempts,
    firstAttempt: j.first_attempt, cancelIntent: j.cancel_intent, hasProviderId: j.has_provider_id,
    failureCategory: j.acceptance === "not_accepted" ? "provider_rejected"
      : j.status === "review" || j.acceptance === "ambiguous" ? "acceptance_unresolved"
      : j.status === "failed" ? "provider_failure" : null,
    acceptance: j.acceptance, reconciliation: j.reconciliation, reconciledAt: j.reconciled_at,
    retryAllowed: retryBlockedReason === null, retryBlockedReason, audit,
  };
}

export async function listPlatformDeliveries(limit = 50, before?: number, jobIds?: number[]) {
  const { rows } = await pool.query(`${reviewSql} WHERE ($1::integer IS NULL OR j.id<$1)
    AND ($3::integer[] IS NULL OR j.id=ANY($3::integer[]))
    ORDER BY j.id DESC LIMIT $2`, [before ?? null, limit + 1, jobIds ?? null]);
  const hasMore = rows.length > limit;
  const page = rows.slice(0, limit);
  return { deliveries: await Promise.all(page.map(view)), nextCursor: hasMore ? page.at(-1)!.id as number : null };
}

export async function getPlatformDelivery(id: number) {
  const { rows: [j] } = await pool.query(`${reviewSql} WHERE j.id=$1`, [id]);
  if (!j) throw new RecoveryError(404, "Delivery not found");
  return view(j);
}

/** Shares the outbox's cross-instance lock; no HTTP request can race a worker send.
 * Reconciliation is GET-only. Resend has no read-only lookup by idempotency key:
 * missing IDs and 404s therefore never establish non-acceptance.
 */
export async function recoverPlatformDelivery(id: number, actorId: string, action: "reconcile" | "retry", confirm = false) {
  const c = await pool.connect();
  let locked = false;
  try {
    const { rows: [lock] } = await c.query("SELECT pg_try_advisory_lock(74189201) AS locked");
    locked = lock.locked;
    if (!locked) throw new RecoveryError(409, "Delivery processing is busy; try again later.");
    const { rows: [job] } = await c.query("SELECT id,recipient_id,provider_id FROM platform_email_jobs WHERE id=$1", [id]);
    if (!job) throw new RecoveryError(404, "Delivery not found");
    const { rows: [audit] } = await c.query(`INSERT INTO platform_email_recovery_audit(job_id,actor_id,action,outcome,confirmed)
      VALUES($1,$2,$3,'started',$4) RETURNING id`, [id, actorId, action, confirm === true]);
    if (action === "reconcile") {
      let result = "no_provider_id";
      if (job.provider_id) {
        try {
          const observed = await observeProvider(id, job.provider_id);
          result = ["scheduled", "sent", "failed", "cancelled"].includes(observed) ? observed : "unknown";
          await recordProviderStatus(id, result);
        } catch { result = "provider_unavailable"; }
      }
      await c.query("BEGIN");
      try {
        await c.query(`UPDATE platform_email_jobs SET reconciliation=$2,reconciled_at=now(),
          acceptance=CASE WHEN provider_id IS NOT NULL THEN 'accepted' ELSE acceptance END WHERE id=$1`, [id, result]);
        await c.query("UPDATE platform_email_recovery_audit SET outcome=$2 WHERE id=$1", [audit.id, result]);
        await c.query("COMMIT");
      } catch (e) { await c.query("ROLLBACK"); throw e; }
    } else {
      // Recipient-first order matches preferences transactions. Consent changes remain
      // independent from this advisory lock and cannot be overwritten by recovery.
      await c.query("BEGIN");
      let reason: string | null;
      try {
        await c.query("SELECT id FROM platform_email_recipients WHERE id=$1 FOR UPDATE", [job.recipient_id]);
        await c.query("SELECT id FROM platform_email_jobs WHERE id=$1 FOR UPDATE", [id]);
        const { rows: [fresh] } = await c.query(`${reviewSql} WHERE j.id=$1`, [id]);
        reason = confirm === true ? blockedReason(fresh) : "Explicit confirmation is required.";
        if (!reason) {
          // Never reset first_attempt, change the snapshot/key, or clear cancellation.
          await c.query("UPDATE platform_email_jobs SET status='queued',next_attempt=now(),error=NULL WHERE id=$1", [id]);
        }
        await c.query("UPDATE platform_email_recovery_audit SET outcome=$2 WHERE id=$1", [audit.id, reason ? "blocked" : "queued"]);
        await c.query("COMMIT");
      } catch (e) { await c.query("ROLLBACK"); throw e; }
      if (reason) throw new RecoveryError(confirm === true ? 409 : 400, reason);
    }
    return { delivery: await getPlatformDelivery(id) };
  } finally {
    if (locked) await c.query("SELECT pg_advisory_unlock(74189201)");
    c.release();
  }
}