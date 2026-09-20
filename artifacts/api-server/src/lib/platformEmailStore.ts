import { pool } from "@workspace/db";
import { randomBytes } from "node:crypto";
import { DEFAULT_PLATFORM_TIPS } from "./platformEmailContent";
import { decryptSecret, encryptSecret, nextWeekly, publicUrl, renderPlatformEmail } from "./platformEmailPolicy";
import { isMockResendProvider, resendProvider } from "./resendProvider";
import { OPSFIX_FROM } from "./emailOnboardingRuntime";

export const audienceSql = `SELECT DISTINCT lower(trim(u.email)) AS email FROM users u
 JOIN memberships m ON m.user_id=u.id
 WHERE trim(u.email) <> '' AND NOT EXISTS (
 SELECT 1 FROM membership_removals r WHERE r.organization_id=m.organization_id
 AND (r.user_id=u.id OR lower(trim(r.email))=lower(trim(u.email))))`;

export async function initializePlatformEmail(): Promise<void> {
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    await c.query("INSERT INTO platform_email_settings(id) VALUES(1) ON CONFLICT DO NOTHING");
    const { rows: [s] } = await c.query("SELECT seeded FROM platform_email_settings WHERE id=1 FOR UPDATE");
    if (!s.seeded) {
      for (const [order, tip] of DEFAULT_PLATFORM_TIPS.entries()) {
        await c.query("INSERT INTO platform_email_tips(subject,body,sort_order) VALUES($1,$2,$3)", [tip.subject, tip.body, order]);
      }
      await c.query("UPDATE platform_email_settings SET seeded=true WHERE id=1");
    }
    await c.query("COMMIT");
  } catch (e) { await c.query("ROLLBACK"); throw e; } finally { c.release(); }
}

export async function rawSettings() {
  await initializePlatformEmail();
  return (await pool.query("SELECT * FROM platform_email_settings WHERE id=1")).rows[0]!;
}
export async function settingsView() {
  const s = await rawSettings();
  let deliveryProblem: string | null = null;
  try {
    requireProductionDelivery();
    publicUrl();
    if (!s.webhook_secret || !s.webhook_id) throw new Error("Delivery is paused until a verified Resend webhook is configured on activation.");
    decryptSecret(s.webhook_secret);
  } catch (e) { deliveryProblem = e instanceof Error ? e.message : "Delivery configuration is unavailable"; }
  return { weeklyEnabled: s.weekly_enabled as boolean, weekday: s.weekday as number, hour: s.hour as number, timeZone: s.time_zone as string, deliveryReady: !deliveryProblem, deliveryProblem };
}

export function requireProductionDelivery(): void {
  if (process.env.NODE_ENV !== "production" && !isMockResendProvider()) {
    throw new Error("Email delivery and webhook setup are only available in the published production app. Drafts and previews remain available here.");
  }
}

/** Only explicit administrator activation calls this. Never called by startup or maintenance. */
export async function ensureDeliveryReady(): Promise<void> {
  requireProductionDelivery();
  await initializePlatformEmail();
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    const { rows: [s] } = await c.query("SELECT * FROM platform_email_settings WHERE id=1 FOR UPDATE");
    const url = publicUrl();
    encryptSecret("configuration-check");
    if (s.webhook_secret && s.webhook_id) decryptSecret(s.webhook_secret);
    else {
      const provider = resendProvider();
      if (!provider.createWebhook) throw new Error("The Resend connection does not support webhook registration. Activation is blocked.");
      let hook;
      try { hook = await provider.createWebhook(`${url}/api/platform-email/webhook`); }
      catch { throw new Error("Resend webhook registration failed or is unsupported. Delivery remains paused; verify the managed integration supports webhook creation."); }
      await c.query("UPDATE platform_email_settings SET webhook_id=$1,webhook_secret=$2 WHERE id=1", [hook.id, encryptSecret(hook.signingSecret)]);
    }
    await c.query("COMMIT");
  } catch (e) { await c.query("ROLLBACK"); throw e; } finally { c.release(); }
}

export async function reconcileRecipients(): Promise<void> {
  const { rows } = await pool.query(audienceSql);
  for (const row of rows) {
    await pool.query("INSERT INTO platform_email_recipients(email,token) VALUES($1,$2) ON CONFLICT(email) DO NOTHING", [row.email, randomBytes(32).toString("base64url")]);
  }
  // Intent is independent of status/lease. An in-flight send must retain it.
  await pool.query(`UPDATE platform_email_jobs j SET cancel_intent=true, next_attempt=now()
    FROM platform_email_recipients r WHERE j.recipient_id=r.id
    AND j.status NOT IN ('sent','cancelled')
    AND (r.suppressed OR NOT EXISTS(SELECT 1 FROM (${audienceSql}) a WHERE a.email=r.email)
      OR (j.kind='weekly' AND (NOT r.weekly_tips OR NOT (SELECT weekly_enabled FROM platform_email_settings WHERE id=1)))
      OR (j.kind='announcement' AND NOT r.announcements))`);
}

export async function eligible(recipientId: number, kind: string): Promise<boolean> {
  const { rows } = await pool.query(`SELECT 1 FROM platform_email_recipients r
    WHERE r.id=$1 AND NOT r.suppressed AND CASE WHEN $2='weekly' THEN r.weekly_tips ELSE r.announcements END
    AND EXISTS(SELECT 1 FROM (${audienceSql}) a WHERE a.email=r.email)
    AND ($2<>'weekly' OR (SELECT weekly_enabled FROM platform_email_settings WHERE id=1))`, [recipientId, kind]);
  return rows.length > 0;
}

export function snapshot(email: string, token: string, subject: string, body: string, scheduledAt: Date) {
  const rendered = renderPlatformEmail(subject, body, `${publicUrl()}/email-updates/preferences?token=${encodeURIComponent(token)}`);
  return { from: OPSFIX_FROM, to: email, subject, ...rendered, scheduledAt: scheduledAt.toISOString() };
}

/** One future provider-scheduled message per recipient, continued indefinitely by email.sent. */
export async function enrollWeekly(): Promise<void> {
  const s = await rawSettings();
  if (!s.weekly_enabled || !s.webhook_secret) return;
  const { rows: recipients } = await pool.query(`SELECT r.* FROM platform_email_recipients r WHERE r.weekly_tips AND NOT r.suppressed
    AND EXISTS(SELECT 1 FROM (${audienceSql}) a WHERE a.email=r.email)`);
  for (const r of recipients) {
    const c = await pool.connect();
    try {
      await c.query("BEGIN");
      await c.query("SELECT id FROM platform_email_recipients WHERE id=$1 FOR UPDATE", [r.id]);
      const { rows: [current] } = await c.query("SELECT weekly_enabled FROM platform_email_settings WHERE id=1");
      const { rows: [consent] } = await c.query("SELECT weekly_tips FROM platform_email_recipients WHERE id=$1", [r.id]);
      if (!current.weekly_enabled || !consent.weekly_tips) { await c.query("COMMIT"); continue; }
      const { rows: [last] } = await c.query("SELECT * FROM platform_email_jobs WHERE recipient_id=$1 AND kind='weekly' ORDER BY id DESC LIMIT 1", [r.id]);
      // Failed/ambiguous work needs administrator review, not an automatic new send.
      if (last && !["sent", "cancelled"].includes(last.status)) { await c.query("COMMIT"); continue; }
      const { rows: tips } = await c.query("SELECT * FROM platform_email_tips WHERE enabled ORDER BY sort_order,id");
      if (!tips.length) { await c.query("COMMIT"); continue; }
      const sequence = last ? Number(last.sequence) + (last.status === "sent" ? 1 : 0) : 0;
      const tip = tips[sequence % tips.length]!;
      const after = new Date(Math.max(Date.now() + 120_000, last?.status === "sent" ? new Date(last.scheduled_at).getTime() + 60_000 : 0));
      const due = nextWeekly(after, s.weekday, s.hour, s.time_zone);
      await c.query(`INSERT INTO platform_email_jobs(recipient_id,kind,sequence,key,payload,scheduled_at)
        VALUES($1,'weekly',$2,$3,$4,$5) ON CONFLICT(key) DO NOTHING`, [r.id, sequence, `weekly:${r.id}:${last?.id ?? "initial"}:${due.toISOString()}`, snapshot(r.email, r.token, tip.subject, tip.body, due), due]);
      await c.query("COMMIT");
    } catch (e) { await c.query("ROLLBACK"); throw e; } finally { c.release(); }
  }
}

export async function scheduleAnnouncement(id: number, due: Date): Promise<void> {
  await reconcileRecipients();
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    const { rows: [a] } = await c.query("SELECT * FROM platform_email_announcements WHERE id=$1 FOR UPDATE", [id]);
    if (!a || a.status !== "draft") throw new Error("Only a draft announcement can be scheduled");
      const { rows } = await c.query(`SELECT r.* FROM platform_email_recipients r WHERE announcements AND NOT suppressed
      AND EXISTS(SELECT 1 FROM (${audienceSql}) a WHERE a.email=r.email)`);
    if (!rows.length) throw new Error("No eligible recipients");
    for (const r of rows) {
      await c.query(`INSERT INTO platform_email_jobs(recipient_id,kind,announcement_id,key,payload,scheduled_at)
        VALUES($1,'announcement',$2,$3,$4,$5)`, [r.id, id, `announcement:${id}:${r.id}`, snapshot(r.email, r.token, a.subject, a.body, due), due]);
    }
    await c.query("UPDATE platform_email_announcements SET status='scheduled',scheduled_at=$2 WHERE id=$1", [id, due]);
    await c.query("COMMIT");
  } catch (e) { await c.query("ROLLBACK"); throw e; } finally { c.release(); }
}