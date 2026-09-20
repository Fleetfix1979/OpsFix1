import { and, eq } from "drizzle-orm";
import { db, invitationsTable, organizationsTable } from "@workspace/db";
import { OPSFIX_FROM, simulated } from "./emailOnboardingRuntime";
import { resendProvider, providerErrorMessage } from "./resendProvider";

const PUBLIC_URL = "https://opsfix.solutions";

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
): Promise<void> {
  const [row] = await db
    .select({
      id: invitationsTable.id,
      email: invitationsTable.email,
      status: invitationsTable.status,
      attempts: invitationsTable.emailAttempts,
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
      ),
    );
  if (!row || row.status !== "pending") return;

  const attempt = row.attempts + 1;
  const attemptedAt = new Date();
  if (simulated()) {
    await db
      .update(invitationsTable)
      .set({
        emailStatus: "simulated",
        emailAttempts: attempt,
        emailLastAttemptAt: attemptedAt,
        emailError: null,
      })
      .where(eq(invitationsTable.id, row.id));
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
    const result = await resendProvider().send({
      from: OPSFIX_FROM,
      to: row.email,
      subject,
      html,
      text,
      idempotencyKey: `team-invitation-${row.id}-attempt-${attempt}`,
    });
    await db
      .update(invitationsTable)
      .set({
        emailStatus: "sent",
        emailProviderMessageId: result.id,
        emailAttempts: attempt,
        emailLastAttemptAt: attemptedAt,
        emailSentAt: new Date(),
        emailError: null,
      })
      .where(
        and(
          eq(invitationsTable.id, row.id),
          eq(invitationsTable.status, "pending"),
        ),
      );
  } catch (error) {
    await db
      .update(invitationsTable)
      .set({
        emailStatus: "failed",
        emailAttempts: attempt,
        emailLastAttemptAt: attemptedAt,
        emailError: providerErrorMessage(error).slice(0, 1000),
      })
      .where(
        and(
          eq(invitationsTable.id, row.id),
          eq(invitationsTable.status, "pending"),
        ),
      );
  }
}