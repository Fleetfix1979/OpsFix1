import assert from "node:assert/strict";
import test from "node:test";
import {
  canRemoveMember,
  matchesMembershipRemoval,
  normalizeMemberEmail,
  shouldBlockSelfServeProvision,
} from "../src/lib/membershipAccess.ts";

test("removal tombstones are scoped to organization and identity", () => {
  const removal = {
    organizationId: 10,
    userId: 42,
    email: "removed@example.com",
  };

  assert.equal(
    matchesMembershipRemoval(removal, {
      organizationId: 10,
      userId: 42,
      email: "changed@example.com",
    }),
    true,
  );
  assert.equal(
    matchesMembershipRemoval(removal, {
      organizationId: 10,
      userId: 99,
      email: "REMOVED@example.com",
    }),
    true,
  );
  assert.equal(
    matchesMembershipRemoval(removal, {
      organizationId: 11,
      userId: 42,
      email: "removed@example.com",
    }),
    false,
  );
});

test("owner removal guards reject self and the last owner", () => {
  assert.deepEqual(
    canRemoveMember({
      requesterUserId: 42,
      targetUserId: 42,
      targetRole: "owner",
      ownerCount: 2,
    }),
    { allowed: false, reason: "self" },
  );
  assert.deepEqual(
    canRemoveMember({
      requesterUserId: 1,
      targetUserId: 42,
      targetRole: "owner",
      ownerCount: 1,
    }),
    { allowed: false, reason: "last_owner" },
  );
  assert.deepEqual(
    canRemoveMember({
      requesterUserId: 1,
      targetUserId: 42,
      targetRole: "owner",
      ownerCount: 2,
    }),
    { allowed: true },
  );
});

test("member email normalization is stable for explicit re-invites", () => {
  assert.equal(normalizeMemberEmail("  Person@Example.COM "), "person@example.com");
});

test("a removed identity cannot fall through to a fresh self-serve organization", () => {
  assert.equal(shouldBlockSelfServeProvision(true), true);
  assert.equal(shouldBlockSelfServeProvision(false), false);
});