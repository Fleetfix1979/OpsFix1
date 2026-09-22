import { and, asc, eq, gt, inArray, isNull, lte, or } from "drizzle-orm";
import { db, invitationsTable, organizationsTable } from "@workspace/db";
import { OPSFIX_FROM, simulated } from "./emailOnboardingRuntime";
import {
  providerErrorMessage,
} from "./resendProvider";
import { classifyGmailFailure, gmailProvider } from "./gmailProvider";
import { logger } from "./logger";

const PUBLIC_URL = "https://opsfix.solutions";
const MAX_AUTOMATIC_DELIVERY_ATTEMPTS = 5;
const RETRY_BASE_DELAY_MS = 30_000;
const RETRY_MAX_DELAY_MS = 60 * 60 * 1000;
const MAINTENANCE_INTERVAL_MS = 60_000;
const DELIVERY_LEASE_TIMEOUT_MS = 5 * 60 * 1000;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function signupUrl(email: string): string {
  return `${PUBLIC_URL}/sign-up?email=${encodeURIComponent(email)}`;
}

export async function sendInvitationEmail(
  organizationId: number,
  invitationId: number,
  options: { newDelivery?: boolean } = {},
): Promise<void> {
  const row = await db.transaction(async (tx) => {
    const [invitation] = await tx
      .select({
        id: invitationsTable.id,
        email: invitationsTable.email,
        status: invitationsTable.status,
        attempts: invitationsTable.emailAttempts,
        deliveryAttempts: invitationsTable.emailDeliveryAttempts,
        deliveryGeneration: invitationsTable.emailDeliveryGeneration,
        organizationName: organizationsTable.name,
      })
      .from(invitationsTable)
      .innerJoin(
        organizationsTable,
        eq(invitationsTable.organizationId, organizationsTable.id),
      )
      .where(
        and(
          eq(invitationsTable.id, invitationId),
          eq(invitationsTable.organizationId, organizationId),
          gt(invitationsTable.expiresAt, new Date()),
        ),
      )
      .for("update");
    if (!invitation || invitation.status !== "pending") return null;

    const newDelivery =
      options.newDelivery ?? invitation.deliveryGeneration === 0;
    const deliveryGeneration = newDelivery
      ? invitation.deliveryGeneration + 1
      : invitation.deliveryGeneration;
    const deliveryAttempts = newDelivery ? 1 : invitation.deliveryAttempts + 1;
    if (
      !newDelivery &&
      invitation.deliveryAttempts >= MAX_AUTOMATIC_DELIVERY_ATTEMPTS
    ) {
      return null;
    }
    const attemptedAt = new Date();
    await tx
      .update(invitationsTable)
      .set({
        emailStatus: "sending",
        emailDeliveryGeneration: deliveryGeneration,
        emailAttempts: invitation.attempts + 1,
        emailDeliveryAttempts: deliveryAttempts,
        emailFirstAttemptAt: newDelivery ? attemptedAt : undefined,
        emailLastAttemptAt: attemptedAt,
        emailNextAttemptAt: null,
        emailError: null,
      })
      .where(
        and(
          eq(invitationsTable.id, invitation.id),
          eq(invitationsTable.status, "pending"),
        ),
      );
    return {
      ...invitation,
      attempt: invitation.attempts + 1,
      deliveryAttempts,
      deliveryGeneration,
      attemptedAt,
    };
  });
  if (!row) return;

  const attemptedAt = row.attemptedAt;
  if (simulated()) {
    await db
      .update(invitationsTable)
      .set({
        emailStatus: "simulated",
        emailLastAttemptAt: attemptedAt,
        emailNextAttemptAt: null,
        emailError: null,
      })
      .where(
        and(
          eq(invitationsTable.id, row.id),
          eq(invitationsTable.status, "pending"),
          eq(invitationsTable.emailDeliveryGeneration, row.deliveryGeneration),
        ),
      );
    return;
  }

  const url = signupUrl(row.email);
  const organizationName = row.organizationName.trim() || "your team";
  const subject = `You’re invited to join ${organizationName} on OpsFix`;
  const text = [
    `You’ve been invited to join ${organizationName} on OpsFix.`,
    "",
    `Create your account with ${row.email}: ${url}`,
    "",
    "If you were not expecting this invitation, you can ignore this email.",
  ].join("\n");
  const html = `<div style="font-family:Arial,sans-serif;line-height:1.5;max-width:620px"><h2>${escapeHtml(subject)}</h2><p>You’ve been invited to join ${escapeHtml(organizationName)} on OpsFix.</p><p><a href="${escapeHtml(url)}" style="display:inline-block;padding:12px 18px;background:#1f6f5f;color:#fff;text-decoration:none;border-radius:6px">Create account and join</a></p><p>Use <strong>${escapeHtml(row.email)}</strong> when signing up.</p><p style="color:#666">If you were not expecting this invitation, you can ignore this email.</p></div>`;

  try {
    const result = await gmailProvider().send({
      from: OPSFIX_FROM,
      to: row.email,
      subject,
      html,
      text,
      idempotencyKey: `team-invitation-${row.id}-delivery-${row.deliveryGeneration}`,
    });
    await db
      .update(invitationsTable)
      .set({
        emailStatus: "sent",
        emailProviderMessageId: result.id,
        emailNextAttemptAt: null,
        emailSentAt: new Date(),
        emailError: null,
      })
      .where(
        and(
          eq(invitationsTable.id, row.id),
          eq(invitationsTable.status, "pending"),
          eq(invitationsTable.emailDeliveryGeneration, row.deliveryGeneration),
        ),
      );
  } catch (error) {
    const failure = classifyGmailFailure(error);
    const retryable =
      failure !== "definite" &&
      row.deliveryAttempts < MAX_AUTOMATIC_DELIVERY_ATTEMPTS;
    const retryDelay = Math.min(
      RETRY_MAX_DELAY_MS,
      RETRY_BASE_DELAY_MS * 2 ** Math.max(0, row.deliveryAttempts - 1),
    );
    await db
      .update(invitationsTable)
      .set({
        emailStatus: retryable ? "retryable" : "failed",
        emailNextAttemptAt: retryable
          ? new Date(Date.now() + retryDelay)
          : null,
        emailError: providerErrorMessage(error).slice(0, 1000),
      })
      .where(
        and(
          eq(invitationsTable.id, row.id),
          eq(invitationsTable.status, "pending"),
          eq(invitationsTable.emailDeliveryGeneration, row.deliveryGeneration),
          eq(invitationsTable.emailStatus, "sending"),
        ),
      );
  }
}

export async function maintainInvitationEmails(): Promise<void> {
  if (simulated()) return;
  const staleBefore = new Date(Date.now() - DELIVERY_LEASE_TIMEOUT_MS);
  const staleClaims = await db
    .select({
      id: invitationsTable.id,
      deliveryAttempts: invitationsTable.emailDeliveryAttempts,
    })
    .from(invitationsTable)
    .where(
      and(
        eq(invitationsTable.status, "pending"),
        gt(invitationsTable.expiresAt, new Date()),
        eq(invitationsTable.emailStatus, "sending"),
        lte(invitationsTable.emailLastAttemptAt, staleBefore),
      ),
    );
  for (const invitation of staleClaims) {
    const retryable =
      invitation.deliveryAttempts < MAX_AUTOMATIC_DELIVERY_ATTEMPTS;
    await db
      .update(invitationsTable)
      .set({
        emailStatus: retryable ? "retryable" : "failed",
        emailNextAttemptAt: retryable ? new Date() : null,
        emailError: retryable
          ? "Recovered an interrupted invitation delivery with the same idempotency key."
          : "Invitation delivery stopped after the maximum number of attempts.",
      })
      .where(
        and(
          eq(invitationsTable.id, invitation.id),
          eq(invitationsTable.status, "pending"),
          eq(invitationsTable.emailStatus, "sending"),
        ),
      );
  }
  const due = await db
    .select({
      id: invitationsTable.id,
      organizationId: invitationsTable.organizationId,
    })
    .from(invitationsTable)
    .where(
      and(
        eq(invitationsTable.status, "pending"),
        gt(invitationsTable.expiresAt, new Date()),
        inArray(invitationsTable.emailStatus, ["retryable"]),
        or(
          isNull(invitationsTable.emailNextAttemptAt),
          lte(invitationsTable.emailNextAttemptAt, new Date()),
        ),
      ),
    )
    .orderBy(asc(invitationsTable.emailNextAttemptAt));
  for (const invitation of due) {
    await sendInvitationEmail(invitation.organizationId, invitation.id);
  }
}

export function startInvitationEmailMaintenance(): NodeJS.Timeout {
  const timer = setInterval(() => {
    void maintainInvitationEmails().catch((error) =>
      logger.warn({ err: error }, "Invitation email maintenance failed"),
    );
  }, MAINTENANCE_INTERVAL_MS);
  timer.unref();
  void maintainInvitationEmails().catch((error) =>
    logger.warn({ err: error }, "Invitation email maintenance startup failed"),
  );
  return timer;
}