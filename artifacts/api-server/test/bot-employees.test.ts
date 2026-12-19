import assert from "node:assert/strict";
import test from "node:test";
import {
  createBotEmployeeHandlers,
  decodePriorRole,
  encodePriorRole,
  type BotEmployee,
  type BotEmployeeStore,
  type BotRequest,
  type BotResponse,
  type CascadeRemovalRecord,
  type MembershipRecord,
} from "../src/lib/botEmployees.ts";

/**
 * OpsFix Direction #3 — hermetic route-logic tests. The in-memory store
 * mirrors the DB store's semantics (membership = employee record,
 * tombstone + cascade removal on deactivate, exact restore on
 * reactivate, user history untouched). DB wiring is exercised by the
 * isolated-DB suite at review/publish.
 */

const TOKEN = "test-bot-token";

interface FakeState {
  memberships: MembershipRecord[];
  removals: CascadeRemovalRecord[];
  users: { id: number; email: string; name: string }[];
  history: { userId: number; kind: string; title: string }[];
  nextRemovalId: number;
  nextMembershipId: number;
}

function makeStore(state: FakeState): BotEmployeeStore {
  return {
    async listEmployees(organizationId): Promise<BotEmployee[]> {
      const active = state.memberships
        .filter((m) => organizationId === null || m.organizationId === organizationId)
        .map((m) => ({
          id: m.id,
          email: m.email,
          phone: null,
          name: m.name,
          role: encodePriorRole(m.role, m.groupKey),
          active: true,
        }));
      const inactive = state.removals
        .filter((r) => organizationId === null || r.organizationId === organizationId)
        .map((r) => ({
          id: r.priorMembershipId,
          email: r.email,
          phone: null,
          name: r.name,
          role: encodePriorRole(r.priorRole, r.priorGroupKey),
          active: false,
        }));
      return [...active, ...inactive];
    },
    async getMembershipById(recordId) {
      return state.memberships.find((m) => m.id === recordId) ?? null;
    },
    async getRemovalByPriorMembershipId(recordId) {
      return state.removals.find((r) => r.priorMembershipId === recordId) ?? null;
    },
    async applyDeactivation(membership) {
      state.memberships = state.memberships.filter((m) => m.id !== membership.id);
      state.removals.push({
        id: state.nextRemovalId++,
        organizationId: membership.organizationId,
        userId: membership.userId,
        email: membership.email,
        name: membership.name,
        priorRole: membership.role,
        priorGroupKey: membership.groupKey,
        priorMembershipId: membership.id,
      });
      // Safe removal: user row and history deliberately untouched.
    },
    async getUserByEmail(email) {
      return state.users.find((u) => u.email === email) ?? null;
    },
    async getRemovalForUser(organizationId, userId, email) {
      return (
        state.removals.find(
          (r) =>
            (organizationId === null || r.organizationId === organizationId) &&
            (r.userId === userId || r.email === email),
        ) ?? null
      );
    },
    async getMembership(userId, organizationId) {
      return (
        state.memberships.find(
          (m) => m.userId === userId && m.organizationId === organizationId,
        ) ?? null
      );
    },
    async applyReactivation(input) {
      if (input.removal) {
        state.removals = state.removals.filter((r) => r.id !== input.removal!.id);
      }
      const existing = state.memberships.find(
        (m) => m.userId === input.userId && m.organizationId === input.organizationId,
      );
      const user = state.users.find((u) => u.id === input.userId)!;
      if (existing) {
        existing.role = input.role;
        existing.groupKey = input.groupKey;
      } else {
        state.memberships.push({
          id: state.nextMembershipId++,
          organizationId: input.organizationId,
          userId: input.userId,
          email: user.email,
          name: user.name,
          role: input.role,
          groupKey: input.groupKey,
        });
      }
    },
  };
}

function seed(): FakeState {
  return {
    users: [
      { id: 11, email: "tech@example.com", name: "Tech One" },
      { id: 12, email: "owner@example.com", name: "Owner One" },
    ],
    memberships: [
      {
        id: 101,
        organizationId: 7,
        userId: 11,
        email: "tech@example.com",
        name: "Tech One",
        role: "member",
        groupKey: "technicians",
      },
      {
        id: 102,
        organizationId: 7,
        userId: 12,
        email: "owner@example.com",
        name: "Owner One",
        role: "owner",
        groupKey: null,
      },
    ],
    removals: [],
    history: [
      { userId: 11, kind: "task", title: "Completed inspection" },
      { userId: 11, kind: "memo", title: "Shift note" },
    ],
    nextRemovalId: 1,
    nextMembershipId: 200,
  };
}

function fakeRes() {
  const captured: { status: number; body: unknown; headers: Record<string, string> } = {
    status: 0,
    body: undefined,
    headers: {},
  };
  const res: BotResponse = {
    status(code) {
      captured.status = code;
      return res;
    },
    set(name, value) {
      captured.headers[name] = value;
      return res;
    },
    json(body) {
      captured.body = body;
      return res;
    },
  };
  return { res, captured };
}

function authed(extra: Partial<BotRequest> = {}): BotRequest {
  return { headers: { authorization: `Bearer ${TOKEN}` }, ...extra };
}

function handlersFor(state: FakeState) {
  return createBotEmployeeHandlers({ store: makeStore(state), token: () => TOKEN });
}

test("list returns the exact contract shape", async () => {
  const h = handlersFor(seed());
  const { res, captured } = fakeRes();
  await h.list(authed({ query: { shop_id: "7" } }), res);
  assert.equal(captured.status, 200);
  assert.deepEqual(captured.body, {
    employees: [
      {
        id: 101,
        email: "tech@example.com",
        phone: null,
        name: "Tech One",
        role: "member:technicians",
        active: true,
      },
      {
        id: 102,
        email: "owner@example.com",
        phone: null,
        name: "Owner One",
        role: "owner",
        active: true,
      },
    ],
  });
});

test("all three routes reject missing and wrong bot tokens with 401", async () => {
  const h = handlersFor(seed());
  const calls: [string, (req: BotRequest, res: BotResponse) => Promise<void>, Partial<BotRequest>][] = [
    ["list", h.list, { query: { shop_id: "7" } }],
    ["deactivate", h.deactivate, { body: { shop_id: "7", record_id: 101 } }],
    [
      "reactivate",
      h.reactivate,
      { body: { shop_id: "7", email: "tech@example.com", prior_role: "member" } },
    ],
  ];
  for (const [name, fn, extra] of calls) {
    for (const headers of [{}, { authorization: "Bearer wrong-token" }]) {
      const { res, captured } = fakeRes();
      await fn({ headers, ...extra }, res);
      assert.equal(captured.status, 401, `${name} must 401 without a valid bot token`);
    }
  }
});

test("deactivate records and returns prior_role, preserves history, is idempotent", async () => {
  const state = seed();
  const h = handlersFor(state);
  const historyBefore = [...state.history];

  const first = fakeRes();
  await h.deactivate(
    authed({ body: { shop_id: "7", record_id: 101, safe_removal: true } }),
    first.res,
  );
  assert.equal(first.captured.status, 200);
  assert.deepEqual(first.captured.body, { prior_role: "member:technicians" });
  assert.equal(state.memberships.some((m) => m.id === 101), false);
  assert.equal(state.users.some((u) => u.id === 11), true, "user row preserved");
  assert.deepEqual(state.history, historyBefore, "history survives deactivation");

  const second = fakeRes();
  await h.deactivate(
    authed({ body: { shop_id: "7", record_id: 101, safe_removal: true } }),
    second.res,
  );
  assert.equal(second.captured.status, 200, "repeat deactivate is a no-op success");
  assert.deepEqual(second.captured.body, { prior_role: "member:technicians" });
  assert.equal(state.removals.length, 1, "no second destructive action");

  const list = fakeRes();
  await h.list(authed({ query: { shop_id: "7" } }), list.res);
  const employees = (list.captured.body as { employees: BotEmployee[] }).employees;
  assert.deepEqual(
    employees.find((e) => e.id === 101),
    {
      id: 101,
      email: "tech@example.com",
      phone: null,
      name: "Tech One",
      role: "member:technicians",
      active: false,
    },
  );
});

test("reactivate restores the exact recorded prior role and group", async () => {
  const state = seed();
  const h = handlersFor(state);
  const off = fakeRes();
  await h.deactivate(authed({ body: { shop_id: "7", record_id: 101 } }), off.res);
  const priorRole = (off.captured.body as { prior_role: string }).prior_role;

  const on = fakeRes();
  await h.reactivate(
    authed({
      body: {
        shop_id: "7",
        email: "tech@example.com",
        phone: null,
        name: "Tech One",
        prior_role: priorRole,
      },
    }),
    on.res,
  );
  assert.equal(on.captured.status, 200);
  assert.deepEqual(on.captured.body, {});
  const restored = state.memberships.find((m) => m.userId === 11);
  assert.equal(restored?.role, "member");
  assert.equal(restored?.groupKey, "technicians", "exact group, not a default");
  assert.equal(state.removals.length, 0, "tombstone cleared");
});

test("unknown records and invalid prior_role fail loudly, never silently", async () => {
  const h = handlersFor(seed());
  const missing = fakeRes();
  await h.deactivate(authed({ body: { shop_id: "7", record_id: 999 } }), missing.res);
  assert.equal(missing.captured.status, 404);

  const badRole = fakeRes();
  await h.reactivate(
    authed({ body: { shop_id: "7", email: "tech@example.com", prior_role: "superuser" } }),
    badRole.res,
  );
  assert.equal(badRole.captured.status, 400);

  const ghost = fakeRes();
  await h.reactivate(
    authed({ body: { shop_id: "7", email: "ghost@example.com", prior_role: "member" } }),
    ghost.res,
  );
  assert.equal(ghost.captured.status, 404);
});

test("prior_role encoding round-trips and rejects unknown roles/groups", () => {
  assert.equal(encodePriorRole("owner", null), "owner");
  assert.deepEqual(decodePriorRole("member:sales"), { role: "member", groupKey: "sales" });
  assert.equal(decodePriorRole("member:unknown"), null);
  assert.equal(decodePriorRole(""), null);
  assert.equal(decodePriorRole(undefined), null);
});
