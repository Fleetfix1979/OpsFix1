import { and, eq, inArray, sql } from "drizzle-orm";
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
  revision: number;
};

type EmailTemplateContent = Pick<EmailOnboardingTemplateItem, "subject" | "body">;

function itemForDefault(
  step: Step,
  revision = 0,
): EmailOnboardingTemplateItem {
  return {
    step,
    ...getDefaultEmailTemplate(step),
    isCustom: false,
    revision,
  };
}

function itemForCustom(
  step: Step,
  template: EmailTemplateContent,
  revision: number,
): EmailOnboardingTemplateItem {
  return {
    step,
    subject: template.subject,
    body: template.body,
    isCustom: true,
    revision,
  };
}

function itemForRow(
  step: Step,
  row: Pick<
    EmailOnboardingTemplate,
    "subject" | "body" | "isCustom" | "revision"
  >,
): EmailOnboardingTemplateItem {
  return row.isCustom
    ? itemForCustom(step, row, row.revision)
    : itemForDefault(step, row.revision);
}

export class EmailOnboardingTemplateConflictError extends Error {
  constructor(public readonly current: EmailOnboardingTemplateItem) {
    super("Email onboarding template was changed by another owner");
    this.name = "EmailOnboardingTemplateConflictError";
  }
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
      revision: emailOnboardingTemplatesTable.revision,
      isCustom: emailOnboardingTemplatesTable.isCustom,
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
    return custom ? itemForRow(step, custom) : itemForDefault(step);
  });
}

async function currentEmailOnboardingTemplate(
  organizationId: number,
  step: Step,
): Promise<EmailOnboardingTemplateItem> {
  const [row] = await db
    .select()
    .from(emailOnboardingTemplatesTable)
    .where(
      and(
        eq(emailOnboardingTemplatesTable.organizationId, organizationId),
        eq(emailOnboardingTemplatesTable.step, step),
      ),
    )
    .limit(1);
  return row ? itemForRow(step, row) : itemForDefault(step);
}

async function mutateEmailOnboardingTemplate(
  organizationId: number,
  step: Step,
  template: EmailTemplateContent,
  isCustom: boolean,
  expectedRevision: number,
): Promise<EmailOnboardingTemplateItem> {
  const values = {
    subject: template.subject,
    body: template.body,
    revision: sql`${emailOnboardingTemplatesTable.revision} + 1`,
    isCustom,
    updatedAt: new Date(),
  };
  const [row] =
    expectedRevision === 0
      ? await db
          .insert(emailOnboardingTemplatesTable)
          .values({
            organizationId,
            step,
            subject: template.subject,
            body: template.body,
            revision: 1,
            isCustom,
          })
          .onConflictDoUpdate({
            target: [
              emailOnboardingTemplatesTable.organizationId,
              emailOnboardingTemplatesTable.step,
            ],
            set: values,
            where: eq(emailOnboardingTemplatesTable.revision, 0),
          })
          .returning()
      : await db
          .update(emailOnboardingTemplatesTable)
          .set(values)
          .where(
            and(
              eq(emailOnboardingTemplatesTable.organizationId, organizationId),
              eq(emailOnboardingTemplatesTable.step, step),
              eq(emailOnboardingTemplatesTable.revision, expectedRevision),
            ),
          )
          .returning();

  if (row && row.revision === expectedRevision + 1) {
    return itemForRow(step, row);
  }
  throw new EmailOnboardingTemplateConflictError(
    await currentEmailOnboardingTemplate(organizationId, step),
  );
}

export async function saveEmailOnboardingTemplate(
  organizationId: number,
  step: Step,
  template: EmailTemplateContent,
  expectedRevision: number,
): Promise<EmailOnboardingTemplateItem> {
  template = validateEmailTemplate(template);
  return mutateEmailOnboardingTemplate(
    organizationId,
    step,
    template,
    true,
    expectedRevision,
  );
}

export async function resetEmailOnboardingTemplate(
  organizationId: number,
  step: Step,
  expectedRevision: number,
): Promise<EmailOnboardingTemplateItem> {
  return mutateEmailOnboardingTemplate(
    organizationId,
    step,
    getDefaultEmailTemplate(step),
    false,
    expectedRevision,
  );
}

// Compatibility API for the original /team/email-templates routes.
export type EmailTemplateInput = EmailTemplateContent;
export type EmailTemplateView = EmailTemplateInput & {
  step: Step;
  isCustomized: boolean;
  previewHtml: string;
  revision: number;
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
      .filter(
        (row: EmailOnboardingTemplate) =>
          row.isCustom && (STEPS as readonly string[]).includes(row.step),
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
    revision: item.revision,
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
  expectedRevision: number,
): Promise<EmailTemplateView> {
  const template = validateEmailTemplateInput(input);
  return legacyView(
    await saveEmailOnboardingTemplate(
      organizationId,
      step,
      template,
      expectedRevision,
    ),
  );
}

export async function resetEmailTemplate(
  organizationId: number,
  step: Step,
  expectedRevision: number,
): Promise<EmailTemplateView> {
  return legacyView(
    await resetEmailOnboardingTemplate(organizationId, step, expectedRevision),
  );
}