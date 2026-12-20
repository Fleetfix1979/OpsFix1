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
  organizationIds: number[];
  nextUserId: number;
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
      // Direction #4 last-owner guard: refuse, change nothing.
      if (
        membership.role === "owner" &&
        state.memberships.filter(
          (m) => m.organizationId === membership.organizationId && m.role === "owner",
        ).length <= 1
      ) {
        return false;
      }
      state.memberships = state.memberships.filter((m) => m.id !== membership.id);
      // Direction #6: DB store delete-then-inserts the removal record
      // (by org+user or prior membership id) under the org lock, so a
      // stale removal row is replaced, never a unique-conflict 500.
      state.removals = state.removals.filter(
        (r) =>
          !(
            (r.organizationId === membership.organizationId &&
              r.userId === membership.userId) ||
            r.priorMembershipId === membership.id
          ),
      );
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
      return true;
    },
    async getUserByEmail(email) {
      return state.users.find((u) => u.email === email) ?? null;
    },
    async createUser(email, name) {
      const user = { id: state.nextUserId++, email, name };
      state.users.push(user);
      return user;
    },
    async listOrganizationIds() {
      return [...state.organizationIds];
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
    async listMembershipsForUser(userId) {
      return state.memberships.filter((m) => m.userId === userId);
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
    organizationIds: [7],
    nextUserId: 100,
    users: [
      { id: 11, email: "tech@example.com", name: "Tech One" },
      { id: 12, email: "owner@example.com", name: "Owner One" },
      { id: 13, email: "sales@example.com", name: "Sales One" },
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

test("unknown deactivate is 200 prior_role null; malformed reactivate still fails loudly", async () => {
  const state = seed();
  const h = handlersFor(state);
  // Direction #4: never a member here = no_record, not a failure.
  const missing = fakeRes();
  await h.deactivate(authed({ body: { shop_id: "7", record_id: 999 } }), missing.res);
  assert.equal(missing.captured.status, 200);
  assert.deepEqual(missing.captured.body, { prior_role: null });
  assert.equal(state.memberships.length, 2, "nothing changed");
  assert.equal(state.removals.length, 0, "no removal recorded for a non-member");

  const badRole = fakeRes();
  await h.reactivate(
    authed({ body: { shop_id: "7", email: "tech@example.com", prior_role: "superuser" } }),
    badRole.res,
  );
  assert.equal(badRole.captured.status, 400);

  // Direction #5: unknown user + valid body creates user + membership.
  const ghost = fakeRes();
  await h.reactivate(
    authed({
      body: {
        shop_id: "7", email: "ghost@example.com", name: "Ghost New",
        prior_role: "member:sales",
      },
    }),
    ghost.res,
  );
  assert.equal(ghost.captured.status, 200, "unknown user created, not 404");
  const ghostUser = state.users.find((u) => u.email === "ghost@example.com");
  assert.ok(ghostUser, "user row created");
  const ghostMembership = state.memberships.find((m) => m.userId === ghostUser!.id);
  assert.equal(ghostMembership?.organizationId, 7);
  assert.equal(ghostMembership?.role, "member");
  assert.equal(ghostMembership?.groupKey, "sales");

  // Unknown user with a genuinely malformed body (no name / no valid
  // prior_role) still 400s and creates nothing.
  const malformed = fakeRes();
  await h.reactivate(
    authed({ body: { shop_id: "7", email: "nobody@example.com", prior_role: null } }),
    malformed.res,
  );
  assert.equal(malformed.captured.status, 400);
  assert.equal(state.users.some((u) => u.email === "nobody@example.com"), false);
});

test("prior_role encoding round-trips and rejects unknown roles/groups", () => {
  assert.equal(encodePriorRole("owner", null), "owner");
  assert.deepEqual(decodePriorRole("member:sales"), { role: "member", groupKey: "sales" });
  assert.equal(decodePriorRole("member:unknown"), null);
  assert.equal(decodePriorRole(""), null);
  assert.equal(decodePriorRole(undefined), null);
});

test("reactivate: removal record's prior_role wins over the body (Direction #4)", async () => {
  const state = seed();
  const h = handlersFor(state);
  const off = fakeRes();
  await h.deactivate(authed({ body: { shop_id: "7", record_id: 101 } }), off.res);
  assert.equal(off.captured.status, 200);

  // Body claims a different role/group; the record must win.
  const on = fakeRes();
  await h.reactivate(
    authed({
      body: { shop_id: "7", email: "tech@example.com", prior_role: "owner" },
    }),
    on.res,
  );
  assert.equal(on.captured.status, 200);
  const restored = state.memberships.find((m) => m.userId === 11);
  assert.equal(restored?.role, "member", "record role wins, not body owner");
  assert.equal(restored?.groupKey, "technicians", "record group wins");

  // Even a missing body prior_role restores exactly from the record.
  const off2 = fakeRes();
  await h.deactivate(
    authed({ body: { shop_id: "7", record_id: restored!.id } }),
    off2.res,
  );
  const on2 = fakeRes();
  await h.reactivate(
    authed({ body: { shop_id: "7", email: "tech@example.com" } }),
    on2.res,
  );
  assert.equal(on2.captured.status, 200);
  assert.equal(state.memberships.find((m) => m.userId === 11)?.groupKey, "technicians");
});

test("reactivate with no removal record creates membership from body prior_role (Direction #4)", async () => {
  const state = seed();
  const h = handlersFor(state);
  assert.equal(state.memberships.some((m) => m.userId === 13), false);
  const on = fakeRes();
  await h.reactivate(
    authed({
      body: {
        shop_id: "7",
        email: "sales@example.com",
        name: "Sales One",
        prior_role: "member:sales",
      },
    }),
    on.res,
  );
  assert.equal(on.captured.status, 200);
  assert.deepEqual(on.captured.body, {});
  const created = state.memberships.find((m) => m.userId === 13);
  assert.equal(created?.organizationId, 7);
  assert.equal(created?.role, "member");
  assert.equal(created?.groupKey, "sales");
});

test("last-owner cascade deactivate refuses 409 and changes nothing (Direction #4)", async () => {
  const state = seed();
  const h = handlersFor(state);
  const before = JSON.stringify(state.memberships);
  const res1 = fakeRes();
  await h.deactivate(
    authed({ body: { shop_id: "7", record_id: 102, safe_removal: true } }),
    res1.res,
  );
  assert.equal(res1.captured.status, 409);
  assert.equal(JSON.stringify(state.memberships), before, "no state change");
  assert.equal(state.removals.length, 0, "no removal recorded");

  // With a second owner present, deactivating an owner succeeds.
  state.memberships.push({
    id: 103,
    organizationId: 7,
    userId: 13,
    email: "sales@example.com",
    name: "Sales One",
    role: "owner",
    groupKey: null,
  });
  const res2 = fakeRes();
  await h.deactivate(authed({ body: { shop_id: "7", record_id: 102 } }), res2.res);
  assert.equal(res2.captured.status, 200);
  assert.deepEqual(res2.captured.body, { prior_role: "owner" });
});

test("owner-role reactivate round-trip + Sean missing-email 400 (Direction #5)", async () => {
  const state = seed();
  const h = handlersFor(state);
  // Unknown owner (uuid shop_id, sole organization resolves): created
  // as owner — owner prior_role is accepted, not rejected.
  const on = fakeRes();
  await h.reactivate(
    authed({
      body: {
        shop_id: "00000000-0000-4000-8000-000000000001",
        email: "sean@example.com", name: "Sean Owner", prior_role: "owner",
      },
    }),
    on.res,
  );
  assert.equal(on.captured.status, 200);
  const sean = state.users.find((u) => u.email === "sean@example.com")!;
  const membership = state.memberships.find((m) => m.userId === sean.id);
  assert.equal(membership?.organizationId, 7, "sole organization resolved");
  assert.equal(membership?.role, "owner", "owner restored exactly");

  // Round-trip: deactivate (a second owner exists in seed) then
  // reactivate returns the owner role.
  const off = fakeRes();
  await h.deactivate(authed({ body: { shop_id: "7", record_id: membership!.id } }), off.res);
  assert.equal(off.captured.status, 200);
  assert.deepEqual(off.captured.body, { prior_role: "owner" });
  const back = fakeRes();
  await h.reactivate(
    authed({ body: { shop_id: "7", email: "sean@example.com", name: "Sean Owner", prior_role: "owner" } }),
    back.res,
  );
  assert.equal(back.captured.status, 200);
  assert.equal(state.memberships.find((m) => m.userId === sean.id)?.role, "owner");

  // Sean's live 400 reproduced: email null (HireFix feed) is rejected
  // as "email is required" before any role handling.
  const noEmail = fakeRes();
  await h.reactivate(
    authed({ body: { shop_id: "7", email: null, name: "Sean Owner", prior_role: "owner" } }),
    noEmail.res,
  );
  assert.equal(noEmail.captured.status, 400);
  assert.deepEqual(noEmail.captured.body, { error: "email is required" });
});

test("store failure answers 500 immediately instead of hanging (Direction #5)", async () => {
  const state = seed();
  const store = makeStore(state);
  store.listEmployees = async () => { throw new Error("db down"); };
  const h = createBotEmployeeHandlers({ store, token: () => TOKEN });
  const { res, captured } = fakeRes();
  // Direction #6: the failure is logged server-side, not swallowed —
  // the silent catch is why the live deactivate 500 had no named cause.
  const logged: unknown[][] = [];
  const originalError = console.error;
  console.error = (...args: unknown[]) => { logged.push(args); };
  try {
    await h.list(authed({ query: { shop_id: "7" } }), res);
  } finally {
    console.error = originalError;
  }
  assert.equal(captured.status, 500);
  assert.deepEqual(captured.body, { error: "Internal error" });
  assert.equal(logged.length, 1, "error logged server-side");
  assert.match(String(logged[0]?.[1]), /db down/);
});

test("existing active user deactivate -> list inactive -> reactivate restores (Direction #6)", async () => {
  // Production shape from George's live report: the Hub sends
  // { shop_id: <uuid>, record_id, safe_removal: true } for a
  // terminated employee who HAS a user/membership row — a real
  // removal, not an unknown-record no-op. That path 500'd live.
  const state = seed();
  const h = handlersFor(state);
  const shopId = "00000000-0000-4000-8000-000000000001";

  const off = fakeRes();
  await h.deactivate(
    authed({ body: { shop_id: shopId, record_id: 101, safe_removal: true } }),
    off.res,
  );
  assert.equal(off.captured.status, 200, "deactivate of existing member succeeds");
  assert.deepEqual(off.captured.body, { prior_role: "member:technicians" });
  assert.equal(state.removals.length, 1, "removal snapshot recorded");

  const list = fakeRes();
  await h.list(authed({ query: { shop_id: shopId } }), list.res);
  assert.equal(list.captured.status, 200);
  const employees = (list.captured.body as { employees: BotEmployee[] }).employees;
  assert.equal(
    employees.find((e) => e.id === 101)?.active,
    false,
    "list shows the deactivated employee active:false",
  );

  const on = fakeRes();
  await h.reactivate(
    authed({
      body: {
        shop_id: shopId,
        email: "tech@example.com",
        phone: null,
        name: "Tech One",
        prior_role: "member:technicians",
      },
    }),
    on.res,
  );
  assert.equal(on.captured.status, 200);
  const restored = state.memberships.find((m) => m.userId === 11);
  assert.equal(restored?.role, "member", "recorded role restored");
  assert.equal(restored?.groupKey, "technicians", "recorded group restored");
  assert.equal(state.removals.length, 0, "removal record cleared");

  // A stale removal row (same org+user / prior membership id, e.g.
  // left by an earlier partial cascade) must not fail the next
  // deactivate — delete-then-insert replaces it (Direction #6).
  state.removals.push({
    id: 999,
    organizationId: 7,
    userId: 11,
    email: "tech@example.com",
    name: "Tech One",
    priorRole: "member",
    priorGroupKey: null,
    priorMembershipId: restored!.id,
  });
  const off2 = fakeRes();
  await h.deactivate(
    authed({ body: { shop_id: shopId, record_id: restored!.id, safe_removal: true } }),
    off2.res,
  );
  assert.equal(off2.captured.status, 200, "stale removal row does not 500");
  assert.deepEqual(off2.captured.body, { prior_role: "member:technicians" });
  assert.equal(state.removals.length, 1, "stale row replaced, not duplicated");
  assert.equal(state.removals[0]?.priorGroupKey, "technicians");
});
