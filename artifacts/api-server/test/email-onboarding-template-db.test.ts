import assert from "node:assert/strict";
import test from "node:test";
import { eq } from "drizzle-orm";

test("organization template overrides are snapshotted for future enrollments and reset", async (t) => {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl || /localhost\/opsfix_test/.test(databaseUrl)) {
    t.skip("DATABASE_URL for the development database is required");
    return;
  }

  const { db, emailOnboardingMessagesTable, organizationsTable } =
    await import("@workspace/db");
  const { createEmailOnboardingEnrollment } =
    await import("../src/lib/emailOnboarding.ts");
  const { defaultEmailTemplate } =
    await import("../src/lib/emailOnboardingTemplates.ts");
  const { resetEmailTemplate, upsertEmailTemplate } =
    await import("../src/lib/emailOnboardingTemplateStore.ts");

  const marker = `email-template-test-${Date.now()}-${Math.random()}`;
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

    await upsertEmailTemplate(organizationId, "day7", {
      subject: "First subject",
      body: "First body",
    }, 0);
    const first = await createEmailOnboardingEnrollment({
      organization: organization!,
      email: `${marker}@obryanautorepair.com`,
      source: "invite",
      sourceEventKey: `${marker}:one`,
    });
    const firstDay7 = (
      await db
        .select()
        .from(emailOnboardingMessagesTable)
        .where(
          eq(emailOnboardingMessagesTable.enrollmentId, first.enrollment!.id),
        )
    ).find((message) => message.step === "day7");
    assert.equal(firstDay7?.subject, "First subject");
    assert.match(firstDay7?.text ?? "", /First body/);

    await upsertEmailTemplate(organizationId, "day7", {
      subject: "Second subject",
      body: "Second body",
    }, 1);
    const second = await createEmailOnboardingEnrollment({
      organization: organization!,
      email: `${marker}-two@obryanautorepair.com`,
      source: "invite",
      sourceEventKey: `${marker}:two`,
    });
    const secondDay7 = (
      await db
        .select()
        .from(emailOnboardingMessagesTable)
        .where(
          eq(emailOnboardingMessagesTable.enrollmentId, second.enrollment!.id),
        )
    ).find((message) => message.step === "day7");
    assert.equal(firstDay7?.subject, "First subject");
    assert.match(firstDay7?.text ?? "", /First body/);
    assert.equal(secondDay7?.subject, "Second subject");
    assert.match(secondDay7?.text ?? "", /Second body/);

    const reset = await resetEmailTemplate(organizationId, "day7", 2);
    assert.equal(reset.isCustomized, false);
    assert.deepEqual(
      { subject: reset.subject, body: reset.body },
      defaultEmailTemplate("day7"),
    );
  } finally {
    if (organizationId !== null) {
      await db
        .delete(organizationsTable)
        .where(eq(organizationsTable.id, organizationId));
    }
  }
});
