import assert from "node:assert/strict";
import test from "node:test";
import express from "express";
import { eq, inArray } from "drizzle-orm";
import { db, organizationsTable, usersTable, userFeedbackTable } from "@workspace/db";
import { createFeedbackRouter } from "../src/routes/feedback";
import type { OrgContext } from "../src/middlewares/tenancy";

test("staff feedback uses authenticated identity; review is admin-only and tenant-scoped", async () => {
  const companies = await db.insert(organizationsTable).values([
    { name: "Feedback target" }, { name: "Other feedback company" },
  ]).returning();
  const users = await db.insert(usersTable).values([
    { clerkUserId: "feedback-test-staff", email: "staff@example.invalid", name: "Staff Display Name" },
    { clerkUserId: "feedback-test-owner", email: "owner@example.invalid", name: "Owner" },
  ]).returning();
  const app = express();
  app.use(express.json());
  app.use((req, res, next) => {
    if (req.get("x-test-auth") === "none") { res.sendStatus(401); return; }
    const company = req.get("x-test-company") === "other" ? companies[1]! : companies[0]!;
    const role = req.get("x-test-role") ?? "member";
    const user = role === "member" ? users[0]! : users[1]!;
    req.orgContext = {
      userId: user.id, clerkUserId: user.clerkUserId, email: user.email, name: user.name,
      organizationId: company.id, organization: company, role, groupKey: "technicians",
    } satisfies OrgContext;
    next();
  });
  app.use(createFeedbackRouter(async (ctx) => ctx.userId === users[0]!.id ? "staff-username" : "owner-username"));
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const request = (method: string, path = "/feedback", body?: unknown, headers: Record<string, string> = {}) =>
    fetch(`http://127.0.0.1:${address.port}${path}`, {
      method, headers: { "Content-Type": "application/json", ...headers },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  try {
    assert.equal((await request("POST", "/feedback", { text: "Hi", page: "/" }, { "x-test-auth": "none" })).status, 401);
    const sent = await request("POST", "/feedback", { text: "  Staff test feedback  ", page: "/playbooks?token=private#section", category: "bug" });
    assert.equal(sent.status, 201);
    const feedback = await sent.json();
    assert.equal(feedback.username, "staff-username");
    assert.equal(feedback.role, "member");
    assert.equal(feedback.groupKey, "technicians");
    assert.equal(feedback.page, "/playbooks");
    assert.equal(feedback.text, "Staff test feedback");
    assert.equal(feedback.category, "bug");
    assert.equal(feedback.status, "new");
    assert.ok(Number.isFinite(Date.parse(feedback.createdAt)));
    const [stored] = await db.select().from(userFeedbackTable).where(eq(userFeedbackTable.id, feedback.id));
    assert.equal(stored!.userId, users[0]!.id);
    assert.equal(stored!.organizationId, companies[0]!.id);
    assert.equal((await request("GET")).status, 403);
    assert.equal((await request("PATCH", `/feedback/${feedback.id}`, { status: "resolved" })).status, 403);
    const owner = { "x-test-role": "owner" };
    const foreign = { ...owner, "x-test-company": "other" };
    assert.deepEqual(await (await request("GET", "/feedback", undefined, foreign)).json(), []);
    assert.equal((await request("PATCH", `/feedback/${feedback.id}`, { status: "resolved" }, foreign)).status, 404);
    const second = await request("POST", "/feedback", { text: "<script>not executable</script>", page: "/ask" });
    assert.equal(second.status, 201);
    assert.equal((await second.json()).category, null);
    const inbox = await (await request("GET", "/feedback", undefined, owner)).json();
    assert.equal(inbox.length, 2);
    assert.equal(inbox[1].id, feedback.id);
    for (const role of ["owner", "admin"]) {
      const updated = await request("PATCH", `/feedback/${feedback.id}`, { status: role === "owner" ? "reviewed" : "resolved" }, { "x-test-role": role });
      assert.equal(updated.status, 200);
      assert.equal((await updated.json()).status, role === "owner" ? "reviewed" : "resolved");
    }
    assert.equal((await request("PATCH", `/feedback/${feedback.id}`, { status: "invalid" }, owner)).status, 400);
    assert.equal((await request("PATCH", "/feedback/invalid", { status: "new" }, owner)).status, 400);
    for (const invalid of [
      { text: "   ", page: "/" },
      { text: "x".repeat(10001), page: "/" },
      { text: "Hi", page: "//elsewhere.example" },
      { text: "Hi", page: "https://elsewhere.example" },
      { text: "Hi", page: "/", category: "invalid" },
      { text: "Hi", page: "/", username: "Spoofed", role: "owner" },
      { text: "Hi", page: "/", organizationId: companies[1]!.id },
    ]) assert.equal((await request("POST", "/feedback", invalid)).status, 400);
    const persisted = await (await request("GET", "/feedback", undefined, owner)).json();
    assert.equal(persisted.find((item: { id: number }) => item.id === feedback.id).status, "resolved");
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    await db.delete(organizationsTable).where(inArray(organizationsTable.id, companies.map((company) => company.id)));
    await db.delete(usersTable).where(inArray(usersTable.id, users.map((user) => user.id)));
  }
});
