import assert from "node:assert/strict";
import test from "node:test";
import { eq } from "drizzle-orm";

test("team invitation email keeps automatic retry idempotent and supports manual resend", async (t) => {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl || /localhost\/opsfix_test/.test(databaseUrl)) {
    t.skip("DATABASE_URL for the development database is required");
    return;
  }

  const previousNodeEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = "production";
  const {
    db,
    pool,
    invitationsTable,
    organizationsTable,
    usersTable,
  } = await import("@workspace/db");
  const { maintainInvitationEmails, sendInvitationEmail } = await import(
    "../src/lib/invitationEmail.ts"
  );
  const { ResendHttpError, setResendProviderForTests } = await import(
    "../src/lib/resendProvider.ts"
  );

  const sends: Array<{
    to: string;
    subject: string;
    text: string;
    idempotencyKey: string;
  }> = [];
  let failure: Error | null = new Error("temporary network failure");
  setResendProviderForTests({
    async send(input) {
      sends.push(input);
      if (failure) {
        const error = failure;
        failure = null;
        throw error;
      }
      return { id: `provider-${sends.length}` };
    },
    async get() {
      return {};
    },
    async cancel() {},
  });

  const marker = `invitation-email-${Date.now()}-${Math.random()}`;
  let organizationId: number | null = null;
  let userId: number | null = null;

  try {
    const [owner] = await db
      .insert(usersTable)
      .values({
        clerkUserId: `${marker}-owner`,
        email: `${marker}@example.com`,
        name: "Invitation Test Owner",
      })
      .returning();
    userId = owner!.id;
    const [organization] = await db
      .insert(organizationsTable)
      .values({ name: "Acme & Sons" })
      .returning();
    organizationId = organization!.id;
    const [invitation] = await db
      .insert(invitationsTable)
      .values({
        organizationId,
        email: "new.teammate@example.com",
        invitedByUserId: userId,
      })
      .returning();

    await sendInvitationEmail(organizationId, invitation!.id);
    await db
      .update(invitationsTable)
      .set({ emailNextAttemptAt: new Date(0) })
      .where(eq(invitationsTable.id, invitation!.id));
    await maintainInvitationEmails();

    assert.equal(sends.length, 2);
    assert.equal(sends[0]!.to, "new.teammate@example.com");
    assert.match(sends[0]!.subject, /Acme & Sons/);
    assert.match(
      sends[0]!.text,
      /https:\/\/opsfix\.solutions\/sign-up\?email=new\.teammate%40example\.com/,
    );
    assert.equal(sends[0]!.idempotencyKey, sends[1]!.idempotencyKey);

    await sendInvitationEmail(organizationId, invitation!.id, {
      newDelivery: true,
    });
    assert.notEqual(sends[1]!.idempotencyKey, sends[2]!.idempotencyKey);

    const [updated] = await db
      .select()
      .from(invitationsTable)
      .where(eq(invitationsTable.id, invitation!.id));
    assert.equal(updated!.emailStatus, "sent");
    assert.equal(updated!.emailAttempts, 3);
    assert.equal(updated!.emailDeliveryAttempts, 1);
    assert.equal(updated!.emailProviderMessageId, "provider-3");
    assert.ok(updated!.emailSentAt);

    failure = new ResendHttpError(400, "invalid recipient");
    await sendInvitationEmail(organizationId, invitation!.id, {
      newDelivery: true,
    });
    const [permanent] = await db
      .select()
      .from(invitationsTable)
      .where(eq(invitationsTable.id, invitation!.id));
    assert.equal(permanent!.emailStatus, "failed");
    assert.equal(permanent!.emailNextAttemptAt, null);

    await db
      .update(invitationsTable)
      .set({ status: "accepted" })
      .where(eq(invitationsTable.id, invitation!.id));
    await sendInvitationEmail(organizationId, invitation!.id, {
      newDelivery: true,
    });
    assert.equal(sends.length, 4);
  } finally {
    setResendProviderForTests(null);
    if (organizationId !== null) {
      await db
        .delete(organizationsTable)
        .where(eq(organizationsTable.id, organizationId));
    }
    if (userId !== null) {
      await db.delete(usersTable).where(eq(usersTable.id, userId));
    }
    process.env.NODE_ENV = previousNodeEnv;
    await pool.end();
  }
});