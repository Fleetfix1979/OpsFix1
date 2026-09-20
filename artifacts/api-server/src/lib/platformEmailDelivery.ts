import { pool } from "@workspace/db";
import { randomUUID } from "node:crypto";
import { eligible, enrollWeekly, reconcileRecipients, requireProductionDelivery } from "./platformEmailStore";
import { providerStatus, resendProvider, ResendHttpError } from "./resendProvider";
import { logger } from "./logger";

type SendPayload = Parameters<ReturnType<typeof resendProvider>["send"]>[0];
let working = false;

export async function recordProviderStatus(id: number, status: string): Promise<void> {
  if (!["sent", "failed", "cancelled", "scheduled"].includes(status)) return;
  // Never downgrade a terminal delivery from a late queued/scheduled observation.
  await pool.query(`UPDATE platform_email_jobs SET status=$2,
    next_attempt=now()+interval '10 minutes',error=NULL
    WHERE id=$1 AND ($2<>'sent' OR scheduled_at<=now())
    AND (status NOT IN ('sent','failed','cancelled') OR $2='failed')`, [id, status]);
}

export async function observeProvider(id: number, providerId: string): Promise<string> {
  const body = await resendProvider().get(providerId);
  const rawStatus = String(body.last_event ?? body.status ?? "").toLowerCase().replace(/^email\./, "");
  if (["bounced", "complained"].includes(rawStatus)) {
    // Webhook-loss recovery must preserve suppression, not just mark one job failed.
    await pool.query(`UPDATE platform_email_recipients SET weekly_tips=false,announcements=false,suppressed=true
      WHERE id=(SELECT recipient_id FROM platform_email_jobs WHERE id=$1)`, [id]);
    await pool.query(`UPDATE platform_email_jobs SET cancel_intent=true,next_attempt=now()
      WHERE recipient_id=(SELECT recipient_id FROM platform_email_jobs WHERE id=$1)
      AND status NOT IN ('sent','cancelled')`, [id]);
  }
  return rawStatus ? providerStatus({ ...body, last_event: rawStatus }) : "unknown";
}

export async function finishAnnouncements(): Promise<void> {
  await pool.query(`UPDATE platform_email_announcements a SET status='sent'
    WHERE a.status='scheduled' AND EXISTS(SELECT 1 FROM platform_email_jobs j WHERE j.announcement_id=a.id AND j.status='sent')
    AND NOT EXISTS(SELECT 1 FROM platform_email_jobs j WHERE j.announcement_id=a.id AND j.status NOT IN ('sent','failed','cancelled'))`);
}

/** Durable leases are shared by all autoscale instances. Provider payload and key never change. */
export async function processPlatformOutbox(limit = 25): Promise<void> {
  requireProductionDelivery();
  const c = await pool.connect();
  try {
    // Global lock also serializes rate limiting across concurrent webhook and admin requests.
    const { rows: [lock] } = await c.query("SELECT pg_try_advisory_lock(74189201) AS locked");
    if (!lock.locked) return;
    try {
      for (let i = 0; i < limit; i++) {
        const { rows: [job] } = await c.query(`UPDATE platform_email_jobs SET lease_until=now()+interval '2 minutes',attempts=attempts+1
          WHERE id=(SELECT id FROM platform_email_jobs WHERE next_attempt<=now()
            AND (lease_until IS NULL OR lease_until<now())
            AND (status IN ('queued','scheduled') OR (cancel_intent AND provider_id IS NOT NULL AND status NOT IN ('sent','failed','cancelled')))
            ORDER BY cancel_intent DESC,next_attempt,id FOR UPDATE SKIP LOCKED LIMIT 1) RETURNING *`);
        if (!job) break;
        try {
          const sourceActive = job.kind !== "announcement" || (await c.query("SELECT 1 FROM platform_email_announcements WHERE id=$1 AND status IN ('scheduled','sent')", [job.announcement_id])).rowCount;
          if (!sourceActive || !await eligible(job.recipient_id, job.kind)) {
            await c.query("UPDATE platform_email_jobs SET cancel_intent=true WHERE id=$1", [job.id]);
          }
          const { rows: [fresh] } = await c.query("SELECT cancel_intent FROM platform_email_jobs WHERE id=$1", [job.id]);
          if (fresh.cancel_intent) {
            if (job.provider_id) {
              const observed = await observeProvider(job.id, job.provider_id);
              if (["sent", "failed", "cancelled"].includes(observed)) await recordProviderStatus(job.id, observed);
              else {
                await new Promise(r => setTimeout(r, 600));
                await resendProvider().cancel(job.provider_id);
                // Cancellation acknowledgement isn't proof: keep intent and reconcile get().
                await c.query("UPDATE platform_email_jobs SET next_attempt=now()+interval '30 seconds' WHERE id=$1", [job.id]);
              }
            } else if (!job.first_attempt) {
              await c.query("UPDATE platform_email_jobs SET status='cancelled' WHERE id=$1", [job.id]);
            } else {
              // Never issue a send to discover acceptance after consent is withdrawn.
              // Without a provider ID there is no read-only reconciliation API.
              await c.query("UPDATE platform_email_jobs SET status='review',error='Review required: cancellation acceptance unresolved.' WHERE id=$1", [job.id]);
            }
          } else if (job.provider_id) {
            await recordProviderStatus(job.id, await observeProvider(job.id, job.provider_id));
          } else {
            await sendStable(job);
          }
        } catch (error) {
          const expired = job.first_attempt && Date.now() - new Date(job.first_attempt).getTime() >= 23 * 3600_000;
          const definite = error instanceof ResendHttpError && error.status >= 400 && error.status < 500 && ![408,425,429].includes(error.status);
          // Provider errors can contain bodies/addresses: persist only safe categories.
          const message = expired ? "Review required: provider acceptance is unresolved beyond safe idempotency window."
            : definite ? "Provider rejected delivery; administrator review required."
            : error instanceof ResendHttpError && error.status === 429 ? "Provider rate limited; durable retry pending." : "Provider request failed; durable retry pending.";
          await c.query(`UPDATE platform_email_jobs SET error=$2,
            status=CASE WHEN $3 AND provider_id IS NULL AND NOT cancel_intent THEN 'failed'
                        WHEN $4 AND provider_id IS NULL THEN 'review' ELSE status END,
            next_attempt=now()+($5*interval '1 second') WHERE id=$1`,
            [job.id, message, definite, expired, Math.min(3600, 60 * 2 ** Math.min(job.attempts, 6))]);
        } finally {
          await c.query("UPDATE platform_email_jobs SET lease_until=NULL WHERE id=$1", [job.id]);
        }
        await new Promise(r => setTimeout(r, 600));
      }
    } finally { await c.query("SELECT pg_advisory_unlock(74189201)"); }
  } finally { c.release(); }
  await finishAnnouncements();
}

async function sendStable(job: Record<string, any>): Promise<void> {
  const first = job.first_attempt ? new Date(job.first_attempt).getTime() : Date.now();
  if (Date.now() - first >= 23 * 3600_000) {
    await pool.query("UPDATE platform_email_jobs SET status='review',error='Review required: idempotency window expired.' WHERE id=$1", [job.id]);
    return;
  }
  // A crash or timeout after dispatch must never leave evidence of non-acceptance.
  const knownUnaccepted = !job.first_attempt || job.acceptance === "not_accepted";
  await pool.query("UPDATE platform_email_jobs SET first_attempt=COALESCE(first_attempt,now()),acceptance='ambiguous' WHERE id=$1", [job.id]);
  let sent;
  try {
    sent = await resendProvider().send({ ...job.payload as SendPayload, idempotencyKey: `opsfix-platform-${job.key}` });
  } catch (error) {
    // A rejection of a later request cannot disprove an earlier ambiguous acceptance.
    // In particular, idempotency conflicts (409) do not prove non-acceptance.
    if (knownUnaccepted && error instanceof ResendHttpError && [400, 401, 403, 422].includes(error.status)) {
      await pool.query("UPDATE platform_email_jobs SET acceptance='not_accepted' WHERE id=$1 AND provider_id IS NULL", [job.id]);
    }
    throw error;
  }
  // Do not overwrite cancel_intent: opt-out/pause/cancel can race this request.
  await pool.query(`UPDATE platform_email_jobs SET provider_id=$2,status=CASE WHEN status IN ('sent','failed') THEN status ELSE 'scheduled' END,
    next_attempt=CASE WHEN cancel_intent THEN now() ELSE now()+interval '10 minutes' END,error=NULL,acceptance='accepted' WHERE id=$1`, [job.id, sent.id]);
}

export async function maintainPlatformEmail(): Promise<void> {
  requireProductionDelivery();
  if (working) return;
  working = true;
  try {
    await reconcileRecipients();
    await processPlatformOutbox();
    await enrollWeekly();
    await processPlatformOutbox();
  } finally { working = false; }
}

/** Retry safety net only. Recurrence is driven by provider-scheduled email.sent hooks. */
export function startPlatformEmailMaintenance(): void {
  if (process.env.NODE_ENV !== "production") return;
  const timer = setInterval(() => {
    void maintainPlatformEmail().catch(() => logger.warn({ operation: "platform-email-maintenance", reference: randomUUID() }, "Platform email maintenance failed; durable work retained"));
  }, 60_000);
  timer.unref();
}