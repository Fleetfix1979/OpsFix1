import { createHash, randomBytes } from "node:crypto";
import { db, hubPaneSessionsTable } from "@workspace/db";
import { and, eq, gt, isNull } from "drizzle-orm";

/**
 * Hub pane sessions: the server-side session that carries a Hub launch
 * when Clerk's own cookie cannot (cross-site iframe — ShopCoach's Mode C).
 *
 * The Hub handoff redeem is the only minter: it has just verified the
 * caller's identity with the Hub, so the session it issues is authoritative
 * for that identity. Only the SHA-256 hash of the token is stored; expiry
 * is enforced on every read; revocation is a timestamp, checked on read.
 */

export const PANE_COOKIE_NAME = "opsfix_pane";
export const PANE_SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

export type PaneIdentity = { clerkUserId: string; email: string };

export function hashPaneToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

const COOKIE_ATTRIBUTES = [
  "HttpOnly",
  "Secure",
  "SameSite=None",
  // Partitioned (CHIPS) is what lets the cookie live in the Hub pane's
  // partition and be sent back on the pane's API calls. No `__Host-`
  // prefix: it forbids the attributes this cookie needs (ShopCoach #4).
  "Partitioned",
  "Path=/",
] as const;

export function paneSessionCookie(token: string): string {
  const maxAge = Math.floor(PANE_SESSION_TTL_MS / 1000);
  return [`${PANE_COOKIE_NAME}=${token}`, ...COOKIE_ATTRIBUTES, `Max-Age=${maxAge}`].join("; ");
}

export function clearedPaneSessionCookie(): string {
  return [`${PANE_COOKIE_NAME}=`, ...COOKIE_ATTRIBUTES, "Max-Age=0"].join("; ");
}

/** Reads the pane token out of a raw Cookie header, or null. */
export function readPaneToken(cookieHeader: string | undefined): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const eqIndex = part.indexOf("=");
    if (eqIndex < 0) continue;
    if (part.slice(0, eqIndex).trim() !== PANE_COOKIE_NAME) continue;
    const value = part.slice(eqIndex + 1).trim();
    // Tokens are 32 random bytes, base64url — anything else is not ours.
    return /^[A-Za-z0-9_-]{43}$/.test(value) ? value : null;
  }
  return null;
}

export async function createPaneSession(identity: PaneIdentity): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  await db.insert(hubPaneSessionsTable).values({
    tokenHash: hashPaneToken(token),
    clerkUserId: identity.clerkUserId,
    email: identity.email,
    expiresAt: new Date(Date.now() + PANE_SESSION_TTL_MS),
  });
  return token;
}

/** Resolves a presented token to its identity, enforcing expiry/revocation. */
export async function resolvePaneSession(token: string): Promise<PaneIdentity | null> {
  const [row] = await db
    .select({
      clerkUserId: hubPaneSessionsTable.clerkUserId,
      email: hubPaneSessionsTable.email,
    })
    .from(hubPaneSessionsTable)
    .where(and(
      eq(hubPaneSessionsTable.tokenHash, hashPaneToken(token)),
      gt(hubPaneSessionsTable.expiresAt, new Date()),
      isNull(hubPaneSessionsTable.revokedAt),
    ))
    .limit(1);
  return row ?? null;
}

export async function revokePaneSession(token: string): Promise<void> {
  await db
    .update(hubPaneSessionsTable)
    .set({ revokedAt: new Date() })
    .where(and(
      eq(hubPaneSessionsTable.tokenHash, hashPaneToken(token)),
      isNull(hubPaneSessionsTable.revokedAt),
    ));
}
