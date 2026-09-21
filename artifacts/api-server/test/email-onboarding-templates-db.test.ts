import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import test, { after } from "node:test";
import express, { type Express } from "express";
import { and, eq } from "drizzle-orm";

let databasePool: { end: () => Promise<void> } | null = null;

after(async () => {
  if (databasePool) await databasePool.end();
});

function makeTemplate(subject: string, body = "Owner-authored {{email}}") {
  return { subject, body };
}

async function listen(app: Express): Promise<{ server: Server; url: string }> {
  const server = createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  return { server, url: `http://127.0.0.1:${address.port}` };
}

async function close(server: Server): Promise<void> {
  await new Promise<void>((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve())),
  );
}

test("template routes reject non-owners, including preview, and reject cross-org input", async () => {
  const { default: templateRouter } =
    await import("../src/routes/emailOnboardingTemplates.ts");

  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    req.orgContext = {
      userId: Number(req.header("x-test-session") ?? 1),
      clerkUserId: `owner-${req.header("x-test-session") ?? "1"}`,
      email: "owner@example.com",
      name: "Synthetic owner",
      organizationId: Number(req.header("x-test-org")),
      role: (req.header("x-test-role") ?? "owner") as "owner" | "member",
      groupKey: null,
      organization: {} as never,
    };
    next();
  });
  app.use(templateRouter);
  const { server, url } = await listen(app);

  async function request(
    path: string,
    init: RequestInit = {},
    role = "member",
    organizationId = 1,
  ): Promise<Response> {
    const headers = new Headers(init.headers);
    headers.set("content-type", "application/json");
    headers.set("x-test-role", role);
    headers.set("x-test-org", String(organizationId));
    return fetch(`${url}${path}`, { ...init, headers });
  }

  try {
    const deniedRequests: Array<[string, RequestInit]> = [
      ["/team/email-onboarding/templates", { method: "GET" }],
      [
        "/team/email-onboarding/templates/day2",
        { method: "PUT", body: JSON.stringify(makeTemplate("Denied")) },
      ],
      ["/team/email-onboarding/templates/day2", { method: "DELETE" }],
      [
        "/team/email-onboarding/templates/day2/preview",
        { method: "POST", body: JSON.stringify(makeTemplate("Denied")) },
      ],
      ["/team/email-onboarding/templates/day2/revisions", { method: "GET" }],
      ["/team/email-onboarding/templates/day2/revisions/1", { method: "GET" }],
      [
        "/team/email-onboarding/templates/day2/revisions/1/restore",
        { method: "POST" },
      ],
    ];
    for (const [path, init] of deniedRequests) {
      const response = await request(path, init);
      assert.equal(response.status, 403, `${init.method} ${path}`);
    }

    const crossOrgPayload = await request(
      "/team/email-onboarding/templates/day2",
      {
        method: "PUT",
        body: JSON.stringify({
          ...makeTemplate("Cross-org attempt"),
          organizationId: 999_999,
        }),
      },
      "owner",
      1,
    );
    assert.equal(crossOrgPayload.status, 400);

    const invalidToken = await request(
      "/team/email-onboarding/templates/day2/preview",
      {
        method: "POST",
        body: JSON.stringify(makeTemplate("Invalid", "Hello {{password}}")),
      },
      "owner",
      1,
    );
    assert.equal(invalidToken.status, 400);

    const preview = await request(
      "/team/email-onboarding/templates/day2/preview",
      {
        method: "POST",
        body: JSON.stringify(
          makeTemplate("Preview only", "Hello {{email}} {{signInUrl}}"),
        ),
      },
      "owner",
      1,
    );
    assert.equal(preview.status, 200);
    const previewBody = (await preview.json()) as {
      subject: string;
      text: string;
      html: string;
    };
    assert.equal(previewBody.subject, "Preview only");
    assert.match(previewBody.text, /new\.teammate@example\.com/);
    assert.match(previewBody.text, /https:\/\/opsfix\.solutions\/sign-in/);

    for (const path of [
      "/team/email-onboarding/templates/day2/revisions?limit=0",
      "/team/email-onboarding/templates/day2/revisions?limit=1.5",
      "/team/email-onboarding/templates/day2/revisions?limit=101",
      "/team/email-onboarding/templates/day2/revisions?cursor=not%20base64url",
      "/team/email-onboarding/templates/day2/revisions/1.5",
    ]) {
      const response = await request(path, {}, "owner", 1);
      assert.equal(response.status, 400, path);
    }
  } finally {
    await close(server);
  }
});

test("template overrides and revision history are tenant-isolated and restorable", async (t) => {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl || /localhost\/opsfix_test/.test(databaseUrl)) {
    t.skip("DATABASE_URL for the development database is required");
    return;
  }

  const previousNodeEnv = process.env.NODE_ENV;
  const previousIdentity = process.env.REPL_IDENTITY;
  process.env.NODE_ENV = "test";
  process.env.REPL_IDENTITY = "synthetic-email-onboarding-revisions-test";

  const {
    db,
    pool,
    emailOnboardingTemplateRevisionsTable,
    emailOnboardingTemplatesTable,
    organizationsTable,
  } = await import("@workspace/db");
  databasePool = pool;
  const {
    EmailOnboardingTemplateConflictError,
    InvalidEmailOnboardingTemplateRevisionCursorError,
    getEmailOnboardingTemplateRevision,
    getEmailOnboardingTemplateRevisions,
    getEmailOnboardingTemplates,
    resetEmailOnboardingTemplate,
    restoreEmailOnboardingTemplateRevision,
    saveEmailOnboardingTemplate,
  } = await import("../src/lib/emailOnboardingTemplateStore.ts");
  const { getDefaultEmailTemplate, STEPS } =
    await import("../src/lib/emailOnboardingTemplates.ts");

  const marker = `email-onboarding-snapshot-${Date.now()}-${Math.random()}`;
  let organizationAId: number | null = null;
  let organizationBId: number | null = null;

  try {
    const [organizationA] = await db
      .insert(organizationsTable)
      .values({
        name: `${marker}-a`,
        domain: "obryanautorepair.com",
        accessStatus: "free_domain",
      })
      .returning();
    const [organizationB] = await db
      .insert(organizationsTable)
      .values({
        name: `${marker}-b`,
        domain: "obryanautorepair.com",
        accessStatus: "free_domain",
      })
      .returning();
    organizationAId = organizationA!.id;
    organizationBId = organizationB!.id;

    const defaultsForB = await getEmailOnboardingTemplates(organizationBId);
    assert.deepEqual(
      defaultsForB.map(({ step, subject, body, isCustom }) => ({
        step,
        subject,
        body,
        isCustom,
      })),
      STEPS.map((step) => ({
        step,
        ...getDefaultEmailTemplate(step),
        isCustom: false,
      })),
    );

    const saved = await saveEmailOnboardingTemplate(
      organizationAId,
      "welcome",
      makeTemplate("Org A subject"),
      0,
    );
    assert.equal(saved.isCustom, true);
    assert.equal(saved.subject, "Org A subject");

    const forA = await getEmailOnboardingTemplates(organizationAId);
    const forB = await getEmailOnboardingTemplates(organizationBId);
    assert.equal(
      forA.find((item) => item.step === "welcome")?.subject,
      "Org A subject",
    );
    assert.equal(
      forB.find((item) => item.step === "welcome")?.subject,
      "Welcome to OpsFix",
    );
    assert.equal(
      (
        await db
          .select()
          .from(emailOnboardingTemplatesTable)
          .where(
            eq(emailOnboardingTemplatesTable.organizationId, organizationBId),
          )
      ).length,
      0,
    );

    const reset = await resetEmailOnboardingTemplate(
      organizationAId,
      "welcome",
      1,
    );
    assert.equal(reset.isCustom, false);
    assert.deepEqual(reset, {
      step: "welcome",
      ...getDefaultEmailTemplate("welcome"),
      isCustom: false,
      revision: 2,
    });
    assert.equal(
      (await getEmailOnboardingTemplates(organizationAId)).find(
        (item) => item.step === "welcome",
      )?.isCustom,
      false,
    );

    const tiedCreatedAt = new Date("2025-01-02T03:04:05.678Z");
    await db
      .update(emailOnboardingTemplateRevisionsTable)
      .set({ createdAt: tiedCreatedAt })
      .where(
        eq(
          emailOnboardingTemplateRevisionsTable.organizationId,
          organizationAId,
        ),
      );
    const firstPage = await getEmailOnboardingTemplateRevisions(
      organizationAId,
      "welcome",
      { limit: 1 },
    );
    const { revisions } = await getEmailOnboardingTemplateRevisions(
      organizationAId,
      "welcome",
    );
    assert.equal(firstPage.revisions.length, 1);
    assert.ok(firstPage.nextCursor);
    assert.equal("body" in firstPage.revisions[0]!, false);
    assert.equal(firstPage.revisions[0]!.id, revisions[0]!.id);
    const secondPage = await getEmailOnboardingTemplateRevisions(
      organizationAId,
      "welcome",
      { limit: 1, cursor: firstPage.nextCursor },
    );
    assert.equal(secondPage.revisions[0]!.id, revisions[1]!.id);
    assert.equal(secondPage.nextCursor, null);
    await assert.rejects(
      getEmailOnboardingTemplateRevisions(organizationBId, "welcome", {
        cursor: firstPage.nextCursor,
      }),
      InvalidEmailOnboardingTemplateRevisionCursorError,
    );
    await assert.rejects(
      getEmailOnboardingTemplateRevisions(organizationAId, "day2", {
        cursor: firstPage.nextCursor,
      }),
      InvalidEmailOnboardingTemplateRevisionCursorError,
    );
    const fullRevision = await getEmailOnboardingTemplateRevision(
      organizationAId,
      "welcome",
      revisions[1]!.id,
    );
    assert.equal(fullRevision?.body, "Owner-authored {{email}}");
    assert.equal(
      await getEmailOnboardingTemplateRevision(
        organizationBId,
        "welcome",
        revisions[1]!.id,
      ),
      null,
    );
    assert.equal(
      await getEmailOnboardingTemplateRevision(
        organizationAId,
        "welcome",
        2_147_483_647,
      ),
      null,
    );
    assert.deepEqual(
      revisions.map(({ action, subject }) => ({ action, subject })),
      [
        { action: "reset", subject: "Welcome to OpsFix" },
        { action: "save", subject: "Org A subject" },
      ],
    );
    assert.deepEqual(
      await getEmailOnboardingTemplateRevisions(organizationBId, "welcome"),
      { revisions: [], nextCursor: null },
    );
    const restored = await restoreEmailOnboardingTemplateRevision(
      organizationAId,
      "welcome",
      revisions[1]!.id,
      2,
    );
    assert.equal(restored?.subject, "Org A subject");
    assert.equal(restored?.revision, 3);
    await assert.rejects(
      restoreEmailOnboardingTemplateRevision(
        organizationAId,
        "welcome",
        revisions[1]!.id,
        2,
      ),
      EmailOnboardingTemplateConflictError,
    );
    assert.equal(
      (await getEmailOnboardingTemplateRevisions(organizationAId, "welcome"))
        .revisions[0]?.action,
      "restore",
    );
    assert.equal(
      await restoreEmailOnboardingTemplateRevision(
        organizationBId,
        "welcome",
        revisions[1]!.id,
        0,
      ),
      null,
    );
  } finally {
    if (organizationAId !== null || organizationBId !== null) {
      const ids = [organizationAId, organizationBId].filter(
        (id): id is number => id !== null,
      );
      for (const organizationId of ids) {
        await db
          .delete(organizationsTable)
          .where(eq(organizationsTable.id, organizationId));
      }
    }
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousNodeEnv;
    if (previousIdentity === undefined) delete process.env.REPL_IDENTITY;
    else process.env.REPL_IDENTITY = previousIdentity;
  }
});

test("two owner sessions cannot overwrite concurrent template mutations", async (t) => {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl || /localhost\/opsfix_test/.test(databaseUrl)) {
    t.skip("DATABASE_URL for the development database is required");
    return;
  }

  const { db, organizationsTable, usersTable } = await import("@workspace/db");
  const { default: templateRouter } =
    await import("../src/routes/emailOnboardingTemplates.ts");
  const marker = `email-onboarding-snapshot-${Date.now()}-${Math.random()}`;
  const organizationIds: number[] = [];
  const userIds: number[] = [];
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    req.orgContext = {
      userId: userIds[Number(req.header("x-test-session") ?? 1) - 1]!,
      clerkUserId: `owner-${req.header("x-test-session") ?? "1"}`,
      email: "owner@example.com",
      name: "Synthetic owner",
      organizationId: Number(req.header("x-test-org")),
      role: "owner",
      groupKey: null,
      organization: {} as never,
    };
    next();
  });
  app.use(templateRouter);
  const { server, url } = await listen(app);

  try {
    for (const session of [1, 2]) {
      const [user] = await db
        .insert(usersTable)
        .values({
          clerkUserId: `${marker}-${session}`,
          email: `${marker}-${session}@example.com`,
          name: `Synthetic owner ${session}`,
        })
        .returning();
      userIds.push(user!.id);
    }
    for (const suffix of ["a", "b"]) {
      const [organization] = await db
        .insert(organizationsTable)
        .values({
          name: marker,
          domain: "obryanautorepair.com",
          accessStatus: "free_domain",
        })
        .returning();
      organizationIds.push(organization!.id);
    }
    const [organizationAId, organizationBId] = organizationIds;

    async function mutate(
      organizationId: number,
      session: number,
      step: string,
      kind: "save" | "reset",
      expectedRevision: number,
      subject = `${kind}-${session}-${step}`,
    ): Promise<{ status: number; body: any }> {
      const response = await fetch(
        `${url}/team/email-onboarding/templates/${step}`,
        {
          method: kind === "save" ? "PUT" : "DELETE",
          headers: {
            "content-type": "application/json",
            "x-test-org": String(organizationId),
            "x-test-session": String(session),
          },
          body: JSON.stringify(
            kind === "save"
              ? {
                  subject,
                  body: `Body from owner ${session}`,
                  expectedRevision,
                }
              : { expectedRevision },
          ),
        },
      );
      return { status: response.status, body: await response.json() };
    }

    const races: Array<{
      step: string;
      left: "save" | "reset";
      right: "save" | "reset";
    }> = [
      { step: "welcome", left: "save", right: "save" },
      { step: "day2", left: "save", right: "reset" },
      { step: "day7", left: "reset", right: "save" },
      { step: "day14", left: "reset", right: "reset" },
    ];
    for (const race of races) {
      const results = await Promise.all([
        mutate(organizationAId!, 1, race.step, race.left, 0),
        mutate(organizationAId!, 2, race.step, race.right, 0),
      ]);
      assert.deepEqual(
        results.map((result) => result.status).sort(),
        [200, 409],
        `${race.left}/${race.right}: ${JSON.stringify(results)}`,
      );
      const winner = results.find((result) => result.status === 200)!.body;
      const conflict = results.find((result) => result.status === 409)!.body;
      assert.equal(winner.revision, 1);
      assert.equal(conflict.current.revision, 1);
      assert.deepEqual(conflict.current, winner);
    }

    // The same missing revision belongs independently to each tenant.
    const tenantResults = await Promise.all([
      mutate(organizationAId!, 1, "day30", "save", 0, "Tenant A"),
      mutate(organizationBId!, 2, "day30", "save", 0, "Tenant B"),
    ]);
    assert.deepEqual(
      tenantResults.map(({ status }) => status),
      [200, 200],
    );
    assert.equal(tenantResults[0]!.body.subject, "Tenant A");
    assert.equal(tenantResults[1]!.body.subject, "Tenant B");

    // ABA protection: returning to defaults does not return to revision zero,
    // and an owner holding an earlier custom revision remains stale.
    const reset = await mutate(organizationAId!, 1, "day30", "reset", 1);
    assert.equal(reset.status, 200);
    assert.equal(reset.body.revision, 2);
    assert.equal(reset.body.isCustom, false);
    const savedAgain = await mutate(
      organizationAId!,
      1,
      "day30",
      "save",
      2,
      "Tenant A again",
    );
    assert.equal(savedAgain.status, 200);
    assert.equal(savedAgain.body.revision, 3);
    const stale = await mutate(
      organizationAId!,
      2,
      "day30",
      "save",
      1,
      "Stale ABA write",
    );
    assert.equal(stale.status, 409);
    assert.equal(stale.body.current.revision, 3);
    assert.equal(stale.body.current.subject, "Tenant A again");
  } finally {
    await close(server);
    for (const organizationId of organizationIds) {
      await db
        .delete(organizationsTable)
        .where(eq(organizationsTable.id, organizationId));
    }
    for (const userId of userIds) {
      await db.delete(usersTable).where(eq(usersTable.id, userId));
    }
  }
});

test("enrollment messages snapshot the effective template and remain unchanged on retry or re-enrollment", async (t) => {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl || /localhost\/opsfix_test/.test(databaseUrl)) {
    t.skip("DATABASE_URL for the development database is required");
    return;
  }

  const previousNodeEnv = process.env.NODE_ENV;
  const previousIdentity = process.env.REPL_IDENTITY;

  const {
    db,
    pool,
    emailOnboardingEnrollmentsTable,
    emailOnboardingMessagesTable,
    organizationsTable,
  } = await import("@workspace/db");
  databasePool = pool;
  process.env.NODE_ENV = "test";
  process.env.REPL_IDENTITY = "synthetic-email-onboarding-snapshot-test";

  const { createEmailOnboardingEnrollment, retryEmailOnboarding } =
    await import("../src/lib/emailOnboarding.ts");
  const { resetEmailOnboardingTemplate, saveEmailOnboardingTemplate } =
    await import("../src/lib/emailOnboardingTemplateStore.ts");
  const marker = `email-onboarding-snapshot-${Date.now()}-${Math.random()}`;
  let organizationId: number | null = null;

  try {
    const [organization] = await db
      .insert(organizationsTable)
      .values({
        name: marker,
        domain: "obryanautorepair.com",
        accessStatus: "free_domain",
      })
      .returning();
    organizationId = organization!.id;

    const firstTemplate = makeTemplate("First saved copy", "First {{email}}");
    await saveEmailOnboardingTemplate(
      organizationId,
      "welcome",
      firstTemplate,
      0,
    );
    const startedAt = new Date("2026-02-01T00:00:00.000Z");
    const first = await createEmailOnboardingEnrollment({
      organization: organization!,
      email: "first@obryanautorepair.com",
      source: "invite",
      sourceEventKey: `${marker}:invite:first`,
      startedAt,
    });
    assert.equal(first.created, true);
    assert.ok(first.enrollment);

    const firstMessages = await db
      .select()
      .from(emailOnboardingMessagesTable)
      .where(
        eq(emailOnboardingMessagesTable.enrollmentId, first.enrollment.id),
      );
    const firstWelcome = firstMessages.find(
      (message) => message.step === "welcome",
    );
    assert.ok(firstWelcome);
    const immutableWelcomePayload = {
      subject: firstWelcome.subject,
      html: firstWelcome.html,
      text: firstWelcome.text,
      idempotencyKey: firstWelcome.idempotencyKey,
    };
    assert.equal(firstWelcome.subject, firstTemplate.subject);

    const editedTemplate = makeTemplate(
      "Second saved copy",
      "Second {{email}}",
    );
    await saveEmailOnboardingTemplate(
      organizationId,
      "welcome",
      editedTemplate,
      1,
    );
    const duplicate = await createEmailOnboardingEnrollment({
      organization: organization!,
      email: "first@obryanautorepair.com",
      source: "invite",
      sourceEventKey: `${marker}:invite:first`,
      startedAt: new Date("2026-03-01T00:00:00.000Z"),
    });
    assert.equal(duplicate.created, false);
    assert.equal(duplicate.enrollment?.id, first.enrollment.id);

    await db
      .update(emailOnboardingMessagesTable)
      .set({ status: "failed", error: "synthetic retry" })
      .where(
        and(
          eq(emailOnboardingMessagesTable.enrollmentId, first.enrollment.id),
          eq(emailOnboardingMessagesTable.step, "welcome"),
        ),
      );
    assert.equal(
      await retryEmailOnboarding(organizationId, first.enrollment.id),
      true,
    );

    const firstMessagesAfterRetry = await db
      .select()
      .from(emailOnboardingMessagesTable)
      .where(
        eq(emailOnboardingMessagesTable.enrollmentId, first.enrollment.id),
      );
    const firstWelcomeAfterRetry = firstMessagesAfterRetry.find(
      (message) => message.step === "welcome",
    )!;
    assert.deepEqual(
      {
        subject: firstWelcomeAfterRetry.subject,
        html: firstWelcomeAfterRetry.html,
        text: firstWelcomeAfterRetry.text,
        idempotencyKey: firstWelcomeAfterRetry.idempotencyKey,
      },
      immutableWelcomePayload,
    );

    const second = await createEmailOnboardingEnrollment({
      organization: organization!,
      email: "second@obryanautorepair.com",
      source: "invite",
      sourceEventKey: `${marker}:invite:second`,
      startedAt,
    });
    assert.equal(second.created, true);
    assert.ok(second.enrollment);
    const secondMessages = await db
      .select()
      .from(emailOnboardingMessagesTable)
      .where(
        eq(emailOnboardingMessagesTable.enrollmentId, second.enrollment.id),
      );
    assert.equal(
      secondMessages.find((message) => message.step === "welcome")?.subject,
      editedTemplate.subject,
    );

    await resetEmailOnboardingTemplate(organizationId, "welcome", 2);
    const third = await createEmailOnboardingEnrollment({
      organization: organization!,
      email: "third@obryanautorepair.com",
      source: "invite",
      sourceEventKey: `${marker}:invite:third`,
      startedAt,
    });
    assert.equal(third.created, true);
    assert.ok(third.enrollment);
    const thirdMessages = await db
      .select()
      .from(emailOnboardingMessagesTable)
      .where(
        eq(emailOnboardingMessagesTable.enrollmentId, third.enrollment.id),
      );
    assert.equal(
      thirdMessages.find((message) => message.step === "welcome")?.subject,
      "Welcome to OpsFix",
    );

    const enrollments = await db
      .select()
      .from(emailOnboardingEnrollmentsTable)
      .where(
        eq(emailOnboardingEnrollmentsTable.organizationId, organizationId),
      );
    assert.equal(enrollments.length, 3);
  } finally {
    if (organizationId !== null) {
      await db
        .delete(organizationsTable)
        .where(eq(organizationsTable.id, organizationId));
    }
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousNodeEnv;
    if (previousIdentity === undefined) delete process.env.REPL_IDENTITY;
    else process.env.REPL_IDENTITY = previousIdentity;
  }
});

/*
 * Discarded rebase fragment; equivalent revision coverage is integrated above.
  const { getDefaultEmailTemplate, STEPS } =
    await import("../src/lib/emailOnboardingTemplates.ts");

    let revisions = await getEmailOnboardingTemplateRevisions(
      organizationAId,
      "welcome",
    );

    const [organizationA, organizationB] = await db
      .insert(organizationsTable)
      .values([
        {
          name: `${marker}-a`,
          domain: "obryanautorepair.com",
          accessStatus: "free_domain",
        },
        {
          name: `${marker}-b`,
          domain: "obryanautorepair.com",
          accessStatus: "free_domain",
        },
      ])
      .returning();

    const restored = await restoreEmailOnboardingTemplateRevision(
      organizationAId,
      "welcome",
      preexistingRevision.id,
      actor,
    );

  const { createEmailOnboardingEnrollment } =
    await import("../src/lib/emailOnboarding.ts");

    const [actorUser] = await db
      .insert(usersTable)
      .values({
        clerkUserId: marker,
        email: `${marker}@example.com`,
        name: "Revision Owner",
      })
      .returning();

    const afterRestore = await createEmailOnboardingEnrollment({
      organization: organizationA!,
      email: "after-restore@obryanautorepair.com",
      source: "invite",
      sourceEventKey: `${marker}:after`,
    });

    const beforeMessage = (
      await db
        .select()
        .from(emailOnboardingMessagesTable)
        .where(
          and(
            eq(
              emailOnboardingMessagesTable.enrollmentId,
              beforeRestore.enrollment.id,
            ),
            eq(emailOnboardingMessagesTable.step, "welcome"),
          ),
        )
    )[0]!;

    const preexistingRevision = revisions.find(
      (revision) => revision.action === "baseline",
    )!;

  const { resetEmailOnboardingTemplate, saveEmailOnboardingTemplate } =
    await import("../src/lib/emailOnboardingTemplateStore.ts");

    const [afterMessage] = await db
      .select()
      .from(emailOnboardingMessagesTable)
      .where(
        and(
          eq(
            emailOnboardingMessagesTable.enrollmentId,
            afterRestore.enrollment.id,
          ),
          eq(emailOnboardingMessagesTable.step, "welcome"),
        ),
      );

    const immutableBeforeMessage = (
      await db
        .select()
        .from(emailOnboardingMessagesTable)
        .where(eq(emailOnboardingMessagesTable.id, beforeMessage.id))
    )[0]!;

    const actor = { userId: actorUserId, name: actorUser!.name };

  const {
    getEmailOnboardingTemplateRevisions,
    resetEmailOnboardingTemplate,
    restoreEmailOnboardingTemplateRevision,
    saveEmailOnboardingTemplate,
  } = await import("../src/lib/emailOnboardingTemplateStore.ts");

    const beforeRestore = await createEmailOnboardingEnrollment({
      organization: organizationA!,
      email: "before-restore@obryanautorepair.com",
      source: "invite",
      sourceEventKey: `${marker}:before`,
    });
*/
