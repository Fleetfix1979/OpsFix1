import { timingSafeEqual } from "node:crypto";

/**
 * OpsFix Direction #3 — employee offboarding cascade endpoints (Hub #65
 * app side). Contract (Hub employee-access-sync-store.ts header):
 *
 *   GET  {base}/bot/employees?shop_id=<uuid>
 *        -> { employees: [{ id, email, phone, name, role, active }] }
 *   POST {base}/bot/employees/deactivate
 *        { shop_id, record_id, safe_removal } -> { prior_role }
 *   POST {base}/bot/employees/reactivate
 *        { shop_id, email, phone, name, prior_role } -> {}
 *
 * All calls carry Authorization: Bearer $EMPLOYEE_SYNC_BOT_TOKEN (the
 * GEORGE_API_TOKEN value). Bot token only — no Clerk session.
 *
 * OpsFix model mapping:
 * - An "employee record" is a membership (memberships.id is record_id);
 *   the user row and all of the person's history (tasks, memos, goals…)
 *   are preserved on deactivation — safe removal, never a bare delete.
 * - Access removal reuses the existing membership_removals tombstone so
 *   tenancy cannot silently re-provision a terminated employee, and a
 *   feature-scoped employee_cascade_removals row records the exact
 *   prior role/group + prior membership id, which makes deactivate
 *   idempotent and reactivate exact.
 * - OpsFix role is owner|member plus an optional groupKey
 *   (leadership|management|sales|technicians). prior_role encodes both
 *   as "role" or "role:groupKey"; it is opaque to the Hub.
 * - OpsFix organizations have integer ids and no Hub shop uuid column.
 *   A numeric shop_id scopes to that organization; a non-numeric
 *   (uuid) shop_id is unmapped, so listing falls back to all
 *   organizations for the trusted bot caller and deactivate/reactivate
 *   resolve by record_id / removal tombstone. George: adding a
 *   shop_id mapping column would let this scope exactly — flagged in
 *   STATUS.md. Ambiguous cross-org matches are the Hub's to flag
 *   (Direction #65: ambiguous matches remove nothing).
 * - OpsFix users have no phone column; phone is reported as null,
 *   never invented.
 */

export const CASCADE_ROLES = ["owner", "member"] as const;
export const CASCADE_GROUPS = [
  "leadership",
  "management",
  "sales",
  "technicians",
] as const;

export type CascadeRole = (typeof CASCADE_ROLES)[number];
export type CascadeGroup = (typeof CASCADE_GROUPS)[number];

export interface BotEmployee {
  id: number;
  email: string;
  phone: string | null;
  name: string;
  role: string;
  active: boolean;
}

export interface MembershipRecord {
  id: number;
  organizationId: number;
  userId: number;
  email: string;
  name: string;
  role: string;
  groupKey: string | null;
}

export interface CascadeRemovalRecord {
  id: number;
  organizationId: number;
  userId: number;
  email: string;
  name: string;
  priorRole: string;
  priorGroupKey: string | null;
  priorMembershipId: number;
}

export interface BotEmployeeStore {
  listEmployees(organizationId: number | null): Promise<BotEmployee[]>;
  getMembershipById(recordId: number): Promise<MembershipRecord | null>;
  getRemovalByPriorMembershipId(
    recordId: number,
  ): Promise<CascadeRemovalRecord | null>;
  /**
   * Transactionally tombstone + record prior role + drop the membership.
   * Returns false, changing nothing, when the membership is the
   * organization's last owner (Direction #4: a cascade must never lock
   * an org out of its own app).
   */
  applyDeactivation(membership: MembershipRecord): Promise<boolean>;
  getUserByEmail(
    email: string,
  ): Promise<{ id: number; email: string; name: string } | null>;
  /**
   * Direction #5: create the user row for a reactivate naming a person
   * with no OpsFix user yet (restore-or-create). The DB store creates a
   * placeholder Clerk id (cascadePendingClerkId) that tenancy adopts on
   * the person's first real Clerk sign-in.
   */
  createUser(
    email: string,
    name: string,
  ): Promise<{ id: number; email: string; name: string }>;
  /** All organization ids — a sole organization resolves an unmapped shop_id. */
  listOrganizationIds(): Promise<number[]>;
  getRemovalForUser(
    organizationId: number | null,
    userId: number,
    email: string,
  ): Promise<CascadeRemovalRecord | null>;
  getMembership(
    userId: number,
    organizationId: number,
  ): Promise<MembershipRecord | null>;
  listMembershipsForUser(userId: number): Promise<MembershipRecord[]>;
  /** Transactionally clear tombstones and restore the exact prior role. */
  applyReactivation(input: {
    userId: number;
    email: string;
    organizationId: number;
    role: CascadeRole;
    groupKey: CascadeGroup | null;
    removal: CascadeRemovalRecord | null;
  }): Promise<void>;
}

/** Placeholder Clerk id for cascade-created users (Direction #5). */
export function cascadePendingClerkId(email: string): string {
  return `cascade-pending:${email.trim().toLowerCase()}`;
}

export function encodePriorRole(
  role: string,
  groupKey: string | null,
): string {
  return groupKey ? `${role}:${groupKey}` : role;
}

export function decodePriorRole(
  value: unknown,
): { role: CascadeRole; groupKey: CascadeGroup | null } | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const [role, group, ...rest] = value.trim().split(":");
  if (rest.length > 0) return null;
  if (!(CASCADE_ROLES as readonly string[]).includes(role ?? "")) return null;
  if (group === undefined || group === "") {
    return { role: role as CascadeRole, groupKey: null };
  }
  if (!(CASCADE_GROUPS as readonly string[]).includes(group)) return null;
  return { role: role as CascadeRole, groupKey: group as CascadeGroup };
}

/** Numeric shop_id -> organization id; uuid/unmapped -> null (see header). */
export function parseShopOrganizationId(shopId: unknown): number | null {
  if (typeof shopId === "number" && Number.isInteger(shopId) && shopId > 0) {
    return shopId;
  }
  if (typeof shopId === "string" && /^\d+$/.test(shopId.trim())) {
    const parsed = Number(shopId.trim());
    return parsed > 0 ? parsed : null;
  }
  return null;
}

export function parseRecordId(value: unknown): number | null {
  if (typeof value === "number" && Number.isInteger(value) && value > 0) {
    return value;
  }
  if (typeof value === "string" && /^\d+$/.test(value.trim())) {
    const parsed = Number(value.trim());
    return parsed > 0 ? parsed : null;
  }
  return null;
}

export function hasValidBotBearer(
  header: string | undefined,
  secret: string | undefined,
): boolean {
  const token = header?.match(/^Bearer\s+(\S+)$/i)?.[1];
  if (!token || !secret) return false;
  const actual = Buffer.from(token);
  const expected = Buffer.from(secret);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export interface BotRequest {
  get?: (name: string) => string | undefined;
  headers?: Record<string, string | string[] | undefined>;
  query?: Record<string, unknown>;
  body?: unknown;
}

export interface BotResponse {
  status(code: number): BotResponse;
  set(name: string, value: string): BotResponse;
  json(body: unknown): BotResponse;
}

function authorizationOf(req: BotRequest): string | undefined {
  const viaGet = req.get?.("authorization");
  if (viaGet) return viaGet;
  const raw = req.headers?.authorization;
  return Array.isArray(raw) ? raw[0] : raw;
}

function bodyRecord(req: BotRequest): Record<string, unknown> {
  return req.body && typeof req.body === "object"
    ? (req.body as Record<string, unknown>)
    : {};
}

export function createBotEmployeeHandlers(deps: {
  store: BotEmployeeStore;
  token: () => string | undefined;
}) {
  function authorize(req: BotRequest, res: BotResponse): boolean {
    res.set("Cache-Control", "no-store");
    if (!hasValidBotBearer(authorizationOf(req), deps.token())) {
      res
        .set("WWW-Authenticate", "Bearer")
        .status(401)
        .json({ error: "Unauthorized" });
      return false;
    }
    return true;
  }

  /**
   * Numeric shop_id wins; an unmapped (uuid) shop_id resolves to the
   * sole organization when the deployment has exactly one — otherwise
   * null (ambiguous, caller 400s rather than guessing an org).
   */
  async function resolveOrganizationId(
    shopOrganizationId: number | null,
  ): Promise<number | null> {
    if (shopOrganizationId !== null) return shopOrganizationId;
    const ids = await deps.store.listOrganizationIds();
    return ids.length === 1 ? ids[0]! : null;
  }

  async function list(req: BotRequest, res: BotResponse): Promise<void> {
    if (!authorize(req, res)) return;
    const organizationId = parseShopOrganizationId(req.query?.shop_id);
    const employees = await deps.store.listEmployees(organizationId);
    res.status(200).json({
      employees: employees.map((e) => ({
        id: e.id,
        email: e.email,
        phone: e.phone,
        name: e.name,
        role: e.role,
        active: e.active,
      })),
    });
  }

  async function deactivate(req: BotRequest, res: BotResponse): Promise<void> {
    if (!authorize(req, res)) return;
    const body = bodyRecord(req);
    const recordId = parseRecordId(body.record_id);
    if (recordId === null) {
      res.status(400).json({ error: "record_id is required" });
      return;
    }
    const membership = await deps.store.getMembershipById(recordId);
    if (membership) {
      const priorRole = encodePriorRole(membership.role, membership.groupKey);
      const applied = await deps.store.applyDeactivation(membership);
      if (!applied) {
        // Last owner: refuse, change nothing (Direction #4).
        res.status(409).json({
          error: "Cannot deactivate the organization's last owner",
        });
        return;
      }
      res.status(200).json({ prior_role: priorRole });
      return;
    }
    // Idempotent repeat: the membership is already gone, but the cascade
    // removal recorded the exact prior role for this record_id.
    const removal = await deps.store.getRemovalByPriorMembershipId(recordId);
    if (removal) {
      res.status(200).json({
        prior_role: encodePriorRole(removal.priorRole, removal.priorGroupKey),
      });
      return;
    }
    // Direction #4: the Hub deactivates every terminated employee in
    // every app. A record_id this app never had is a no_record case,
    // not a failure — 200 with prior_role null, matching
    // Anna/LoanerFix/ShopCoach exactly.
    res.status(200).json({ prior_role: null });
  }

  async function reactivate(req: BotRequest, res: BotResponse): Promise<void> {
    if (!authorize(req, res)) return;
    const body = bodyRecord(req);
    const email =
      typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    if (!email || !email.includes("@")) {
      // Direction #5 / Sean's pair: this is the 400 his restore hit —
      // the HireFix feed emitted email: null (HireFix Direction #4),
      // not an owner-role rejection. Owner prior_role decodes fine.
      res.status(400).json({ error: "email is required" });
      return;
    }
    let user = await deps.store.getUserByEmail(email);
    if (!user) {
      // Direction #5 restore-or-create: a person who exists in HireFix
      // but has no OpsFix user row yet gets the user + membership
      // created from the body, not a 404. Genuinely malformed bodies
      // (no name, no valid prior_role) stay 400 — there is nothing
      // honest to create from them.
      const name = typeof body.name === "string" ? body.name.trim() : "";
      const decoded = decodePriorRole(body.prior_role);
      if (!name || !decoded) {
        res.status(400).json({
          error: "name and a valid prior_role are required to create an employee",
        });
        return;
      }
      const organizationId = await resolveOrganizationId(
        parseShopOrganizationId(body.shop_id),
      );
      if (organizationId === null) {
        res.status(400).json({
          error: "shop_id is required to choose an organization",
        });
        return;
      }
      user = await deps.store.createUser(email, name);
      await deps.store.applyReactivation({
        userId: user.id,
        email,
        organizationId,
        role: decoded.role,
        groupKey: decoded.groupKey,
        removal: null,
      });
      res.status(200).json({});
      return;
    }
    const shopOrganizationId = parseShopOrganizationId(body.shop_id);
    const removal = await deps.store.getRemovalForUser(
      shopOrganizationId,
      user.id,
      email,
    );
    if (removal) {
      // Direction #4: the removal record's stored prior_role wins over
      // the request body (same as ShopCoach). The body value is not
      // consulted, so a stale or missing body prior_role cannot fail
      // or alter an exact restore.
      const recorded = decodePriorRole(
        encodePriorRole(removal.priorRole, removal.priorGroupKey),
      );
      if (!recorded) {
        res.status(400).json({ error: "Recorded prior_role is invalid" });
        return;
      }
      await deps.store.applyReactivation({
        userId: user.id,
        email,
        organizationId: removal.organizationId,
        role: recorded.role,
        groupKey: recorded.groupKey,
        removal,
      });
      res.status(200).json({});
      return;
    }
    // No removal record: restore/create the membership from the body's
    // prior_role instead of 404ing (Direction #4). A missing/invalid
    // prior_role here is genuinely malformed — there is nothing else
    // to restore from — so it stays a 400.
    const decoded = decodePriorRole(body.prior_role);
    if (!decoded) {
      res.status(400).json({ error: "prior_role is required and must be valid" });
      return;
    }
    let organizationId = shopOrganizationId;
    if (organizationId === null) {
      // Unmapped (uuid) shop_id — the accepted limitation in the
      // header. If the user already belongs to exactly one
      // organization, that is unambiguously the one to restore.
      const memberships = await deps.store.listMembershipsForUser(user.id);
      if (memberships.length === 1) {
        organizationId = memberships[0]!.organizationId;
      } else if (memberships.length === 0) {
        // Never a member here. Direction #5: if the deployment has a
        // sole organization, create the membership there; only when
        // no organization can be chosen is this the no_record no-op
        // (Direction #4) — a well-formed reactivate must not fail.
        organizationId = await resolveOrganizationId(null);
        if (organizationId === null) {
          res.status(200).json({});
          return;
        }
      } else {
        res.status(400).json({
          error: "shop_id is required to choose an organization",
        });
        return;
      }
    }
    await deps.store.applyReactivation({
      userId: user.id,
      email,
      organizationId,
      role: decoded.role,
      groupKey: decoded.groupKey,
      removal: null,
    });
    res.status(200).json({});
  }

  // Direction #5 timeout fix: the router fires these with `void`, so an
  // async rejection used to leave the Hub request hanging until its
  // 10s timeout — the live "operation timeout" pairs. Every failure
  // now answers immediately with a 500 the Hub flags and retries.
  const guarded =
    (fn: (req: BotRequest, res: BotResponse) => Promise<void>) =>
    async (req: BotRequest, res: BotResponse): Promise<void> => {
      try {
        await fn(req, res);
      } catch (error) {
        // Direction #6: log server-side before answering. The silent
        // catch hid the deactivate 500's cause from everyone — the
        // Hub only ever saw "HTTP 500". Client body unchanged.
        console.error("bot employees route failed:", error);
        try {
          res.status(500).json({ error: "Internal error" });
        } catch {
          // Response already gone; nothing honest left to send.
        }
      }
    };

  return {
    list: guarded(list),
    deactivate: guarded(deactivate),
    reactivate: guarded(reactivate),
  };
}
