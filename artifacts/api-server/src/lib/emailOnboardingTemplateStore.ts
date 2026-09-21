import { and, desc, eq, inArray, sql } from "drizzle-orm";
import {
  db,
  emailOnboardingTemplateRevisionsTable,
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

type EmailTemplateContent = Pick<
  EmailOnboardingTemplateItem,
  "subject" | "body"
>;

export type EmailTemplateRevisionActor = {
  userId: number | null;
  name: string;
};

export type EmailOnboardingTemplateRevisionItem = {
  id: number;
  step: Step;
  subject: string;
  body: string;
  action: string;
  actorName: string;
  createdAt: Date;
};

export type EmailOnboardingTemplateRevisionSummary = Omit<
  EmailOnboardingTemplateRevisionItem,
  "body"
>;

export type EmailOnboardingTemplateRevisionPage = {
  revisions: EmailOnboardingTemplateRevisionSummary[];
  nextCursor: string | null;
};

export class InvalidEmailOnboardingTemplateRevisionCursorError extends Error {
  constructor() {
    super("Invalid email onboarding template revision cursor");
    this.name = "InvalidEmailOnboardingTemplateRevisionCursorError";
  }
}

type RevisionCursor = {
  version: 1;
  organizationId: number;
  step: Step;
  createdAt: string;
  id: number;
};

const REVISION_CURSOR_TIMESTAMP =
  /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})(?:\.\d{1,6})?$/;

function isValidRevisionCursorTimestamp(value: string): boolean {
  const match = REVISION_CURSOR_TIMESTAMP.exec(value);
  if (!match) return false;
  const [year, month, day, hour, minute, second] = match.slice(1).map(Number);
  if (
    year! < 1 ||
    month! < 1 ||
    month! > 12 ||
    day! < 1 ||
    hour! > 23 ||
    minute! > 59 ||
    second! > 59
  ) {
    return false;
  }
  const daysInMonth = new Date(Date.UTC(year!, month!, 0)).getUTCDate();
  return day! <= daysInMonth;
}

function encodeRevisionCursor(cursor: RevisionCursor): string {
  return Buffer.from(JSON.stringify(cursor), "utf8").toString("base64url");
}

function decodeRevisionCursor(
  value: string,
  organizationId: number,
  step: Step,
): RevisionCursor {
  try {
    if (!/^[A-Za-z0-9_-]+$/.test(value)) {
      throw new Error("Malformed base64url");
    }
    const decoded = Buffer.from(value, "base64url");
    if (decoded.toString("base64url") !== value) {
      throw new Error("Non-canonical base64url");
    }
    const cursor = JSON.parse(decoded.toString("utf8")) as unknown;
    if (!cursor || typeof cursor !== "object" || Array.isArray(cursor)) {
      throw new Error("Malformed cursor");
    }
    const record = cursor as Record<string, unknown>;
    const keys = Object.keys(record).sort();
    if (
      keys.join(",") !== "createdAt,id,organizationId,step,version" ||
      record.version !== 1 ||
      record.organizationId !== organizationId ||
      record.step !== step ||
      typeof record.createdAt !== "string" ||
      !isValidRevisionCursorTimestamp(record.createdAt) ||
      !Number.isSafeInteger(record.id) ||
      (record.id as number) < 1
    ) {
      throw new Error("Invalid cursor scope or values");
    }
    return record as RevisionCursor;
  } catch {
    throw new InvalidEmailOnboardingTemplateRevisionCursorError();
  }
}

const SYSTEM_ACTOR: EmailTemplateRevisionActor = {
  userId: null,
  name: "System",
};

type TemplateTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

function itemForDefault(step: Step, revision = 0): EmailOnboardingTemplateItem {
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

class StaleEmailOnboardingTemplateError extends Error {}

async function preserveUnauditedOverride(
  tx: TemplateTransaction,
  organizationId: number,
  step: Step,
  actor: EmailTemplateRevisionActor,
): Promise<void> {
  const [existingRevision] = await tx
    .select({ id: emailOnboardingTemplateRevisionsTable.id })
    .from(emailOnboardingTemplateRevisionsTable)
    .where(
      and(
        eq(
          emailOnboardingTemplateRevisionsTable.organizationId,
          organizationId,
        ),
        eq(emailOnboardingTemplateRevisionsTable.step, step),
      ),
    )
    .limit(1);
  if (existingRevision) return;

  const [existingOverride] = await tx
    .select({
      subject: emailOnboardingTemplatesTable.subject,
      body: emailOnboardingTemplatesTable.body,
    })
    .from(emailOnboardingTemplatesTable)
    .where(
      and(
        eq(emailOnboardingTemplatesTable.organizationId, organizationId),
        eq(emailOnboardingTemplatesTable.step, step),
      ),
    )
    .for("update")
    .limit(1);
  if (!existingOverride) return;

  await tx.insert(emailOnboardingTemplateRevisionsTable).values({
    organizationId,
    step,
    ...existingOverride,
    action: "baseline",
    actorUserId: actor.userId,
    actorName: actor.name,
  });
}

async function insertRevision(
  tx: TemplateTransaction,
  organizationId: number,
  step: Step,
  template: EmailTemplateContent,
  action: "save" | "reset" | "restore",
  actor: EmailTemplateRevisionActor,
): Promise<void> {
  await tx.insert(emailOnboardingTemplateRevisionsTable).values({
    organizationId,
    step,
    ...template,
    action,
    actorUserId: actor.userId,
    actorName: actor.name,
  });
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
  action: "save" | "reset" | "restore",
  actor: EmailTemplateRevisionActor,
): Promise<EmailOnboardingTemplateItem> {
  try {
    return await db.transaction(async (tx) => {
      await preserveUnauditedOverride(tx, organizationId, step, actor);
      const values = {
        subject: template.subject,
        body: template.body,
        revision: sql`${emailOnboardingTemplatesTable.revision} + 1`,
        isCustom,
        updatedAt: new Date(),
      };
      const [row] =
        expectedRevision === 0
          ? await tx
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
          : await tx
              .update(emailOnboardingTemplatesTable)
              .set(values)
              .where(
                and(
                  eq(
                    emailOnboardingTemplatesTable.organizationId,
                    organizationId,
                  ),
                  eq(emailOnboardingTemplatesTable.step, step),
                  eq(emailOnboardingTemplatesTable.revision, expectedRevision),
                ),
              )
              .returning();

      if (!row || row.revision !== expectedRevision + 1) {
        throw new StaleEmailOnboardingTemplateError();
      }
      await insertRevision(tx, organizationId, step, template, action, actor);
      return itemForRow(step, row);
    });
  } catch (error) {
    if (error instanceof StaleEmailOnboardingTemplateError) {
      throw new EmailOnboardingTemplateConflictError(
        await currentEmailOnboardingTemplate(organizationId, step),
      );
    }
    throw error;
  }
}

export async function saveEmailOnboardingTemplate(
  organizationId: number,
  step: Step,
  template: EmailTemplateContent,
  expectedRevision: number,
  actor: EmailTemplateRevisionActor = SYSTEM_ACTOR,
): Promise<EmailOnboardingTemplateItem> {
  template = validateEmailTemplate(template);
  return mutateEmailOnboardingTemplate(
    organizationId,
    step,
    template,
    true,
    expectedRevision,
    "save",
    actor,
  );
}

export async function resetEmailOnboardingTemplate(
  organizationId: number,
  step: Step,
  expectedRevision: number,
  actor: EmailTemplateRevisionActor = SYSTEM_ACTOR,
): Promise<EmailOnboardingTemplateItem> {
  return mutateEmailOnboardingTemplate(
    organizationId,
    step,
    getDefaultEmailTemplate(step),
    false,
    expectedRevision,
    "reset",
    actor,
  );
}

export async function getEmailOnboardingTemplateRevisions(
  organizationId: number,
  step: Step,
  options: { limit?: number; cursor?: string } = {},
): Promise<EmailOnboardingTemplateRevisionPage> {
  const limit = options.limit ?? 25;
  const cursor = options.cursor
    ? decodeRevisionCursor(options.cursor, organizationId, step)
    : null;
  const rows = await db
    .select({
      id: emailOnboardingTemplateRevisionsTable.id,
      step: emailOnboardingTemplateRevisionsTable.step,
      subject: emailOnboardingTemplateRevisionsTable.subject,
      action: emailOnboardingTemplateRevisionsTable.action,
      actorName: emailOnboardingTemplateRevisionsTable.actorName,
      createdAt: emailOnboardingTemplateRevisionsTable.createdAt,
      cursorCreatedAt: sql<string>`${emailOnboardingTemplateRevisionsTable.createdAt}::text`,
    })
    .from(emailOnboardingTemplateRevisionsTable)
    .where(
      and(
        eq(
          emailOnboardingTemplateRevisionsTable.organizationId,
          organizationId,
        ),
        eq(emailOnboardingTemplateRevisionsTable.step, step),
        cursor
          ? sql`(${emailOnboardingTemplateRevisionsTable.createdAt}, ${emailOnboardingTemplateRevisionsTable.id}) < (${cursor.createdAt}::timestamp, ${cursor.id})`
          : undefined,
      ),
    )
    .orderBy(
      desc(emailOnboardingTemplateRevisionsTable.createdAt),
      desc(emailOnboardingTemplateRevisionsTable.id),
    )
    .limit(limit + 1);
  const hasMore = rows.length > limit;
  const page = rows.slice(0, limit);
  const revisions = page.map(({ cursorCreatedAt: _, ...row }) => ({
    ...row,
    step: row.step as Step,
  }));
  const last = page.at(-1);
  return {
    revisions,
    nextCursor:
      hasMore && last
        ? encodeRevisionCursor({
            version: 1,
            organizationId,
            step,
            createdAt: last.cursorCreatedAt,
            id: last.id,
          })
        : null,
  };
}

export async function getEmailOnboardingTemplateRevision(
  organizationId: number,
  step: Step,
  revisionId: number,
): Promise<EmailOnboardingTemplateRevisionItem | null> {
  const [row] = await db
    .select({
      id: emailOnboardingTemplateRevisionsTable.id,
      step: emailOnboardingTemplateRevisionsTable.step,
      subject: emailOnboardingTemplateRevisionsTable.subject,
      body: emailOnboardingTemplateRevisionsTable.body,
      action: emailOnboardingTemplateRevisionsTable.action,
      actorName: emailOnboardingTemplateRevisionsTable.actorName,
      createdAt: emailOnboardingTemplateRevisionsTable.createdAt,
    })
    .from(emailOnboardingTemplateRevisionsTable)
    .where(
      and(
        eq(emailOnboardingTemplateRevisionsTable.id, revisionId),
        eq(
          emailOnboardingTemplateRevisionsTable.organizationId,
          organizationId,
        ),
        eq(emailOnboardingTemplateRevisionsTable.step, step),
      ),
    )
    .limit(1);
  return row ? { ...row, step: row.step as Step } : null;
}

export async function restoreEmailOnboardingTemplateRevision(
  organizationId: number,
  step: Step,
  revisionId: number,
  expectedRevision: number,
  actor: EmailTemplateRevisionActor = SYSTEM_ACTOR,
): Promise<EmailOnboardingTemplateItem | null> {
  const [revision] = await db
    .select({
      subject: emailOnboardingTemplateRevisionsTable.subject,
      body: emailOnboardingTemplateRevisionsTable.body,
    })
    .from(emailOnboardingTemplateRevisionsTable)
    .where(
      and(
        eq(emailOnboardingTemplateRevisionsTable.id, revisionId),
        eq(
          emailOnboardingTemplateRevisionsTable.organizationId,
          organizationId,
        ),
        eq(emailOnboardingTemplateRevisionsTable.step, step),
      ),
    )
    .limit(1);
  if (!revision) return null;

  return mutateEmailOnboardingTemplate(
    organizationId,
    step,
    revision,
    true,
    expectedRevision,
    "restore",
    actor,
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

type LegacyTemplateTransaction = any;

export async function getEmailTemplateOverridesInTransaction(
  tx: LegacyTemplateTransaction,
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
  actor: EmailTemplateRevisionActor = SYSTEM_ACTOR,
): Promise<EmailTemplateView> {
  const template = validateEmailTemplateInput(input);
  return legacyView(
    await saveEmailOnboardingTemplate(
      organizationId,
      step,
      template,
      expectedRevision,
      actor,
    ),
  );
}

export async function resetEmailTemplate(
  organizationId: number,
  step: Step,
  expectedRevision: number,
  actor: EmailTemplateRevisionActor = SYSTEM_ACTOR,
): Promise<EmailTemplateView> {
  return legacyView(
    await resetEmailOnboardingTemplate(
      organizationId,
      step,
      expectedRevision,
      actor,
    ),
  );
}
