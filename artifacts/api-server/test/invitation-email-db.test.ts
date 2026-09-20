import assert from "node:assert/strict";
import test from "node:test";
import { eq } from "drizzle-orm";

test("team invitation email sends a signup link and supports resend", async (t) => {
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
  const { sendInvitationEmail } = await import(
    "../src/lib/invitationEmail.ts"
  );
  const { setResendProviderForTests } = await import(
    "../src/lib/resendProvider.ts"
  );

  const sends: Array<{
    to: string;
    subject: string;
    text: string;
    idempotencyKey: string;
  }> = [];
  setResendProviderForTests({
    async send(input) {
      sends.push(input);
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
    await sendInvitationEmail(organizationId, invitation!.id);

    assert.equal(sends.length, 2);
    assert.equal(sends[0]!.to, "new.teammate@example.com");
    assert.match(sends[0]!.subject, /Acme & Sons/);
    assert.match(
      sends[0]!.text,
      /https:\/\/opsfix\.solutions\/sign-up\?email=new\.teammate%40example\.com/,
    );
    assert.notEqual(sends[0]!.idempotencyKey, sends[1]!.idempotencyKey);

    const [updated] = await db
      .select()
      .from(invitationsTable)
      .where(eq(invitationsTable.id, invitation!.id));
    assert.equal(updated!.emailStatus, "sent");
    assert.equal(updated!.emailAttempts, 2);
    assert.equal(updated!.emailProviderMessageId, "provider-2");
    assert.ok(updated!.emailSentAt);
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