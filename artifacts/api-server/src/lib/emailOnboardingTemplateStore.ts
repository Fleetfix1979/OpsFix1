import { and, eq } from "drizzle-orm";
import {
  db,
  emailOnboardingTemplatesTable,
  type EmailOnboardingTemplate,
} from "@workspace/db";
import {
  defaultEmailTemplate,
  renderTemplateContent,
  STEPS,
  type Step,
} from "./emailOnboardingTemplates";

export type EmailTemplateInput = { subject: string; body: string };
export type EmailTemplateView = EmailTemplateInput & {
  step: Step;
  isCustomized: boolean;
  previewHtml: string;
};

export class EmailTemplateValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EmailTemplateValidationError";
  }
}

export function validateEmailTemplateInput(input: unknown): EmailTemplateInput {
  if (typeof input !== "object" || input === null) {
    throw new EmailTemplateValidationError("subject and body are required");
  }
  const candidate = input as { subject?: unknown; body?: unknown };
  if (
    typeof candidate.subject !== "string" ||
    typeof candidate.body !== "string"
  ) {
    throw new EmailTemplateValidationError("subject and body are required");
  }
  if (/[\r\n]/.test(candidate.subject)) {
    throw new EmailTemplateValidationError("subject must be a single line");
  }
  const subject = candidate.subject.trim();
  const body = candidate.body;
  if (!subject) {
    throw new EmailTemplateValidationError("subject must be non-empty");
  }
  if (subject.length > 200) {
    throw new EmailTemplateValidationError(
      "subject must be at most 200 characters",
    );
  }
  if (!body.trim()) {
    throw new EmailTemplateValidationError("body must be non-empty");
  }
  if (body.length > 12_000) {
    throw new EmailTemplateValidationError(
      "body must be at most 12000 characters",
    );
  }
  return { subject, body };
}

const PREVIEW_RECIPIENT = "recipient@example.test";
const PREVIEW_UNSUBSCRIBE_TOKEN = "preview-token-not-active";

function viewFor(
  step: Step,
  input: EmailTemplateInput,
  isCustomized: boolean,
): EmailTemplateView {
  const preview = renderTemplateContent(
    step,
    input.subject,
    input.body,
    PREVIEW_RECIPIENT,
    PREVIEW_UNSUBSCRIBE_TOKEN,
  );
  return {
    step,
    subject: input.subject,
    body: input.body,
    isCustomized,
    previewHtml: preview.html,
  };
}

export function previewEmailTemplate(
  step: Step,
  input: unknown,
): { html: string; text: string } {
  const validated = validateEmailTemplateInput(input);
  const rendered = renderTemplateContent(
    step,
    validated.subject,
    validated.body,
    PREVIEW_RECIPIENT,
    PREVIEW_UNSUBSCRIBE_TOKEN,
  );
  return { html: rendered.html, text: rendered.text };
}

type TemplateTransaction = any;

export async function getEmailTemplateOverridesInTransaction(
  tx: TemplateTransaction,
  organizationId: number,
): Promise<Map<Step, EmailTemplateInput>> {
  const rows = await tx
    .select()
    .from(emailOnboardingTemplatesTable)
    .where(eq(emailOnboardingTemplatesTable.organizationId, organizationId));
  return new Map(
    rows
      .filter((row: EmailOnboardingTemplate) =>
        (STEPS as readonly string[]).includes(row.step),
      )
      .map((row: EmailOnboardingTemplate) => [
        row.step as Step,
        { subject: row.subject, body: row.body },
      ]),
  );
}

function viewsFromOverrides(
  overrides: Map<Step, EmailTemplateInput>,
): EmailTemplateView[] {
  return STEPS.map((step) => {
    const custom = overrides.get(step);
    return viewFor(step, custom ?? defaultEmailTemplate(step), Boolean(custom));
  });
}

export async function listEmailTemplates(
  organizationId: number,
): Promise<EmailTemplateView[]> {
  const overrides = await getEmailTemplateOverridesInTransaction(
    db,
    organizationId,
  );
  return viewsFromOverrides(overrides);
}

export async function upsertEmailTemplate(
  organizationId: number,
  step: Step,
  input: unknown,
): Promise<EmailTemplateView> {
  const validated = validateEmailTemplateInput(input);
  await db
    .insert(emailOnboardingTemplatesTable)
    .values({ organizationId, step, ...validated })
    .onConflictDoUpdate({
      target: [
        emailOnboardingTemplatesTable.organizationId,
        emailOnboardingTemplatesTable.step,
      ],
      set: {
        subject: validated.subject,
        body: validated.body,
        updatedAt: new Date(),
      },
    });
  return viewFor(step, validated, true);
}

export async function resetEmailTemplate(
  organizationId: number,
  step: Step,
): Promise<EmailTemplateView> {
  await db
    .delete(emailOnboardingTemplatesTable)
    .where(
      and(
        eq(emailOnboardingTemplatesTable.organizationId, organizationId),
        eq(emailOnboardingTemplatesTable.step, step),
      ),
    );
  return viewFor(step, defaultEmailTemplate(step), false);
}
