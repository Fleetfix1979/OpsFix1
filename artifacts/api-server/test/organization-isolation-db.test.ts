import assert from "node:assert/strict";
import test from "node:test";
import express, { type Request } from "express";
import type { Server } from "node:http";
import { eq, sql } from "drizzle-orm";

test("database-backed HTTP routes isolate organizations", { timeout: 30_000 }, async (t) => {
  const databaseUrl = process.env.DATABASE_URL;
  const isCi = process.env.CI === "true" || process.env.CI === "1";
  if (!databaseUrl) {
    if (isCi) {
      throw new Error("DATABASE_URL is required for organization isolation tests in CI");
    }
    t.skip("DATABASE_URL for an isolated test database is required locally");
    return;
  }
  if (isCi && !process.env.TEST_DATABASE_URL) {
    throw new Error("organization isolation tests must use TEST_DATABASE_URL in CI");
  }
  const { db, organizationsTable, usersTable, membershipsTable, invitationsTable,
    memosTable, rolesTable, playbooksTable, projectsTable, tasksTable, goalsTable,
    meetingsTable, knowledgeArticlesTable, knowledgeChunksTable } = await import("@workspace/db");
  try { await db.execute(sql`select 1`); } catch (error) {
    if (isCi) {
      throw new Error("organization isolation test database is unavailable in CI", { cause: error });
    }
    t.skip("isolated test database is unavailable locally"); return;
  }
  const marker = `isolation-${Date.now()}-${Math.random()}`;
  const orgIds: number[] = [];
  let server: Server | null = null;
  const { openai } = await import("@workspace/integrations-openai-ai-server");
  const chat = openai.chat.completions as unknown as { create: (input: unknown) => Promise<unknown> };
  const responses = openai.responses as unknown as { create: (input: unknown) => Promise<unknown> };
  const oldChat = chat.create;
  const oldResponses = responses.create;
  chat.create = async () => ({ choices: [{ message: { content: "No company standard covers this." } }] });
  responses.create = async () => ({ output_text: "No company standard covers this.", output: [] });
  try {
    const [a, b] = await db.insert(organizationsTable).values([
      { name: `${marker}-A`, domain: null, accessStatus: "trialing" },
      { name: `${marker}-B`, domain: null, accessStatus: "trialing" },
    ]).returning();
    assert.ok(a && b); orgIds.push(a.id, b.id);
    const [u] = await db.insert(usersTable).values({
      clerkUserId: marker, email: `${marker}@example.test`, name: "Test Owner",
    }).returning();
    assert.ok(u);
    const [foreignUser] = await db.insert(usersTable).values({
      clerkUserId: `${marker}-foreign`, email: `${marker}-foreign@example.test`, name: "B-SENTINEL Member",
    }).returning();
    await db.insert(membershipsTable).values({ userId: u.id, organizationId: a.id, role: "owner", groupKey: null });
    const [foreignMembership] = await db.insert(membershipsTable).values({
      userId: foreignUser!.id, organizationId: b.id, role: "member", groupKey: "sales",
    }).returning();
    const [memoA, memoB] = await db.insert(memosTable).values([
      { organizationId: a.id, title: `${marker}-memo-A`, body: "A", author: "A", category: "A", pinned: true },
      { organizationId: b.id, title: `${marker}-memo-B`, body: "B-SENTINEL", author: "B", category: "B", pinned: true },
    ]).returning();
    const [roleA, roleB] = await db.insert(rolesTable).values([
      { organizationId: a.id, title: `${marker}-role-A`, holder: "A", department: "A", responsibilities: "", kpis: [], groupKey: null },
      { organizationId: b.id, title: `${marker}-role-B`, holder: "B-SENTINEL", department: "B", responsibilities: "", kpis: [], groupKey: null },
    ]).returning();
    const [bookA, bookB] = await db.insert(playbooksTable).values([
      { organizationId: a.id, title: `${marker}-book-A`, category: "A", description: "", steps: [], owner: "A", knowledgeArticleId: null },
      { organizationId: b.id, title: `${marker}-book-B`, category: "B", description: "B-SENTINEL", steps: [], owner: "B", knowledgeArticleId: null },
    ]).returning();
    const [projectA, projectB] = await db.insert(projectsTable).values([
      { organizationId: a.id, name: `${marker}-project-A`, description: "", status: "active", owner: "A", dueDate: null },
      { organizationId: b.id, name: `${marker}-project-B`, description: "B-SENTINEL", status: "active", owner: "B", dueDate: null },
    ]).returning();
    const [taskA, taskB] = await db.insert(tasksTable).values([
      { organizationId: a.id, projectId: projectA!.id, title: `${marker}-task-A`, done: false, assignee: null },
      { organizationId: b.id, projectId: projectB!.id, title: `${marker}-task-B-SENTINEL`, done: false, assignee: null },
    ]).returning();
    await db.insert(goalsTable).values([
      { organizationId: a.id, title: `${marker}-goal-A`, description: "", horizon: "yearly", progress: 0, groupKey: null },
      { organizationId: b.id, title: `${marker}-goal-B-SENTINEL`, description: "", horizon: "yearly", progress: 0, groupKey: null },
    ]);
    await db.insert(meetingsTable).values([
      { organizationId: a.id, title: `${marker}-meeting-A`, cadence: "weekly", agenda: "", owner: "A", nextDate: null, groupKey: null },
      { organizationId: b.id, title: `${marker}-meeting-B-SENTINEL`, cadence: "weekly", agenda: "", owner: "B", nextDate: null, groupKey: null },
    ]);
    const [articleA, articleB] = await db.insert(knowledgeArticlesTable).values([
      { organizationId: a.id, title: `${marker}-knowledge-A`, source: "Standard", category: "A", groupKey: null, summary: "A", body: "A policy" },
      { organizationId: b.id, title: `${marker}-knowledge-B-SENTINEL`, source: "Standard", category: "B", groupKey: null, summary: "B", body: "B-SENTINEL policy" },
    ]).returning();
    await db.insert(knowledgeChunksTable).values([
      { organizationId: a.id, articleId: articleA!.id, heading: "A", content: "A policy", ordinal: 0 },
      { organizationId: b.id, articleId: articleB!.id, heading: "B", content: "B-SENTINEL policy", ordinal: 0 },
    ]);
    const [inviteA, inviteB] = await db.insert(invitationsTable).values([
      { organizationId: a.id, email: `${marker}-a@example.test`, role: "member", groupKey: null, status: "pending", invitedByUserId: u.id },
      { organizationId: b.id, email: `${marker}-b-SENTINEL@example.test`, role: "member", groupKey: null, status: "pending", invitedByUserId: u.id },
    ]).returning();

    const routers = await Promise.all([
      import("../src/routes/memos.ts"), import("../src/routes/roles.ts"),
      import("../src/routes/playbooks.ts"), import("../src/routes/projects.ts"),
      import("../src/routes/tasks.ts"), import("../src/routes/knowledge.ts"),
      import("../src/routes/assistant.ts"), import("../src/routes/dashboard.ts"),
      import("../src/routes/team.ts"), import("../src/routes/goals.ts"),
      import("../src/routes/meetings.ts"),
    ]);
    const context = {
      userId: u.id, clerkUserId: marker, email: `${marker}@example.test`, name: "Test Owner",
      organizationId: a.id, role: "owner", groupKey: null, organization: a,
    };
    const app = express(); app.use(express.json());
    app.use((req, res, next) => { (req as Request).orgContext = context; next(); });
    for (const r of routers) app.use(r.default);
    server = app.listen(0, "127.0.0.1");
    await new Promise<void>((resolve) => server!.once("listening", resolve));
    const port = (server.address() as { port: number }).port;
    const request = async (path: string, init?: RequestInit) => {
      const response = await fetch(`http://127.0.0.1:${port}${path}`, {
        ...init, headers: { "content-type": "application/json", ...init?.headers },
      });
      const text = await response.text();
      return { status: response.status, body: text ? JSON.parse(text) as unknown : null };
    };
    const noSentinel = (body: unknown) => assert.doesNotMatch(JSON.stringify(body), /SENTINEL/);
    for (const path of ["/memos", "/roles", "/playbooks", "/projects", "/goals", "/meetings",
      "/knowledge", "/team/members", "/team/invitations", "/dashboard/summary"]) {
      const result = await request(path); assert.equal(result.status, 200, path); noSentinel(result.body);
    }
    await db.update(invitationsTable)
      .set({ expiresAt: new Date(Date.now() - 60_000) })
      .where(eq(invitationsTable.id, inviteA!.id));
    const expiredInvitations = await request("/team/invitations");
    assert.equal(expiredInvitations.status, 200);
    const expiredInvite = (expiredInvitations.body as Array<{
      id: number; status: string; expiresAt: string;
    }>).find((invitation) => invitation.id === inviteA!.id);
    assert.equal(expiredInvite?.status, "expired");
    assert.ok(expiredInvite?.expiresAt);

    const renewed = await request(`/team/invitations/${inviteA!.id}/resend`, {
      method: "POST",
    });
    assert.equal(renewed.status, 200);
    assert.equal((renewed.body as { status: string }).status, "pending");
    assert.ok(new Date((renewed.body as { expiresAt: string }).expiresAt).getTime() > Date.now());

    const revoked = await request(`/team/invitations/${inviteA!.id}`, {
      method: "DELETE",
    });
    assert.equal(revoked.status, 204);
    const revokedInvitations = await request("/team/invitations");
    const revokedInvite = (revokedInvitations.body as Array<{
      id: number; status: string;
    }>).find((invitation) => invitation.id === inviteA!.id);
    assert.equal(revokedInvite?.status, "revoked");
    for (const path of [`/memos/${memoB!.id}`, `/roles/${roleB!.id}`,
      `/playbooks/${bookB!.id}`, `/projects/${projectB!.id}`,
      `/knowledge/${articleB!.id}`]) {
      assert.equal((await request(path)).status, 404, path);
    }
    for (const [path, body] of [
      [`/memos/${memoB!.id}`, { title: "attempt" }], [`/roles/${roleB!.id}`, { title: "attempt" }],
      [`/playbooks/${bookB!.id}`, { title: "attempt" }], [`/projects/${projectB!.id}`, { name: "attempt" }],
      [`/tasks/${taskB!.id}`, { title: "attempt" }], [`/knowledge/${articleB!.id}`, { title: "attempt" }],
    ] as const) {
      const result = await request(path, { method: "PATCH", body: JSON.stringify(body) });
      assert.equal(result.status, 404, path);
      const deleted = await request(path, { method: "DELETE" }); assert.equal(deleted.status, 404, path);
    }
    const assistant = await request("/assistant/ask", { method: "POST", body: JSON.stringify({ question: "B-SENTINEL policy" }) });
    assert.equal(assistant.status, 200); noSentinel(assistant.body);
    const teamDelete = await request(`/team/invitations/${inviteB!.id}`, { method: "DELETE" });
    assert.equal(teamDelete.status, 404);
    assert.equal(
      (await request(`/team/members/${foreignUser!.id}/group`, {
        method: "PATCH", body: JSON.stringify({ groupKey: "management" }),
      })).status,
      404,
    );
    assert.equal(
      (await request(`/team/members/${foreignUser!.id}/role`, {
        method: "PATCH", body: JSON.stringify({ role: "owner" }),
      })).status,
      404,
    );
    assert.equal(
      (await request(`/team/members/${foreignUser!.id}`, { method: "DELETE" })).status,
      404,
    );
    const [[foreignMemo], [foreignRole], [foreignBook], [foreignProject],
      [foreignTask], [foreignArticle], [foreignInvite], [foreignMemberAfter]] =
      await Promise.all([
        db.select().from(memosTable).where(eq(memosTable.id, memoB!.id)),
        db.select().from(rolesTable).where(eq(rolesTable.id, roleB!.id)),
        db.select().from(playbooksTable).where(eq(playbooksTable.id, bookB!.id)),
        db.select().from(projectsTable).where(eq(projectsTable.id, projectB!.id)),
        db.select().from(tasksTable).where(eq(tasksTable.id, taskB!.id)),
        db.select().from(knowledgeArticlesTable).where(eq(knowledgeArticlesTable.id, articleB!.id)),
        db.select().from(invitationsTable).where(eq(invitationsTable.id, inviteB!.id)),
        db.select().from(membershipsTable).where(eq(membershipsTable.id, foreignMembership!.id)),
      ]);
    assert.ok(foreignMemo); assert.equal(foreignMemo.title, `${marker}-memo-B`);
    assert.equal(foreignMemo.body, "B-SENTINEL");
    assert.ok(foreignRole); assert.equal(foreignRole.title, `${marker}-role-B`);
    assert.equal(foreignRole.holder, "B-SENTINEL");
    assert.ok(foreignBook); assert.equal(foreignBook.title, `${marker}-book-B`);
    assert.equal(foreignBook.description, "B-SENTINEL");
    assert.ok(foreignProject); assert.equal(foreignProject.name, `${marker}-project-B`);
    assert.equal(foreignProject.description, "B-SENTINEL");
    assert.ok(foreignTask); assert.equal(foreignTask.title, `${marker}-task-B-SENTINEL`);
    assert.ok(foreignArticle); assert.equal(foreignArticle.title, `${marker}-knowledge-B-SENTINEL`);
    assert.equal(foreignArticle.body, "B-SENTINEL policy");
    assert.ok(foreignInvite); assert.equal(foreignInvite.status, "pending");
    assert.ok(foreignMemberAfter); assert.equal(foreignMemberAfter.groupKey, "sales");
    assert.equal(foreignMemberAfter.role, "member");
    void inviteA; void bookA; void roleA; void taskA;
  } finally {
    if (server) await new Promise<void>((resolve) => server!.close(() => resolve()));
    chat.create = oldChat; responses.create = oldResponses;
    for (const id of orgIds) await db.delete(organizationsTable).where(eq(organizationsTable.id, id));
    await db.delete(usersTable).where(eq(usersTable.clerkUserId, marker));
  }
});