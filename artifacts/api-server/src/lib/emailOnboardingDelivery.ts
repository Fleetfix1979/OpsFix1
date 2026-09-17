import {
  and,
  asc,
  eq,
  inArray,
  isNull,
  lte,
  or,
} from "drizzle-orm";
import {
  db,
  emailOnboardingEnrollmentsTable,
  emailOnboardingMessagesTable,
  type EmailOnboardingMessage,
} from "@workspace/db";
import { logger } from "./logger";
import { OPSFIX_FROM, simulated } from "./emailOnboardingRuntime";
import {
  classifyProviderFailure,
  providerErrorMessage,
  providerStatus,
  resendProvider,
} from "./resendProvider";
export async function markMessage(
  messageId: number,
  values: Partial<typeof emailOnboardingMessagesTable.$inferInsert>,
  guard?: {
    status?: string;
    leaseAcquiredAt?: Date | null;
  },
): Promise<boolean> {
  const conditions = [eq(emailOnboardingMessagesTable.id, messageId)];
  if (guard?.status) {
    conditions.push(eq(emailOnboardingMessagesTable.status, guard.status));
  }
  if (guard && guard.leaseAcquiredAt) {
    conditions.push(
      eq(emailOnboardingMessagesTable.leaseAcquiredAt, guard.leaseAcquiredAt),
    );
  }
  const updated = await db
    .update(emailOnboardingMessagesTable)
    .set(values)
    .where(and(...conditions))
    .returning({ id: emailOnboardingMessagesTable.id });
  return updated.length > 0;
}

export async function cancelProviderMessage(message: EmailOnboardingMessage) {
  if (!message.providerMessageId || simulated()) return;
  try {
    await resendProvider().cancel(message.providerMessageId);
    await markMessage(
      message.id,
      {
        status: "cancelled",
        cancelledAt: new Date(),
        error: null,
        nextAttemptAt: null,
      },
      { status: "cancel_requested" },
    );
  } catch (error) {
    await markMessage(
      message.id,
      {
        status: "cancel_requested",
        error: `Cancellation pending; Resend may still be finalizing scheduling: ${providerErrorMessage(error)}`,
        nextAttemptAt: new Date(Date.now() + 60_000),
      },
      { status: "cancel_requested" },
    );
    logger.error({ err: error, messageId: message.id }, "Resend cancellation failed");
  }
}

const MAX_IMMEDIATE_AGE_MS = 24 * 60 * 60 * 1000;
const LEASE_TIMEOUT_MS = 15 * 60 * 1000;
const IDEMPOTENCY_WINDOW_MS = 24 * 60 * 60 * 1000;

async function sendMessage(message: EmailOnboardingMessage): Promise<void> {
  const now = new Date();
  if (message.scheduledAt.getTime() < now.getTime() - MAX_IMMEDIATE_AGE_MS) {
    await markMessage(
      message.id,
      {
        status: "skipped",
        error: "Skipped stale catch-up; the provider schedule was more than 24 hours late.",
      },
      { status: message.status },
    );
    return;
  }
  const leaseAcquiredAt = new Date();
  const [claimed] = await db
    .update(emailOnboardingMessagesTable)
    .set({
      status: "sending",
      attempts: message.attempts + 1,
      firstAttemptAt: message.firstAttemptAt ?? leaseAcquiredAt,
      leaseAcquiredAt,
      error: null,
    })
    .where(
      and(
        eq(emailOnboardingMessagesTable.id, message.id),
        inArray(emailOnboardingMessagesTable.status, ["queued", "retryable"]),
      ),
    )
    .returning();
  if (!claimed) return;
  try {
    const scheduledAt =
      claimed.scheduledAt.getTime() > Date.now()
        ? claimed.scheduledAt.toISOString()
        : undefined;
    const result = await resendProvider().send({
      from: OPSFIX_FROM,
      to: await recipientForMessage(claimed.enrollmentId),
      subject: claimed.subject,
      html: claimed.html,
      text: claimed.text,
      scheduledAt,
      idempotencyKey: claimed.idempotencyKey,
    });
    const persisted = await markMessage(
      claimed.id,
      {
        // POST 200 means accepted by Resend, not delivered. GET is the source
        // of truth for scheduled/sent state.
        status: "accepted",
        providerMessageId: result.id,
        lastCheckedAt: new Date(),
        leaseAcquiredAt: null,
      },
      { status: "sending", leaseAcquiredAt: claimed.leaseAcquiredAt },
    );
    if (!persisted) {
      // Stop/first-sign-in may have won the CAS while Resend accepted the
      // request. Never discard the returned provider id: persist it against
      // the current local state so cancellation survives a 422 eventual-
      // consistency response and is retried by maintenance.
      const [latest] = await db
        .select()
        .from(emailOnboardingMessagesTable)
        .where(eq(emailOnboardingMessagesTable.id, claimed.id));
      const [latestEnrollment] = await db
        .select({
          status: emailOnboardingEnrollmentsTable.status,
          firstSignedInAt: emailOnboardingEnrollmentsTable.firstSignedInAt,
        })
        .from(emailOnboardingEnrollmentsTable)
        .where(eq(emailOnboardingEnrollmentsTable.id, claimed.enrollmentId));
      const shouldCancel =
        latestEnrollment?.status !== "active" ||
        (claimed.step === "day2" && latestEnrollment.firstSignedInAt);
      if (latest && !latest.providerMessageId) {
        const persistedAfterRace = await db
          .update(emailOnboardingMessagesTable)
          .set({
            providerMessageId: result.id,
            status: shouldCancel ? "cancel_requested" : "accepted",
            cancellationRequestedAt: shouldCancel
              ? new Date()
              : latest.cancellationRequestedAt,
            leaseAcquiredAt: null,
          })
          .where(
            and(
              eq(emailOnboardingMessagesTable.id, claimed.id),
              eq(emailOnboardingMessagesTable.status, latest.status),
              isNull(emailOnboardingMessagesTable.providerMessageId),
            ),
          )
          .returning();
        if (persistedAfterRace.length && shouldCancel) {
          const [cancelPending] = await db
            .select()
            .from(emailOnboardingMessagesTable)
            .where(eq(emailOnboardingMessagesTable.id, claimed.id));
          if (cancelPending) await cancelProviderMessage(cancelPending);
          return;
        }
        if (persistedAfterRace.length) return;
      }
      if (shouldCancel) {
        // Another sender may have persisted a different legitimate provider
        // id. Cancel only the returned id if it was not persisted locally.
        try {
          await resendProvider().cancel(result.id);
        } catch (cancelError) {
          logger.error(
            { err: cancelError, messageId: claimed.id },
            "Could not cancel a provider message after a lost send CAS",
          );
        }
      }
      return;
    }
    const [enrollment] = await db
      .select({ status: emailOnboardingEnrollmentsTable.status })
      .from(emailOnboardingEnrollmentsTable)
      .where(eq(emailOnboardingEnrollmentsTable.id, claimed.enrollmentId));
    const [firstSignIn] = await db
      .select({ firstSignedInAt: emailOnboardingEnrollmentsTable.firstSignedInAt })
      .from(emailOnboardingEnrollmentsTable)
      .where(eq(emailOnboardingEnrollmentsTable.id, claimed.enrollmentId));
    if (
      enrollment?.status !== "active" ||
      (claimed.step === "day2" && firstSignIn?.firstSignedInAt)
    ) {
      const [latest] = await db
        .select()
        .from(emailOnboardingMessagesTable)
        .where(eq(emailOnboardingMessagesTable.id, claimed.id));
      if (latest) await cancelProviderMessage(latest);
    }
  } catch (error) {
    const failure = classifyProviderFailure(error);
    const firstAttemptAt =
      claimed.firstAttemptAt ?? claimed.leaseAcquiredAt ?? now;
    const withinIdempotencyWindow =
      Date.now() - firstAttemptAt.getTime() < IDEMPOTENCY_WINDOW_MS;
    const status =
      failure === "definite"
        ? "failed"
        : withinIdempotencyWindow
          ? "retryable"
          : "ambiguous";
    const retryDelay =
      failure === "retryable"
        ? Math.min(
            60 * 60 * 1000,
            30_000 * 2 ** Math.min(claimed.attempts - 1, 6),
          )
        : 60_000;
    await markMessage(
      claimed.id,
      {
        status,
        error: providerErrorMessage(error),
        leaseAcquiredAt: null,
        ...(status === "retryable"
          ? { nextAttemptAt: new Date(Date.now() + retryDelay) }
          : {}),
      },
      { status: "sending", leaseAcquiredAt: claimed.leaseAcquiredAt },
    );
    logger.error(
      { err: error, messageId: claimed.id },
      "OpsFix email scheduling failed",
    );
  }
}

async function recipientForMessage(enrollmentId: number): Promise<string> {
  const [row] = await db
    .select({ email: emailOnboardingEnrollmentsTable.email })
    .from(emailOnboardingEnrollmentsTable)
    .where(eq(emailOnboardingEnrollmentsTable.id, enrollmentId));
  if (!row) throw new Error("Email onboarding enrollment not found");
  return row.email;
}

async function refreshMessage(message: EmailOnboardingMessage): Promise<void> {
  if (!message.providerMessageId || simulated()) return;
  try {
    const result = await resendProvider().get(message.providerMessageId);
    const status = providerStatus(result);
    if (message.status === "cancel_requested") {
      // Provider GET is eventually consistent with cancellation. Never replace
      // cancel_requested with a stale scheduled response.
      await markMessage(
        message.id,
        { lastCheckedAt: new Date() },
        { status: "cancel_requested" },
      );
      return;
    }
    const providerSentAt =
      typeof result.last_event_at === "string"
        ? new Date(result.last_event_at)
        : null;
    await markMessage(
      message.id,
      {
        status,
        sentAt:
          status === "sent"
            ? message.sentAt ??
              (providerSentAt && !Number.isNaN(providerSentAt.valueOf())
                ? providerSentAt
                : new Date())
            : message.sentAt,
        lastCheckedAt: new Date(),
        error: null,
      },
      { status: message.status },
    );
  } catch (error) {
    await markMessage(
      message.id,
      {
        lastCheckedAt: new Date(),
        error: `Status refresh failed: ${providerErrorMessage(error)}`,
      },
      { status: message.status },
    );
  }
}

export async function listEmailOnboarding(organizationId: number) {
  const enrollments = await db
    .select()
    .from(emailOnboardingEnrollmentsTable)
    .where(eq(emailOnboardingEnrollmentsTable.organizationId, organizationId))
    .orderBy(asc(emailOnboardingEnrollmentsTable.startedAt));
  for (const enrollment of enrollments) {
    const messages = await db
      .select()
      .from(emailOnboardingMessagesTable)
      .where(eq(emailOnboardingMessagesTable.enrollmentId, enrollment.id))
      .orderBy(asc(emailOnboardingMessagesTable.scheduledAt));
    if (!simulated()) {
      await Promise.all(
        messages
          .filter((message) =>
            ["accepted", "sending", "scheduled", "cancel_requested"].includes(
              message.status,
            ),
          )
          .map(refreshMessage),
      );
    }
  }
  const current = await db
    .select()
    .from(emailOnboardingEnrollmentsTable)
    .where(eq(emailOnboardingEnrollmentsTable.organizationId, organizationId))
    .orderBy(asc(emailOnboardingEnrollmentsTable.startedAt));
  return Promise.all(
    current.map(async (enrollment) => ({
      id: enrollment.id,
      email: enrollment.email,
      status: enrollment.status,
      startedAt: enrollment.startedAt.toISOString(),
      messages: (
        await db
          .select()
          .from(emailOnboardingMessagesTable)
          .where(eq(emailOnboardingMessagesTable.enrollmentId, enrollment.id))
          .orderBy(asc(emailOnboardingMessagesTable.scheduledAt))
      ).map((message) => ({
        id: message.id,
        step: message.step,
        status: message.status,
        scheduledAt: message.scheduledAt.toISOString(),
        sentAt: message.sentAt?.toISOString() ?? null,
        error: message.error,
      })),
    })),
  );
}

export async function maintainEmailOnboarding(): Promise<void> {
  if (simulated()) return;
  const staleBefore = new Date(Date.now() - LEASE_TIMEOUT_MS);
  const staleLeases = await db
    .select()
    .from(emailOnboardingMessagesTable)
    .where(
      and(
        eq(emailOnboardingMessagesTable.status, "sending"),
        lte(emailOnboardingMessagesTable.leaseAcquiredAt, staleBefore),
      ),
    );
  for (const message of staleLeases) {
    const withinIdempotencyWindow =
      !message.firstAttemptAt ||
      Date.now() - message.firstAttemptAt.getTime() < IDEMPOTENCY_WINDOW_MS;
    await markMessage(
      message.id,
      withinIdempotencyWindow
        ? {
            status: "queued",
            leaseAcquiredAt: null,
            nextAttemptAt: new Date(),
            error: "Recovered stale provider lease using the same idempotency key.",
          }
        : {
            status: "ambiguous",
            leaseAcquiredAt: null,
            error: "Provider request lease expired beyond the 24-hour idempotency window; manual review required.",
          },
      { status: "sending", leaseAcquiredAt: message.leaseAcquiredAt },
    );
  }
  const cancellationQueue = await db
    .select()
    .from(emailOnboardingMessagesTable)
    .where(
      and(
        eq(emailOnboardingMessagesTable.status, "cancel_requested"),
        or(
          isNull(emailOnboardingMessagesTable.nextAttemptAt),
          lte(emailOnboardingMessagesTable.nextAttemptAt, new Date()),
        ),
      ),
    );
  for (const message of cancellationQueue) await cancelProviderMessage(message);
  const pending = await db
    .select({ message: emailOnboardingMessagesTable })
    .from(emailOnboardingMessagesTable)
    .innerJoin(
      emailOnboardingEnrollmentsTable,
      eq(
        emailOnboardingMessagesTable.enrollmentId,
        emailOnboardingEnrollmentsTable.id,
      ),
    )
    .where(
      and(
        inArray(emailOnboardingMessagesTable.status, ["queued", "retryable"]),
        eq(emailOnboardingEnrollmentsTable.status, "active"),
        or(
          isNull(emailOnboardingMessagesTable.nextAttemptAt),
          lte(emailOnboardingMessagesTable.nextAttemptAt, new Date()),
        ),
      ),
    )
    .orderBy(asc(emailOnboardingMessagesTable.scheduledAt));
  for (const { message } of pending) await sendMessage(message);
}

export function startEmailOnboardingMaintenance(): NodeJS.Timeout {
  const timer = setInterval(() => {
    void maintainEmailOnboarding().catch((error) =>
      logger.warn({ err: error }, "OpsFix email maintenance failed"),
    );
  }, 60_000);
  timer.unref();
  void maintainEmailOnboarding().catch((error) =>
    logger.warn({ err: error }, "OpsFix email maintenance startup failed"),
  );
  return timer;
}