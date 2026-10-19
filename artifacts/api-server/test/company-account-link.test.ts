import assert from "node:assert/strict";
import test from "node:test";
import { and, eq, inArray } from "drizzle-orm";
import {
  db, membershipsTable, membershipRemovalsTable, organizationsTable, usersTable,
} from "@workspace/db";
import {
  linkCompanyAccount, maybeLinkCompanyAccount, parseCompanyAccountLink,
} from "../src/restore/linkCompanyAccount";

test("company account link validates configuration and stays dormant in development", async () => {
  assert.throws(() => parseCompanyAccountLink("{}"));
  assert.throws(() => parseCompanyAccountLink("null"));
  const prior = process.env.COMPANY_ACCOUNT_LINK;
  const priorNodeEnv = process.env.NODE_ENV;
  try {
    process.env.NODE_ENV = "development";
    process.env.COMPANY_ACCOUNT_LINK = "invalid JSON that must not be parsed in development";
    await maybeLinkCompanyAccount();
  } finally {
    if (prior === undefined) delete process.env.COMPANY_ACCOUNT_LINK;
    else process.env.COMPANY_ACCOUNT_LINK = prior;
    if (priorNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = priorNodeEnv;
  }
});

test("one-time company link is scoped, atomic and never restores revoked privileges", async () => {
  const marker = `company-link-${Date.now()}`;
  const organizations = await db.insert(organizationsTable).values([
    { name: `${marker}-real`, domain: `${marker}.test` },
    { name: `${marker}-empty`, domain: null },
    { name: `${marker}-unrelated`, domain: `${marker}-other.test` },
  ]).returning();
  const [target, source, unrelated] = organizations;
  assert.ok(target && source && unrelated);
  const users = await db.insert(usersTable).values([
    { clerkUserId: `${marker}-owner`, email: `${marker}@example.test`, name: "Approving Owner" },
    { clerkUserId: `${marker}-bot`, email: "", name: marker },
    { clerkUserId: `${marker}-other`, email: `${marker}-other@example.test`, name: "Other Owner" },
  ]).returning();
  const [owner, bot, other] = users;
  assert.ok(owner && bot && other);
  try {
    const rows = await db.insert(membershipsTable).values([
      { userId: owner.id, organizationId: target.id, role: "owner" },
      { userId: bot.id, organizationId: source.id, role: "owner" },
      { userId: other.id, organizationId: unrelated.id, role: "owner" },
    ]).returning();
    const botMembership = rows[1]!;
    const config = {
      username: marker, expectedClerkUserId: bot.clerkUserId,
      sourceMembershipId: botMembership.id, sourceOrganizationId: source.id,
      targetDomain: target.domain!, approvingOwnerEmail: owner.email,
    };
    const resolve = async () => bot.clerkUserId;
    await assert.rejects(linkCompanyAccount(config, async () => "wrong-identity"), /identity does not match/);
    await assert.rejects(linkCompanyAccount({ ...config, approvingOwnerEmail: other.email }, resolve), /owner not found/);
    await db.insert(membershipsTable).values({ userId: bot.id, organizationId: unrelated.id });
    await assert.rejects(linkCompanyAccount(config, resolve), /unexpected existing company access/);
    await db.delete(membershipsTable).where(and(
      eq(membershipsTable.userId, bot.id), eq(membershipsTable.organizationId, unrelated.id),
    ));
    await db.insert(membershipRemovalsTable).values({
      userId: bot.id, organizationId: target.id, email: "", removedByUserId: owner.id,
    });
    await assert.rejects(linkCompanyAccount(config, resolve), /previously revoked/);
    await db.delete(membershipRemovalsTable).where(eq(membershipRemovalsTable.userId, bot.id));
    const results = await Promise.all([linkCompanyAccount(config, resolve), linkCompanyAccount(config, resolve)]);
    assert.equal(results.filter((value) => value === "applied").length, 1);
    const current = await db.select().from(membershipsTable).where(eq(membershipsTable.userId, bot.id));
    assert.equal(current.length, 1);
    assert.equal(current[0]!.organizationId, target.id);
    assert.equal(current[0]!.role, "owner");
    const remaining = await db.select().from(organizationsTable)
      .where(inArray(organizationsTable.id, organizations.map((org) => org.id)));
    assert.equal(remaining.length, 3, "no company or company data is deleted");
    await db.update(membershipsTable).set({ role: "member" }).where(eq(membershipsTable.id, botMembership.id));
    assert.equal(await linkCompanyAccount(config, async () => { throw new Error("must not call Clerk again"); }), "already-applied");
    const [demoted] = await db.select().from(membershipsTable).where(eq(membershipsTable.id, botMembership.id));
    assert.equal(demoted!.role, "member", "later owner decisions are preserved");
    await db.delete(membershipsTable).where(eq(membershipsTable.id, botMembership.id));
    assert.equal(await linkCompanyAccount(config, resolve), "source-missing");
    assert.equal((await db.select().from(membershipsTable).where(eq(membershipsTable.userId, bot.id))).length, 0);
    const [untouched] = await db.select().from(membershipsTable).where(eq(membershipsTable.userId, other.id));
    assert.equal(untouched!.organizationId, unrelated.id);
    assert.equal(untouched!.role, "owner");
  } finally {
    await db.delete(organizationsTable).where(inArray(organizationsTable.id, organizations.map((org) => org.id)));
    await db.delete(usersTable).where(inArray(usersTable.id, users.map((user) => user.id)));
  }
});
