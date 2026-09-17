import crypto from "node:crypto";
import { and, eq, inArray, isNull } from "drizzle-orm";
import {
  db,
  emailOnboardingEnrollmentsTable,
  emailOnboardingMessagesTable,
  type EmailOnboardingEnrollment,
  type EmailOnboardingMessage,
  type Organization,
} from "@workspace/db";
import { logger } from "./logger";
import { OPSFIX_FROM, simulated } from "./emailOnboardingRuntime";
import {
  isEligibleEmailOnboarding,
  OPSFIX_DOMAIN,
} from "./emailOnboardingPolicy";
import {
  renderEmailContent,
  renderTemplateContent,
  scheduledAtForStep,
  STEPS,
} from "./emailOnboardingTemplates";
import { getEmailTemplateOverridesInTransaction } from "./emailOnboardingTemplateStore";
import {
  cancelProviderMessage,
  listEmailOnboarding as deliverListEmailOnboarding,
  maintainEmailOnboarding as deliverMaintainEmailOnboarding,
  startEmailOnboardingMaintenance as deliverStartEmailOnboardingMaintenance,
} from "./emailOnboardingDelivery";

export { OPSFIX_FROM, simulated };
export { isEligibleEmailOnboarding, OPSFIX_DOMAIN };
export { scheduledAtForStep };

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

type EmailOnboardingTransaction = any;

async function stopEnrollmentLocally(
  tx: EmailOnboardingTransaction,
  enrollmentId: number,
): Promise<void> {
  await tx
    .update(emailOnboardingEnrollmentsTable)
    .set({ status: "stopped", stoppedAt: new Date() })
    .where(eq(emailOnboardingEnrollmentsTable.id, enrollmentId));
  const messages = await tx
    .select()
    .from(emailOnboardingMessagesTable)
    .where(
      and(
        eq(emailOnboardingMessagesTable.enrollmentId, enrollmentId),
        inArray(emailOnboardingMessagesTable.status, [
          "queued",
          "accepted",
          "scheduled",
          "sending",
        ]),
      ),
    );
  for (const message of messages) {
    await tx
      .update(emailOnboardingMessagesTable)
      .set(
        message.providerMessageId && !simulated()
          ? {
              status: "cancel_requested",
              cancellationRequestedAt: new Date(),
            }
          : {
              status: simulated() ? "simulated" : "cancelled",
              cancelledAt: new Date(),
            },
      )
      .where(eq(emailOnboardingMessagesTable.id, message.id));
  }
}

export async function stopEmailOnboardingForSourceInTransaction(
  tx: EmailOnboardingTransaction,
  organizationId: number,
  sourceEventKey: string,
): Promise<void> {
  const enrollments = await tx
    .select({ id: emailOnboardingEnrollmentsTable.id })
    .from(emailOnboardingEnrollmentsTable)
    .where(
      and(
        eq(emailOnboardingEnrollmentsTable.organizationId, organizationId),
        eq(emailOnboardingEnrollmentsTable.sourceEventKey, sourceEventKey),
        eq(emailOnboardingEnrollmentsTable.status, "active"),
      ),
    );
  for (const enrollment of enrollments) {
    await stopEnrollmentLocally(tx, enrollment.id);
  }
}

export async function stopEmailOnboardingForRecipientInTransaction(
  tx: EmailOnboardingTransaction,
  organizationId: number,
  email: string,
): Promise<void> {
  const enrollments = await tx
    .select({ id: emailOnboardingEnrollmentsTable.id })
    .from(emailOnboardingEnrollmentsTable)
    .where(
      and(
        eq(emailOnboardingEnrollmentsTable.organizationId, organizationId),
        eq(emailOnboardingEnrollmentsTable.email, normalizeEmail(email)),
        eq(emailOnboardingEnrollmentsTable.status, "active"),
      ),
    );
  for (const enrollment of enrollments) {
    await stopEnrollmentLocally(tx, enrollment.id);
  }
}

function tokenHash(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function makeToken(): string {
  return crypto.randomBytes(32).toString("base64url");
}

export async function createEmailOnboardingEnrollmentInTransaction(
  tx: EmailOnboardingTransaction,
  input: {
    organization: Organization;
    email: string;
    source: "invite" | "signup";
    sourceEventKey: string;
    userId?: number | null;
    startedAt?: Date;
  },
): Promise<{ created: boolean; enrollment: EmailOnboardingEnrollment | null }> {
  if (!isEligibleEmailOnboarding(input.organization, input.email)) {
    return { created: false, enrollment: null };
  }
  const email = normalizeEmail(input.email);
  const startedAt = input.startedAt ?? new Date();
  const token = makeToken();
  // A domain signup is already the first authenticated session. Mark this
  // before inserting messages so maintenance can never schedule Day2 first.
  const firstSignedInAt = input.source === "signup" ? startedAt : null;
  const [existing] = await tx
    .select()
    .from(emailOnboardingEnrollmentsTable)
    .where(
      and(
        eq(
          emailOnboardingEnrollmentsTable.organizationId,
          input.organization.id,
        ),
        eq(
          emailOnboardingEnrollmentsTable.sourceEventKey,
          input.sourceEventKey,
        ),
      ),
    )
    .for("update");
  if (existing) return { created: false, enrollment: existing };

  // Read overrides in this same transaction as enrollment creation. The
  // rendered values are then copied into the immutable message rows below;
  // editing a template later never changes queued/provider messages.
  const overrides = await getEmailTemplateOverridesInTransaction(
    tx,
    input.organization.id,
  );
  const content = STEPS.map((step) => {
    const template = overrides.get(step);
    const rendered = template
      ? renderTemplateContent(
          step,
          template.subject,
          template.body,
          email,
          token,
        )
      : renderEmailContent(step, email, token);
    return {
      step,
      content: rendered,
      scheduledAt: scheduledAtForStep(startedAt, step),
    };
  });

  const [insertedEnrollment] = await tx
    .insert(emailOnboardingEnrollmentsTable)
    .values({
      organizationId: input.organization.id,
      userId: input.userId ?? null,
      email,
      source: input.source,
      sourceEventKey: input.sourceEventKey,
      unsubscribeTokenHash: tokenHash(token),
      startedAt,
    })
    .onConflictDoNothing({
      target: [
        emailOnboardingEnrollmentsTable.organizationId,
        emailOnboardingEnrollmentsTable.sourceEventKey,
      ],
    })
    .returning();
  if (!insertedEnrollment) {
    const [concurrent] = await tx
      .select()
      .from(emailOnboardingEnrollmentsTable)
      .where(
        and(
          eq(
            emailOnboardingEnrollmentsTable.organizationId,
            input.organization.id,
          ),
          eq(
            emailOnboardingEnrollmentsTable.sourceEventKey,
            input.sourceEventKey,
          ),
        ),
      );
    return { created: false, enrollment: concurrent ?? null };
  }
  const enrollment = insertedEnrollment;
  await tx.insert(emailOnboardingMessagesTable).values(
    content.map(({ step, content: messageContent, scheduledAt }) => ({
      enrollmentId: enrollment.id,
      step,
      status:
        step === "day2" && firstSignedInAt
          ? simulated()
            ? "simulated"
            : "skipped"
          : simulated()
            ? "simulated"
            : "queued",
      scheduledAt,
      subject: messageContent.subject,
      html: messageContent.html,
      text: messageContent.text,
      idempotencyKey: `opsfix-onboarding:${enrollment.id}:${step}`,
    })),
  );
  if (firstSignedInAt) {
    await tx
      .update(emailOnboardingEnrollmentsTable)
      .set({ firstSignedInAt })
      .where(eq(emailOnboardingEnrollmentsTable.id, enrollment.id));
  }
  return { created: true, enrollment };
}

export async function createEmailOnboardingEnrollment(input: {
  organization: Organization;
  email: string;
  source: "invite" | "signup";
  sourceEventKey: string;
  userId?: number | null;
  startedAt?: Date;
}): Promise<{
  created: boolean;
  enrollment: EmailOnboardingEnrollment | null;
}> {
  const result = await db.transaction((tx) =>
    createEmailOnboardingEnrollmentInTransaction(tx, input),
  );
  if (result.created && result.enrollment && !simulated()) {
    void maintainEmailOnboarding().catch((error) =>
      logger.warn({ err: error }, "Initial OpsFix email scheduling failed"),
    );
  }
  return result;
}

export async function markFirstSignIn(
  organizationId: number,
  userId: number,
  email: string,
): Promise<void> {
  if (!isEligibleEmailOnboarding({ domain: OPSFIX_DOMAIN }, email)) return;
  const toCancel: EmailOnboardingMessage[] = [];
  await db.transaction(async (tx) => {
    const enrollments = await tx
      .select()
      .from(emailOnboardingEnrollmentsTable)
      .where(
        and(
          eq(emailOnboardingEnrollmentsTable.organizationId, organizationId),
          eq(emailOnboardingEnrollmentsTable.userId, userId),
          eq(emailOnboardingEnrollmentsTable.status, "active"),
          isNull(emailOnboardingEnrollmentsTable.firstSignedInAt),
        ),
      )
      .for("update");
    for (const enrollment of enrollments) {
      await tx
        .update(emailOnboardingEnrollmentsTable)
        .set({ firstSignedInAt: new Date() })
        .where(eq(emailOnboardingEnrollmentsTable.id, enrollment.id));
      const [day2] = await tx
        .select()
        .from(emailOnboardingMessagesTable)
        .where(
          and(
            eq(emailOnboardingMessagesTable.enrollmentId, enrollment.id),
            eq(emailOnboardingMessagesTable.step, "day2"),
            inArray(emailOnboardingMessagesTable.status, [
              "queued",
              "accepted",
              "scheduled",
              "sending",
            ]),
          ),
        )
        .for("update");
      if (!day2) continue;
      if (day2.providerMessageId) {
        await tx
          .update(emailOnboardingMessagesTable)
          .set({
            status: "cancel_requested",
            cancellationRequestedAt: new Date(),
          })
          .where(eq(emailOnboardingMessagesTable.id, day2.id));
        toCancel.push({ ...day2, status: "cancel_requested" });
      } else {
        await tx
          .update(emailOnboardingMessagesTable)
          .set({ status: simulated() ? "simulated" : "skipped", error: null })
          .where(eq(emailOnboardingMessagesTable.id, day2.id));
      }
    }
  });
  for (const message of toCancel) await cancelProviderMessage(message);
}

export async function attachEmailOnboardingUser(
  organizationId: number,
  sourceEventKey: string,
  userId: number,
): Promise<void> {
  await db
    .update(emailOnboardingEnrollmentsTable)
    .set({ userId })
    .where(
      and(
        eq(emailOnboardingEnrollmentsTable.organizationId, organizationId),
        eq(emailOnboardingEnrollmentsTable.sourceEventKey, sourceEventKey),
        isNull(emailOnboardingEnrollmentsTable.userId),
      ),
    );
}

export async function stopEmailOnboardingForRecipient(
  organizationId: number,
  email: string,
): Promise<void> {
  const enrollments = await db
    .select({ id: emailOnboardingEnrollmentsTable.id })
    .from(emailOnboardingEnrollmentsTable)
    .where(
      and(
        eq(emailOnboardingEnrollmentsTable.organizationId, organizationId),
        eq(emailOnboardingEnrollmentsTable.email, normalizeEmail(email)),
        eq(emailOnboardingEnrollmentsTable.status, "active"),
      ),
    );
  for (const enrollment of enrollments) {
    await stopEmailOnboarding(organizationId, enrollment.id);
  }
}

export async function stopEmailOnboarding(
  organizationId: number,
  enrollmentId: number,
): Promise<boolean> {
  const toCancel: EmailOnboardingMessage[] = [];
  const found = await db.transaction(async (tx) => {
    const [enrollment] = await tx
      .select()
      .from(emailOnboardingEnrollmentsTable)
      .where(
        and(
          eq(emailOnboardingEnrollmentsTable.id, enrollmentId),
          eq(emailOnboardingEnrollmentsTable.organizationId, organizationId),
        ),
      )
      .for("update");
    if (!enrollment) return false;
    await tx
      .update(emailOnboardingEnrollmentsTable)
      .set({ status: "stopped", stoppedAt: new Date() })
      .where(eq(emailOnboardingEnrollmentsTable.id, enrollment.id));
    const messages = await tx
      .select()
      .from(emailOnboardingMessagesTable)
      .where(
        and(
          eq(emailOnboardingMessagesTable.enrollmentId, enrollment.id),
          inArray(emailOnboardingMessagesTable.status, [
            "queued",
            "accepted",
            "scheduled",
            "sending",
          ]),
        ),
      )
      .for("update");
    for (const message of messages) {
      if (message.providerMessageId && !simulated()) {
        await tx
          .update(emailOnboardingMessagesTable)
          .set({
            status: "cancel_requested",
            cancellationRequestedAt: new Date(),
          })
          .where(eq(emailOnboardingMessagesTable.id, message.id));
        toCancel.push({ ...message, status: "cancel_requested" });
      } else {
        await tx
          .update(emailOnboardingMessagesTable)
          .set({
            status: simulated() ? "simulated" : "cancelled",
            cancelledAt: new Date(),
          })
          .where(eq(emailOnboardingMessagesTable.id, message.id));
      }
    }
    return true;
  });
  for (const message of toCancel) await cancelProviderMessage(message);
  return found;
}

export async function retryEmailOnboarding(
  organizationId: number,
  enrollmentId: number,
): Promise<boolean> {
  const [enrollment] = await db
    .select()
    .from(emailOnboardingEnrollmentsTable)
    .where(
      and(
        eq(emailOnboardingEnrollmentsTable.id, enrollmentId),
        eq(emailOnboardingEnrollmentsTable.organizationId, organizationId),
      ),
    );
  if (!enrollment || enrollment.status !== "active") return false;
  await db
    .update(emailOnboardingMessagesTable)
    .set({ status: "queued", error: null })
    .where(
      and(
        eq(emailOnboardingMessagesTable.enrollmentId, enrollmentId),
        inArray(emailOnboardingMessagesTable.status, ["failed", "retryable"]),
        isNull(emailOnboardingMessagesTable.providerMessageId),
      ),
    );
  if (simulated()) {
    await db
      .update(emailOnboardingMessagesTable)
      .set({ status: "simulated" })
      .where(
        and(
          eq(emailOnboardingMessagesTable.enrollmentId, enrollmentId),
          eq(emailOnboardingMessagesTable.status, "queued"),
        ),
      );
  } else {
    void maintainEmailOnboarding().catch((error) =>
      logger.warn({ err: error }, "OpsFix email retry scheduling failed"),
    );
  }
  return true;
}

export async function unsubscribeEmailOnboarding(token: string): Promise<void> {
  const hash = tokenHash(token);
  const toCancel: EmailOnboardingMessage[] = [];
  await db.transaction(async (tx) => {
    const [enrollment] = await tx
      .select()
      .from(emailOnboardingEnrollmentsTable)
      .where(eq(emailOnboardingEnrollmentsTable.unsubscribeTokenHash, hash))
      .for("update");
    if (!enrollment || enrollment.status === "opted_out") return;
    await tx
      .update(emailOnboardingEnrollmentsTable)
      .set({ status: "opted_out", optOutAt: new Date() })
      .where(eq(emailOnboardingEnrollmentsTable.id, enrollment.id));
    const messages = await tx
      .select()
      .from(emailOnboardingMessagesTable)
      .where(
        and(
          eq(emailOnboardingMessagesTable.enrollmentId, enrollment.id),
          inArray(emailOnboardingMessagesTable.status, [
            "queued",
            "accepted",
            "scheduled",
            "sending",
          ]),
        ),
      )
      .for("update");
    for (const message of messages) {
      if (message.providerMessageId && !simulated()) {
        await tx
          .update(emailOnboardingMessagesTable)
          .set({
            status: "cancel_requested",
            cancellationRequestedAt: new Date(),
          })
          .where(eq(emailOnboardingMessagesTable.id, message.id));
        toCancel.push({ ...message, status: "cancel_requested" });
      } else {
        await tx
          .update(emailOnboardingMessagesTable)
          .set({
            status: simulated() ? "simulated" : "cancelled",
            cancelledAt: new Date(),
          })
          .where(eq(emailOnboardingMessagesTable.id, message.id));
      }
    }
  });
  for (const message of toCancel) await cancelProviderMessage(message);
}

export async function emailStatusForInvitation(
  organizationId: number,
  invitationId: number,
): Promise<{ status: string; enrollmentId: number | null }> {
  const [enrollment] = await db
    .select({
      id: emailOnboardingEnrollmentsTable.id,
      status: emailOnboardingEnrollmentsTable.status,
    })
    .from(emailOnboardingEnrollmentsTable)
    .where(
      and(
        eq(emailOnboardingEnrollmentsTable.organizationId, organizationId),
        eq(
          emailOnboardingEnrollmentsTable.sourceEventKey,
          `invite:${invitationId}`,
        ),
      ),
    );
  if (enrollment) {
    const [welcome] = await db
      .select({ status: emailOnboardingMessagesTable.status })
      .from(emailOnboardingMessagesTable)
      .where(
        and(
          eq(emailOnboardingMessagesTable.enrollmentId, enrollment.id),
          eq(emailOnboardingMessagesTable.step, "welcome"),
        ),
      );
    return {
      status: welcome?.status ?? enrollment.status,
      enrollmentId: enrollment.id,
    };
  }
  return { status: "not_eligible", enrollmentId: null };
}

export const listEmailOnboarding = deliverListEmailOnboarding;
export const maintainEmailOnboarding = deliverMaintainEmailOnboarding;
export const startEmailOnboardingMaintenance =
  deliverStartEmailOnboardingMaintenance;
