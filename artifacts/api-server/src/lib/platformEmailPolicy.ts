import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export function normalizedEmail(value: string): string { return value.trim().toLowerCase(); }
export function allowedAdmin(emails: { emailAddress: string; verification?: { status: string } | null }[], allowlist = process.env.OPSFIX_PLATFORM_ADMIN_EMAILS ?? ""): boolean {
  const allowed = new Set(allowlist.split(/[,;\s]+/).filter(Boolean).map(normalizedEmail));
  return emails.some(e => e.verification?.status === "verified" && allowed.has(normalizedEmail(e.emailAddress)));
}
export function publicUrl(): string {
  if (process.env.OPSFIX_PUBLIC_URL !== "https://opsfix.solutions") throw new Error("OPSFIX_PUBLIC_URL must be https://opsfix.solutions");
  return process.env.OPSFIX_PUBLIC_URL;
}
function encryptionKey(): Buffer {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("SESSION_SECRET must contain at least 32 characters");
  return createHash("sha256").update(secret).digest();
}
export function encryptSecret(secret: string): string {
  const iv = randomBytes(12), cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  return Buffer.concat([iv, cipher.update(secret, "utf8"), cipher.final(), cipher.getAuthTag()]).toString("base64");
}
export function decryptSecret(value: string): string {
  const bytes = Buffer.from(value, "base64");
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), bytes.subarray(0, 12));
  decipher.setAuthTag(bytes.subarray(-16));
  return Buffer.concat([decipher.update(bytes.subarray(12, -16)), decipher.final()]).toString("utf8");
}
export function verifyWebhook(raw: Buffer, id: string, timestamp: string, signature: string, secret: string, now = Date.now()): boolean {
  if (!id || !/^\d+$/.test(timestamp) || Math.abs(now / 1000 - Number(timestamp)) > 300) return false;
  const key = Buffer.from(secret.replace(/^whsec_/, ""), "base64");
  const expected = createHmac("sha256", key).update(`${id}.${timestamp}.`).update(raw).digest();
  return signature.split(" ").some(part => {
    const [version, value] = part.split(",");
    if (version !== "v1" || !value) return false;
    const actual = Buffer.from(value, "base64");
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  });
}
export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
export function renderPlatformEmail(subject: string, body: string, preferencesUrl?: string): { html: string; text: string } {
  return {
    html: `<html><body style="font-family:Arial,sans-serif;color:#172a28;max-width:620px;margin:40px auto"><p><b>OpsFix</b></p><h1>${escapeHtml(subject)}</h1>${body.split(/\n\n+/).map(p => `<p style="line-height:1.6">${escapeHtml(p).replace(/\n/g, "<br>")}</p>`).join("")}${preferencesUrl ? `<hr><p><a href="${escapeHtml(preferencesUrl)}">Manage weekly tips and announcement preferences</a></p>` : ""}</body></html>`,
    text: `${subject}\n\n${body}${preferencesUrl ? `\n\nManage email preferences: ${preferencesUrl}` : ""}`,
  };
}
/** Search UTC instants against IANA local calendar: DST gaps skip, folds choose the first occurrence. */
export function nextWeekly(after: Date, weekday: number, hour: number, timeZone: string): Date {
  const formatter = new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", weekday: "short", hour: "numeric", minute: "numeric", hourCycle: "h23" });
  const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const initial = Object.fromEntries(formatter.formatToParts(after).map(p => [p.type, p.value]));
  let ms = Math.ceil((after.getTime() + 1) / 60_000) * 60_000;
  for (let i = 0; i < 15 * 24 * 60; i++, ms += 60_000) {
    const parts = Object.fromEntries(formatter.formatToParts(new Date(ms)).map(p => [p.type, p.value]));
    // Do not deliver twice on a fall-back Sunday when the requested hour repeats.
    if (parts.year === initial.year && parts.month === initial.month && parts.day === initial.day && Number(initial.hour) >= hour) continue;
    if (parts.weekday === weekdays[weekday] && Number(parts.hour) === hour && Number(parts.minute) === 0) return new Date(ms);
  }
  throw new Error("Unable to determine the next weekly delivery");
}