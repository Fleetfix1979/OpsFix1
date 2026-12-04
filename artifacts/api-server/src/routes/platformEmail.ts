import { Router, type Request, type Response, type NextFunction } from "express";
import { clerkClient, getAuth } from "@clerk/express";
import { pool } from "@workspace/db";
import { CreatePlatformEmailAnnouncementBody, CreatePlatformEmailTipBody, PreviewPlatformEmailBody, UpdatePlatformEmailPreferencesBody, UpdatePlatformEmailSettingsBody, UpdatePlatformEmailTipBody } from "@workspace/api-zod";
import { allowedAdmin, decryptSecret, renderPlatformEmail, verifyWebhook } from "../lib/platformEmailPolicy";
import { audienceSql, ensureDeliveryReady, initializePlatformEmail, rawSettings, reconcileRecipients, scheduleAnnouncement, settingsView } from "../lib/platformEmailStore";
import { enrollWeekly } from "../lib/platformEmailStore";
import { finishAnnouncements, maintainPlatformEmail } from "../lib/platformEmailDelivery";
import { listPlatformDeliveries, recoverPlatformDelivery, RecoveryError, getPlatformDeliveryAlerts, acknowledgePlatformDeliveryAlerts } from "../lib/platformEmailRecovery";

const router = Router();
const run = (fn: (req: Request, res: Response) => Promise<unknown>) => (req: Request, res: Response, next: NextFunction) => { void fn(req, res).catch(next); };
class InputError extends Error {}
function input(condition: unknown, message: string): asserts condition { if (!condition) throw new InputError(message); }
function id(req: Request): number {
  const n = Number(req.params.id); input(Number.isSafeInteger(n) && n > 0 && n <= 2147483647, "Invalid identifier"); return n;
}
function content(body: any, partial = false): { subject?: string; body?: string } {
  input(body && typeof body === "object", "A JSON object is required");
  const result: { subject?: string; body?: string } = {};
  for (const key of ["subject", "body"] as const) {
    if (partial && body[key] === undefined) continue;
    input(typeof body[key] === "string" && body[key].trim().length > 0 && body[key].length <= (key === "subject" ? 200 : 20000), `Invalid ${key}`);
    if (key === "subject") input(!/[\r\n]/.test(body[key]), "Subject must be a single line");
    result[key] = body[key].trim();
  }
  return result;
}
function actorId(req: Request): string | null {
  // Legacy Clerk authority, or the Hub pane session that stands in for it
  // inside the pane (its clerkUserId is a legacy-lane identity; the cookie
  // is host-scoped, so a shared-lane session can never be presented here).
  return getAuth(req).userId ?? req.paneSession?.clerkUserId ?? null;
}

async function isAdmin(req: Request): Promise<boolean> {
  // This separate platform-admin lane continues to use legacy Clerk authority.
  if (req.sharedClerk) return false;
  const userId = actorId(req);
  if (!userId) return false;
  const user = await clerkClient.users.getUser(userId);
  return allowedAdmin(user.emailAddresses);
}
function kick(): void { void maintainPlatformEmail().catch(() => { /* Durable retries are handled by maintenance. */ }); }

router.get("/access", run(async (req, res) => { res.json({ allowed: await isAdmin(req) }); }));
router.get("/preferences", run(async (req, res) => {
  const token = req.query.token;
  input(typeof token === "string" && /^[A-Za-z0-9_-]{43}$/.test(token), "Invalid preference link");
  const { rows: [r] } = await pool.query('SELECT weekly_tips AS "weeklyTips",announcements FROM platform_email_recipients WHERE token=$1', [token]);
  if (!r) { res.status(404).json({ error: "Preference link not found" }); return; }
  res.set("Cache-Control", "no-store").json(r);
}));
router.patch("/preferences", run(async (req, res) => {
  UpdatePlatformEmailPreferencesBody.parse(req.body);
  const token = req.query.token;
  input(typeof token === "string" && /^[A-Za-z0-9_-]{43}$/.test(token), "Invalid preference link");
  input(typeof req.body?.weeklyTips === "boolean" && typeof req.body?.announcements === "boolean", "Both preference booleans are required");
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    const { rows: [r] } = await c.query(`UPDATE platform_email_recipients SET weekly_tips=$2 AND NOT suppressed,announcements=$3 AND NOT suppressed WHERE token=$1 RETURNING id,weekly_tips AS "weeklyTips",announcements`, [token, req.body.weeklyTips, req.body.announcements]);
    if (!r) { await c.query("ROLLBACK"); res.status(404).json({ error: "Preference link not found" }); return; }
    await c.query(`UPDATE platform_email_jobs SET cancel_intent=true,next_attempt=now() WHERE recipient_id=$1
      AND status NOT IN ('sent','cancelled') AND ((kind='weekly' AND NOT $2) OR (kind='announcement' AND NOT $3))`, [r.id, r.weeklyTips, r.announcements]);
    await c.query("COMMIT");
    res.set("Cache-Control", "no-store").json({ weeklyTips: r.weeklyTips, announcements: r.announcements });
    kick();
  } catch (e) { await c.query("ROLLBACK"); throw e; } finally { c.release(); }
}));

router.use((req, res, next) => {
  void isAdmin(req).then(allowed => {
    if (!allowed) { res.status(403).json({ error: "Platform administrator access is required" }); return; }
    next();
  }).catch(next);
});

router.get("/", run(async (_req, res) => {
  await initializePlatformEmail();
  const [settings, tips, announcements, audience, counts] = await Promise.all([
    settingsView(),
    pool.query('SELECT id,subject,body,sort_order AS "sortOrder",enabled FROM platform_email_tips ORDER BY sort_order,id'),
    pool.query('SELECT id,subject,body,status,scheduled_at AS "scheduledAt",created_at AS "createdAt" FROM platform_email_announcements ORDER BY created_at DESC,id DESC'),
    pool.query(`SELECT count(*)::int AS count FROM (${audienceSql}) a WHERE NOT EXISTS(SELECT 1 FROM platform_email_recipients r WHERE r.email=a.email AND NOT r.weekly_tips AND NOT r.announcements)`),
    pool.query(`SELECT count(*) FILTER(WHERE status IN ('queued','scheduled'))::int AS scheduled,
      count(*) FILTER(WHERE status='sent')::int AS sent,
      count(*) FILTER(WHERE status IN ('failed','review'))::int AS failed,
      count(*) FILTER(WHERE cancel_intent AND status NOT IN ('sent','failed','cancelled'))::int AS "cancelPending" FROM platform_email_jobs`),
  ]);
  res.set("Cache-Control", "no-store").json({ settings, tips: tips.rows, announcements: announcements.rows, audienceCount: audience.rows[0].count, counts: counts.rows[0] });
}));
router.get("/delivery-alerts", run(async (_req, res) => {
  res.set("Cache-Control", "no-store").json(await getPlatformDeliveryAlerts());
}));
router.post("/delivery-alerts/acknowledge", run(async (req, res) => {
  const ids = req.body?.jobIds;
  input(Array.isArray(ids) && ids.length > 0 && ids.length <= 100 &&
    ids.every((n: unknown) => typeof n === "number" && Number.isSafeInteger(n) && n > 0 && n <= 2147483647), "Invalid job identifiers");
  res.set("Cache-Control", "no-store").json(await acknowledgePlatformDeliveryAlerts(ids, actorId(req)!));
}));
router.get("/deliveries", run(async (req, res) => {
  const limit = req.query.limit === undefined ? 50 : Number(req.query.limit);
  const before = req.query.before === undefined ? undefined : Number(req.query.before);
  input(Number.isSafeInteger(limit) && limit > 0 && limit <= 100, "Invalid page size");
  input(before === undefined || (Number.isSafeInteger(before) && before > 0 && before <= 2147483647), "Invalid cursor");
  const rawIds = req.query.jobIds;
  let jobIds: number[] | undefined;
  if (rawIds !== undefined) {
    input(typeof rawIds === "string" && /^[1-9]\d*(,[1-9]\d*)*$/.test(rawIds), "Invalid job identifiers");
    jobIds = (rawIds as string).split(",").map(Number);
    input(jobIds.length <= 100 && jobIds.every(n => Number.isSafeInteger(n) && n <= 2147483647), "Invalid job identifiers");
  }
  res.set("Cache-Control", "no-store").json(await listPlatformDeliveries(limit, before, jobIds));
}));
router.post("/deliveries/:id/reconcile", run(async (req, res) => {
  res.set("Cache-Control", "no-store").json(await recoverPlatformDelivery(id(req), actorId(req)!, "reconcile"));
}));
router.post("/deliveries/:id/retry", run(async (req, res) => {
  res.set("Cache-Control", "no-store").json(await recoverPlatformDelivery(id(req), actorId(req)!, "retry", req.body?.confirm === true));
  kick();
}));
router.patch("/settings", run(async (req, res) => {
  UpdatePlatformEmailSettingsBody.parse(req.body);
  const body = req.body;
  input(body && typeof body === "object", "A JSON object is required");
  if (body.weeklyEnabled !== undefined) input(typeof body.weeklyEnabled === "boolean", "weeklyEnabled must be boolean");
  if (body.weekday !== undefined) input(Number.isInteger(body.weekday) && body.weekday >= 0 && body.weekday <= 6, "weekday must be 0–6");
  if (body.hour !== undefined) input(Number.isInteger(body.hour) && body.hour >= 0 && body.hour <= 23, "hour must be 0–23");
  if (body.timeZone !== undefined) {
    input(typeof body.timeZone === "string" && body.timeZone.length < 100, "Invalid time zone");
    try { new Intl.DateTimeFormat("en-US", { timeZone: body.timeZone }); } catch { throw new InputError("Invalid IANA time zone"); }
  }
  const before = await rawSettings();
  const changingSchedule = ["weekday", "hour", "timeZone"].some(k => body[k] !== undefined);
  input(!changingSchedule || (!before.weekly_enabled && body.weeklyEnabled !== true), "Pause weekly tips before changing their schedule");
  if (body.weeklyEnabled === true) {
    const tips = await pool.query("SELECT 1 FROM platform_email_tips WHERE enabled LIMIT 1");
    input(tips.rowCount, "Enable at least one tip before activating weekly delivery");
    try { await ensureDeliveryReady(); } catch (e) { res.status(503).json({ error: (e as Error).message }); return; }
  }
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    const { rows: [locked] } = await c.query("SELECT * FROM platform_email_settings WHERE id=1 FOR UPDATE");
    input(!changingSchedule || !locked.weekly_enabled, "Pause weekly tips before changing their schedule");
    await c.query(`UPDATE platform_email_settings SET weekly_enabled=COALESCE($1,weekly_enabled),weekday=COALESCE($2,weekday),
      hour=COALESCE($3,hour),time_zone=COALESCE($4,time_zone) WHERE id=1`, [body.weeklyEnabled ?? null, body.weekday ?? null, body.hour ?? null, body.timeZone ?? null]);
    if (body.weeklyEnabled === false) await c.query("UPDATE platform_email_jobs SET cancel_intent=true,next_attempt=now() WHERE kind='weekly' AND status NOT IN ('sent','cancelled')");
    await c.query("COMMIT");
  } catch (e) { await c.query("ROLLBACK"); throw e; } finally { c.release(); }
  if (body.weeklyEnabled === true) {
    // Establish the first provider schedules before acknowledging activation.
    await maintainPlatformEmail();
  } else kick();
  res.json(await settingsView());
}));
router.post("/preview", run(async (req, res) => {
  PreviewPlatformEmailBody.parse(req.body);
  const value = content(req.body);
  res.json(renderPlatformEmail(value.subject!, value.body!));
}));
router.post("/tips", run(async (req, res) => {
  CreatePlatformEmailTipBody.parse(req.body);
  const value = content(req.body);
  input(req.body.sortOrder === undefined || Number.isSafeInteger(req.body.sortOrder), "Invalid sortOrder");
  input(req.body.enabled === undefined || typeof req.body.enabled === "boolean", "Invalid enabled value");
  await initializePlatformEmail();
  const { rows: [tip] } = await pool.query('INSERT INTO platform_email_tips(subject,body,sort_order,enabled) VALUES($1,$2,$3,$4) RETURNING id,subject,body,sort_order AS "sortOrder",enabled', [value.subject, value.body, req.body.sortOrder ?? 0, req.body.enabled ?? true]);
  res.status(201).json(tip);
}));
router.patch("/tips/:id", run(async (req, res) => {
  UpdatePlatformEmailTipBody.parse(req.body);
  const value = content(req.body, true);
  input(req.body.sortOrder === undefined || Number.isSafeInteger(req.body.sortOrder), "Invalid sortOrder");
  input(req.body.enabled === undefined || typeof req.body.enabled === "boolean", "Invalid enabled value");
  const { rows: [tip] } = await pool.query(`UPDATE platform_email_tips SET subject=COALESCE($2,subject),body=COALESCE($3,body),
    sort_order=COALESCE($4,sort_order),enabled=COALESCE($5,enabled) WHERE id=$1 RETURNING id,subject,body,sort_order AS "sortOrder",enabled`, [id(req), value.subject ?? null, value.body ?? null, req.body.sortOrder ?? null, req.body.enabled ?? null]);
  if (!tip) { res.status(404).json({ error: "Tip not found" }); return; } res.json(tip);
}));
router.delete("/tips/:id", run(async (req, res) => {
  await pool.query("DELETE FROM platform_email_tips WHERE id=$1", [id(req)]); res.sendStatus(204);
}));
router.post("/announcements", run(async (req, res) => {
  CreatePlatformEmailAnnouncementBody.parse(req.body);
  const value = content(req.body);
  const { rows: [a] } = await pool.query(`INSERT INTO platform_email_announcements(subject,body) VALUES($1,$2) RETURNING id,subject,body,status,scheduled_at AS "scheduledAt",created_at AS "createdAt"`, [value.subject, value.body]);
  res.status(201).json(a);
}));
router.patch("/announcements/:id", run(async (req, res) => {
  const value = content(req.body, true);
  const { rows: [a] } = await pool.query(`UPDATE platform_email_announcements SET subject=COALESCE($2,subject),body=COALESCE($3,body) WHERE id=$1 AND status='draft'
    RETURNING id,subject,body,status,scheduled_at AS "scheduledAt",created_at AS "createdAt"`, [id(req), value.subject ?? null, value.body ?? null]);
  if (!a) { res.status(409).json({ error: "Only a draft announcement can be edited" }); return; } res.json(a);
}));
router.delete("/announcements/:id", run(async (req, res) => {
  const result = await pool.query("DELETE FROM platform_email_announcements WHERE id=$1 AND status='draft'", [id(req)]);
  if (!result.rowCount) { res.status(409).json({ error: "Only a draft announcement can be deleted" }); return; } res.sendStatus(204);
}));
router.post("/announcements/:id/schedule", run(async (req, res) => {
  input(req.body?.confirm === true, "Explicit confirmation is required");
  input(req.body.scheduledAt === null || typeof req.body.scheduledAt === "string", "scheduledAt must be an ISO timestamp or null");
  const due = req.body.scheduledAt === null ? new Date(Date.now() + 120_000) : new Date(req.body.scheduledAt);
  input(Number.isFinite(due.getTime()) && due.getTime() > Date.now() + 60_000 && due.getTime() < Date.now() + 29 * 86400_000, "Schedule delivery between one minute and 29 days from now");
  try { await ensureDeliveryReady(); } catch (e) { res.status(503).json({ error: (e as Error).message }); return; }
  try { await scheduleAnnouncement(id(req), due); } catch (e) { res.status(409).json({ error: (e as Error).message }); return; }
  await maintainPlatformEmail();
  res.json({ status: "scheduled" });
}));
router.post("/announcements/:id/cancel", run(async (req, res) => {
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    const { rowCount } = await c.query("UPDATE platform_email_announcements SET status='cancelled' WHERE id=$1 AND status IN ('draft','scheduled')", [id(req)]);
    input(rowCount, "Only draft or scheduled announcements can be cancelled");
    await c.query("UPDATE platform_email_jobs SET cancel_intent=true,next_attempt=now() WHERE announcement_id=$1 AND status NOT IN ('sent','cancelled')", [id(req)]);
    await c.query("COMMIT");
  } catch (e) { await c.query("ROLLBACK"); throw e; } finally { c.release(); }
  res.json({ status: "cancelled" }); kick();
}));
router.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
  if (err instanceof RecoveryError) { res.status(err.status).json({ error: err.message }); return; }
  if (err instanceof InputError) { res.status(400).json({ error: err.message }); return; }
  next(err);
});

export async function platformEmailWebhook(req: Request, res: Response): Promise<void> {
  try {
    const s = await rawSettings();
    const eventId = req.get("svix-id") ?? "";
    if (!s.webhook_secret || !Buffer.isBuffer(req.body) || !verifyWebhook(req.body, eventId, req.get("svix-timestamp") ?? "", req.get("svix-signature") ?? "", decryptSecret(s.webhook_secret))) {
      res.status(401).json({ error: "Invalid webhook signature" }); return;
    }
    const event = JSON.parse(req.body.toString("utf8"));
    const statuses: Record<string, string> = { "email.sent": "sent", "email.delivered": "sent", "email.failed": "failed", "email.bounced": "failed", "email.complained": "failed" };
    const status = statuses[event.type];
    if (!status || typeof event.data?.email_id !== "string") { res.json({ received: true }); return; }
    const { rows: [matched] } = await pool.query("SELECT scheduled_at FROM platform_email_jobs WHERE provider_id=$1", [event.data.email_id]);
    // Ignore unknown IDs (including unrelated onboarding mail); ambiguous send races
    // are recovered by provider GET. Never advance a future weekly slot early.
    if (!matched) { res.json({ received: true }); return; }
    if (status === "sent" && new Date(matched.scheduled_at).getTime() > Date.now()) {
      res.status(503).json({ error: "Scheduled delivery has not occurred; retry required" }); return;
    }
    const c = await pool.connect();
    try {
      await c.query("BEGIN");
      const inserted = await c.query("INSERT INTO platform_email_events(id) VALUES($1) ON CONFLICT DO NOTHING RETURNING id", [eventId]);
      if (inserted.rowCount) {
        await c.query(`UPDATE platform_email_jobs SET status=CASE WHEN status='failed' THEN status ELSE $2 END,next_attempt=now(),error=NULL WHERE provider_id=$1`, [event.data.email_id, status]);
        if (["email.bounced", "email.complained"].includes(event.type)) {
          await c.query(`UPDATE platform_email_recipients SET weekly_tips=false,announcements=false,suppressed=true
            WHERE id IN(SELECT recipient_id FROM platform_email_jobs WHERE provider_id=$1)`, [event.data.email_id]);
          await c.query(`UPDATE platform_email_jobs SET cancel_intent=true,next_attempt=now() WHERE status NOT IN ('sent','cancelled')
            AND recipient_id IN(SELECT recipient_id FROM platform_email_jobs WHERE provider_id=$1)`, [event.data.email_id]);
        }
      }
      await c.query("COMMIT");
    } catch (e) { await c.query("ROLLBACK"); throw e; } finally { c.release(); }
    // Await scheduling, not fire-and-forget: autoscale may sleep once this request ends.
    await reconcileRecipients();
    await enrollWeekly();
    await maintainPlatformEmail();
    await finishAnnouncements();
    const pending = await pool.query(`SELECT 1 FROM platform_email_jobs WHERE kind='weekly'
      AND status='queued' AND provider_id IS NULL AND NOT cancel_intent LIMIT 1`);
    if (pending.rowCount) { res.status(503).json({ error: "Next weekly delivery awaits provider scheduling; retry required" }); return; }
    res.json({ received: true });
  } catch { res.status(503).json({ error: "Webhook processing unavailable; retry required" }); }
}
export default router;