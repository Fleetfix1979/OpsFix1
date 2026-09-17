import assert from "node:assert/strict";
import test from "node:test";
import {
  canRemoveMember,
  matchesMembershipRemoval,
  normalizeMemberEmail,
  shouldBlockSelfServeProvision,
  decideAutomaticAssignment,
  matchesAutomaticAssignmentTarget,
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

test("automatic onboarding waits for first login, then applies only to the exact member", () => {
  assert.equal(
    decideAutomaticAssignment({
      assignmentStatus: "pending",
      hasRemovalTombstone: false,
      membershipRole: null,
      membershipGroupKey: null,
    }),
    "wait_for_membership",
  );
  assert.equal(
    decideAutomaticAssignment({
      assignmentStatus: "pending",
      hasRemovalTombstone: false,
      membershipRole: "member",
      membershipGroupKey: null,
    }),
    "apply",
  );
});

test("automatic onboarding is idempotent and never overwrites owner edits", () => {
  assert.equal(
    decideAutomaticAssignment({
      assignmentStatus: "consumed",
      hasRemovalTombstone: false,
      membershipRole: "member",
      membershipGroupKey: null,
    }),
    "ignore",
  );
  assert.equal(
    decideAutomaticAssignment({
      assignmentStatus: "pending",
      hasRemovalTombstone: false,
      membershipRole: "member",
      membershipGroupKey: "sales",
    }),
    "consume",
  );
  assert.equal(
    decideAutomaticAssignment({
      assignmentStatus: "pending",
      hasRemovalTombstone: false,
      membershipRole: "owner",
      membershipGroupKey: null,
    }),
    "consume",
  );
});

test("automatic onboarding cannot cross an email or organization boundary", () => {
  assert.equal(
    matchesAutomaticAssignmentTarget({
      assignmentOrganizationId: 7,
      targetOrganizationId: 7,
      assignmentEmail: "JUSTING@OBRYANAUTOREPAIR.COM",
      targetEmail: "justing@obryanautorepair.com",
    }),
    true,
  );
  assert.equal(
    matchesAutomaticAssignmentTarget({
      assignmentOrganizationId: 8,
      targetOrganizationId: 7,
      assignmentEmail: "justing@obryanautorepair.com",
      targetEmail: "justing@obryanautorepair.com",
    }),
    false,
  );
  assert.equal(
    matchesAutomaticAssignmentTarget({
      assignmentOrganizationId: 7,
      targetOrganizationId: 7,
      assignmentEmail: "someone-else@obryanautorepair.com",
      targetEmail: "justing@obryanautorepair.com",
    }),
    false,
  );
});

test("removal and revoked grants can never be reapplied", () => {
  assert.equal(
    decideAutomaticAssignment({
      assignmentStatus: "revoked",
      hasRemovalTombstone: true,
      membershipRole: "member",
      membershipGroupKey: null,
    }),
    "ignore",
  );
  assert.equal(
    decideAutomaticAssignment({
      assignmentStatus: "pending",
      hasRemovalTombstone: true,
      membershipRole: "member",
      membershipGroupKey: null,
    }),
    "revoke",
  );
});