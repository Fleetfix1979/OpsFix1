import { and, eq, inArray } from "drizzle-orm";
import {
  db,
  emailOnboardingTemplatesTable,
  type EmailOnboardingTemplate,
} from "@workspace/db";
import {
  getDefaultEmailTemplate,
  renderEmailContent,
  STEPS,
  type Step,
  validateEmailTemplate,
} from "./emailOnboardingTemplates";

export type EmailOnboardingTemplateItem = {
  step: Step;
  subject: string;
  body: string;
  isCustom: boolean;
};

type EmailTemplateContent = Pick<EmailOnboardingTemplateItem, "subject" | "body">;

function itemForDefault(step: Step): EmailOnboardingTemplateItem {
  return {
    step,
    ...getDefaultEmailTemplate(step),
    isCustom: false,
  };
}

function itemForCustom(
  step: Step,
  template: EmailTemplateContent,
): EmailOnboardingTemplateItem {
  return { step, ...template, isCustom: true };
}

/**
 * Returns the complete effective campaign, including default templates for
 * steps that have no organization-specific override.
 */
export async function getEmailOnboardingTemplates(
  organizationId: number,
): Promise<EmailOnboardingTemplateItem[]> {
  const rows = await db
    .select({
      step: emailOnboardingTemplatesTable.step,
      subject: emailOnboardingTemplatesTable.subject,
      body: emailOnboardingTemplatesTable.body,
    })
    .from(emailOnboardingTemplatesTable)
    .where(
      and(
        eq(emailOnboardingTemplatesTable.organizationId, organizationId),
        inArray(emailOnboardingTemplatesTable.step, [...STEPS]),
      ),
    );
  const customByStep = new Map(rows.map((row) => [row.step, row]));
  return STEPS.map((step) => {
    const custom = customByStep.get(step);
    return custom
      ? itemForCustom(step, { subject: custom.subject, body: custom.body })
      : itemForDefault(step);
  });
}

export async function saveEmailOnboardingTemplate(
  organizationId: number,
  step: Step,
  template: EmailTemplateContent,
): Promise<EmailOnboardingTemplateItem> {
  template = validateEmailTemplate(template);
  await db
    .insert(emailOnboardingTemplatesTable)
    .values({
      organizationId,
      step,
      subject: template.subject,
      body: template.body,
    })
    .onConflictDoUpdate({
      target: [
        emailOnboardingTemplatesTable.organizationId,
        emailOnboardingTemplatesTable.step,
      ],
      set: {
        subject: template.subject,
        body: template.body,
        updatedAt: new Date(),
      },
    });
  return itemForCustom(step, template);
}

export async function resetEmailOnboardingTemplate(
  organizationId: number,
  step: Step,
): Promise<EmailOnboardingTemplateItem> {
  await db
    .delete(emailOnboardingTemplatesTable)
    .where(
      and(
        eq(emailOnboardingTemplatesTable.organizationId, organizationId),
        eq(emailOnboardingTemplatesTable.step, step),
      ),
    );
  return itemForDefault(step);
}

// Compatibility API for the original /team/email-templates routes.
export type EmailTemplateInput = EmailTemplateContent;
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
  try {
    // Reject header controls before the legacy API's whitespace normalization.
    const value = validateEmailTemplate(input);
    return { ...value, subject: value.subject.trim() };
  } catch (error) {
    throw new EmailTemplateValidationError(
      error instanceof Error ? error.message : "Invalid email template.",
    );
  }
}

const PREVIEW_RECIPIENT = "recipient@example.test";
const PREVIEW_UNSUBSCRIBE_TOKEN = "preview-token-not-active";

export function previewEmailTemplate(
  step: Step,
  input: unknown,
): { html: string; text: string } {
  const template = validateEmailTemplateInput(input);
  const { html, text } = renderEmailContent(
    step,
    PREVIEW_RECIPIENT,
    PREVIEW_UNSUBSCRIBE_TOKEN,
    template,
  );
  return { html, text };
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

function legacyView(item: EmailOnboardingTemplateItem): EmailTemplateView {
  return {
    step: item.step,
    subject: item.subject,
    body: item.body,
    isCustomized: item.isCustom,
    previewHtml: renderEmailContent(
      item.step,
      PREVIEW_RECIPIENT,
      PREVIEW_UNSUBSCRIBE_TOKEN,
      { subject: item.subject, body: item.body },
    ).html,
  };
}

export async function listEmailTemplates(
  organizationId: number,
): Promise<EmailTemplateView[]> {
  return (await getEmailOnboardingTemplates(organizationId)).map(legacyView);
}

export async function upsertEmailTemplate(
  organizationId: number,
  step: Step,
  input: unknown,
): Promise<EmailTemplateView> {
  const template = validateEmailTemplateInput(input);
  return legacyView(
    await saveEmailOnboardingTemplate(organizationId, step, template),
  );
}

export async function resetEmailTemplate(
  organizationId: number,
  step: Step,
): Promise<EmailTemplateView> {
  return legacyView(
    await resetEmailOnboardingTemplate(organizationId, step),
  );
}