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
  /** Transactionally tombstone + record prior role + drop the membership. */
  applyDeactivation(membership: MembershipRecord): Promise<void>;
  getUserByEmail(
    email: string,
  ): Promise<{ id: number; email: string; name: string } | null>;
  getRemovalForUser(
    organizationId: number | null,
    userId: number,
    email: string,
  ): Promise<CascadeRemovalRecord | null>;
  getMembership(
    userId: number,
    organizationId: number,
  ): Promise<MembershipRecord | null>;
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
      await deps.store.applyDeactivation(membership);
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
    res.status(404).json({ error: "Employee record not found" });
  }

  async function reactivate(req: BotRequest, res: BotResponse): Promise<void> {
    if (!authorize(req, res)) return;
    const body = bodyRecord(req);
    const email =
      typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    if (!email) {
      res.status(400).json({ error: "email is required" });
      return;
    }
    const decoded = decodePriorRole(body.prior_role);
    if (!decoded) {
      res.status(400).json({ error: "prior_role is required and must be valid" });
      return;
    }
    const user = await deps.store.getUserByEmail(email);
    if (!user) {
      res.status(404).json({ error: "Employee not found" });
      return;
    }
    const shopOrganizationId = parseShopOrganizationId(body.shop_id);
    const removal = await deps.store.getRemovalForUser(
      shopOrganizationId,
      user.id,
      email,
    );
    const organizationId = removal?.organizationId ?? shopOrganizationId;
    if (organizationId === null) {
      res.status(404).json({ error: "No deactivated record for employee" });
      return;
    }
    await deps.store.applyReactivation({
      userId: user.id,
      email,
      organizationId,
      role: decoded.role,
      groupKey: decoded.groupKey,
      removal,
    });
    res.status(200).json({});
  }

  return { list, deactivate, reactivate };
}
