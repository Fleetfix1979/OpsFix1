import assert from "node:assert/strict";
import test from "node:test";
import { eq } from "drizzle-orm";

/**
 * This test deliberately uses the development database only. It skips when the
 * test runner has no DATABASE_URL (or the policy test's localhost placeholder)
 * and always removes the synthetic organization and user in finally.
 */
test("email onboarding persists an idempotent schedule and cancels through a mocked provider", async (t) => {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl || /localhost\/opsfix_test/.test(databaseUrl)) {
    t.skip("DATABASE_URL for the development database is required");
    return;
  }

  const previousNodeEnv = process.env.NODE_ENV;
  const previousIdentity = process.env.REPL_IDENTITY;
  const previousFetch = globalThis.fetch;
  process.env.REPL_IDENTITY = "synthetic-email-onboarding-test";

  const providerRequests: Array<{
    url: string;
    method: string;
    body: Record<string, unknown> | null;
  }> = [];
  globalThis.fetch = async (input, init) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    const body =
      typeof init?.body === "string"
        ? (JSON.parse(init.body) as Record<string, unknown>)
        : null;
    providerRequests.push({ url, method, body });

    if (url.endsWith("/cancel")) {
      return new Response(
        JSON.stringify({ id: url.split("/").at(-2), status: "cancelled" }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      );
    }
    if (url.endsWith("/emails")) {
      const id = `synthetic-provider-${providerRequests.length}`;
      return new Response(JSON.stringify({ id }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    return new Response(JSON.stringify({}), {
      status: 404,
      headers: { "Content-Type": "application/json" },
    });
  };

  const {
    db,
    pool,
    emailOnboardingEnrollmentsTable,
    emailOnboardingMessagesTable,
    organizationsTable,
    usersTable,
  } = await import("@workspace/db");
  const {
    createEmailOnboardingEnrollment,
    listEmailOnboarding,
    maintainEmailOnboarding,
    markFirstSignIn,
    stopEmailOnboarding,
    unsubscribeEmailOnboarding,
  } = await import("../src/lib/emailOnboarding.ts");

  const marker = `email-onboarding-test-${Date.now()}-${Math.random()}`;
  let organizationId: number | null = null;
  let userId: number | null = null;

  try {
    process.env.NODE_ENV = "production";
    const [organization] = await db
      .insert(organizationsTable)
      .values({
        name: marker,
        domain: "obryanautorepair.com",
        accessStatus: "free_domain",
      })
      .returning();
    organizationId = organization!.id;

    const [user] = await db
      .insert(usersTable)
      .values({
        clerkUserId: `${marker}-clerk`,
        email: "synthetic.email@obryanautorepair.com",
        name: "Synthetic Email Onboarding Test",
      })
      .returning();
    userId = user!.id;

    // Keep welcome just in the past (so it sends immediately), while Day2+
    // remain future provider schedules and the event is not stale catch-up.
    const startedAt = new Date(Date.now() - 1_000);
    const first = await createEmailOnboardingEnrollment({
      organization: organization!,
      email: user!.email,
      userId: user!.id,
      source: "invite",
      sourceEventKey: `${marker}:invite`,
      startedAt,
    });
    assert.equal(first.created, true);
    assert.ok(first.enrollment);

    const duplicate = await createEmailOnboardingEnrollment({
      organization: organization!,
      email: user!.email,
      userId: user!.id,
      source: "invite",
      sourceEventKey: `${marker}:invite`,
      startedAt: new Date("2030-01-01T00:00:00.000Z"),
    });
    assert.equal(duplicate.created, false);
    assert.equal(duplicate.enrollment?.id, first.enrollment.id);

    const initialMessages = await db
      .select()
      .from(emailOnboardingMessagesTable)
      .where(
        eq(emailOnboardingMessagesTable.enrollmentId, first.enrollment.id),
      );
    assert.deepEqual(initialMessages.map((message) => message.step).sort(), [
      "day14",
      "day2",
      "day30",
      "day7",
      "welcome",
    ]);
    assert.equal(
      new Set(initialMessages.map((message) => message.idempotencyKey)).size,
      5,
    );

    await maintainEmailOnboarding();
    let scheduledMessages = await db
      .select()
      .from(emailOnboardingMessagesTable)
      .where(
        eq(emailOnboardingMessagesTable.enrollmentId, first.enrollment.id),
      );
    // createEmailOnboardingEnrollment also kicks off maintenance in
    // production; wait for that concurrent pass to release its final lease.
    for (
      let attempt = 0;
      attempt < 40 &&
      scheduledMessages.some((message) => message.status === "sending");
      attempt++
    ) {
      await new Promise((resolve) => setTimeout(resolve, 25));
      scheduledMessages = await db
        .select()
        .from(emailOnboardingMessagesTable)
        .where(
          eq(emailOnboardingMessagesTable.enrollmentId, first.enrollment.id),
        );
    }
    // Resend's POST only means accepted; delivery status must come from a
    // later GET and must never be fabricated as delivered.
    assert.ok(
      scheduledMessages.every((message) => message.status === "accepted"),
    );
    assert.ok(scheduledMessages.every((message) => message.providerMessageId));

    const emailPosts = providerRequests.filter(
      (request) => request.method === "POST" && request.url.endsWith("/emails"),
    );
    assert.equal(emailPosts.length, 5);
    const welcome = emailPosts.find(
      (request) => request.body?.subject === "Welcome to OpsFix",
    );
    assert.ok(welcome);
    assert.deepEqual(welcome.body?.to, [
      "synthetic.email@obryanautorepair.com",
    ]);
    assert.equal(welcome.body?.from, "OpsFix <noreply@obryanautorepair.com>");
    assert.equal("scheduled_at" in (welcome.body ?? {}), false);
    assert.match(
      String(welcome.body?.text),
      /https:\/\/opsfix\.solutions\/sign-up\?/,
    );
    assert.doesNotMatch(String(welcome.body?.text), /localhost|127\.0\.0\.1/);
    const day2Post = emailPosts.find(
      (request) => request.body?.subject === "A quick OpsFix check-in",
    );
    assert.equal(
      day2Post?.body?.scheduled_at,
      new Date(startedAt.getTime() + 2 * 24 * 60 * 60 * 1000).toISOString(),
    );

    // The first authenticated session cancels only Day 2, and the provider's
    // JSON response is parsed into the durable cancelled state.
    await markFirstSignIn(organization!.id, user!.id, user!.email);
    const day2 = scheduledMessages.find((message) => message.step === "day2")!;
    const [day2AfterSignIn] = await db
      .select()
      .from(emailOnboardingMessagesTable)
      .where(eq(emailOnboardingMessagesTable.id, day2.id));
    assert.equal(day2AfterSignIn?.status, "cancelled");
    assert.ok(
      providerRequests.some(
        (request) =>
          request.method === "POST" &&
          request.url.endsWith(`/${day2AfterSignIn?.providerMessageId}/cancel`),
      ),
    );

    // A domain signup is already authenticated: it must not queue/send Day 2.
    const signup = await createEmailOnboardingEnrollment({
      organization: organization!,
      email: user!.email,
      userId: user!.id,
      source: "signup",
      sourceEventKey: `${marker}:signup`,
      startedAt,
    });
    assert.equal(signup.created, true);
    assert.ok(signup.enrollment);
    await maintainEmailOnboarding();
    let signupMessages = await db
      .select()
      .from(emailOnboardingMessagesTable)
      .where(
        eq(emailOnboardingMessagesTable.enrollmentId, signup.enrollment.id),
      );
    for (
      let attempt = 0;
      attempt < 40 &&
      signupMessages.some((message) => message.status === "sending");
      attempt++
    ) {
      await new Promise((resolve) => setTimeout(resolve, 25));
      signupMessages = await db
        .select()
        .from(emailOnboardingMessagesTable)
        .where(
          eq(emailOnboardingMessagesTable.enrollmentId, signup.enrollment.id),
        );
    }
    const [signupDay2] = signupMessages.filter(
      (message) => message.step === "day2",
    );
    assert.equal(signupDay2?.status, "skipped");
    assert.equal(
      signupMessages.filter((message) => message.status === "accepted").length,
      4,
    );

    const signupWelcome = signupMessages.find(
      (message) => message.step === "welcome",
    )!;
    const signupToken = /email-preferences\?token=([^\s]+)/.exec(
      signupWelcome.text,
    )?.[1];
    assert.ok(signupToken);
    const beforeInvalidOptOut = await db
      .select()
      .from(emailOnboardingEnrollmentsTable)
      .where(eq(emailOnboardingEnrollmentsTable.id, signup.enrollment.id));
    await unsubscribeEmailOnboarding(`${signupToken}invalid`);
    const afterInvalidOptOut = await db
      .select()
      .from(emailOnboardingEnrollmentsTable)
      .where(eq(emailOnboardingEnrollmentsTable.id, signup.enrollment.id));
    assert.equal(afterInvalidOptOut[0]?.status, beforeInvalidOptOut[0]?.status);
    await unsubscribeEmailOnboarding(decodeURIComponent(signupToken));
    const [optedOut] = await db
      .select()
      .from(emailOnboardingEnrollmentsTable)
      .where(eq(emailOnboardingEnrollmentsTable.id, signup.enrollment.id));
    assert.equal(optedOut?.status, "opted_out");
    const optedOutMessages = await db
      .select()
      .from(emailOnboardingMessagesTable)
      .where(
        eq(emailOnboardingMessagesTable.enrollmentId, signup.enrollment.id),
      );
    assert.ok(
      optedOutMessages.every((message) => message.status !== "delivered"),
    );
    assert.ok(
      optedOutMessages.every(
        (message) => message.step === "day2" || message.status === "cancelled",
      ),
    );

    // A different organization cannot stop this enrollment.
    const wrongOrg = await db
      .insert(organizationsTable)
      .values({
        name: `${marker}-other`,
        domain: "obryanautorepair.com",
        accessStatus: "free_domain",
      })
      .returning();
    const wrongStop = await stopEmailOnboarding(
      wrongOrg[0]!.id,
      first.enrollment.id,
    );
    assert.equal(wrongStop, false);
    const visibleToWrongOrg = await listEmailOnboarding(wrongOrg[0]!.id);
    assert.deepEqual(visibleToWrongOrg, []);
    await db
      .delete(organizationsTable)
      .where(eq(organizationsTable.id, wrongOrg[0]!.id));

    // Stopping the enrollment is idempotent and never invents a delivered
    // state. Remaining provider-scheduled messages are cancelled immediately.
    await stopEmailOnboarding(organization!.id, first.enrollment.id);
    await stopEmailOnboarding(organization!.id, first.enrollment.id);
    const [stopped] = await db
      .select()
      .from(emailOnboardingEnrollmentsTable)
      .where(eq(emailOnboardingEnrollmentsTable.id, first.enrollment.id));
    assert.equal(stopped?.status, "stopped");
    const finalMessages = await db
      .select()
      .from(emailOnboardingMessagesTable)
      .where(
        eq(emailOnboardingMessagesTable.enrollmentId, first.enrollment.id),
      );
    assert.ok(finalMessages.every((message) => message.status === "cancelled"));
    assert.ok(finalMessages.every((message) => message.status !== "delivered"));
  } finally {
    await db
      .delete(organizationsTable)
      .where(eq(organizationsTable.name, marker));
    if (userId !== null) {
      await db.delete(usersTable).where(eq(usersTable.id, userId));
    }
    await pool.end();
    globalThis.fetch = previousFetch;
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousNodeEnv;
    if (previousIdentity === undefined) delete process.env.REPL_IDENTITY;
    else process.env.REPL_IDENTITY = previousIdentity;
  }
});
