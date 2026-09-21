import {
  pgTable,
  serial,
  integer,
  boolean,
  index,
  text,
  timestamp,
  unique,
  check,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { organizationsTable, usersTable } from "./organizations";

/**
 * Per-organization template state. Rows are retained for defaults so revision
 * numbers remain monotonic across reset/save cycles.
 */
export const emailOnboardingTemplatesTable = pgTable(
  "email_onboarding_templates",
  {
    id: serial("id").primaryKey(),
    organizationId: integer("organization_id")
      .notNull()
      .references(() => organizationsTable.id, { onDelete: "cascade" }),
    step: text("step").notNull(),
    subject: text("subject").notNull(),
    body: text("body").notNull(),
    revision: integer("revision").notNull().default(0),
    isCustom: boolean("is_custom").notNull().default(true),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at")
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique().on(table.organizationId, table.step),
    check(
      "email_onboarding_templates_revision_nonnegative",
      sql`${table.revision} >= 0`,
    ),
  ],
);

/**
 * Immutable tenant-scoped snapshots of onboarding template mutations.
 */
export const emailOnboardingTemplateRevisionsTable = pgTable(
  "email_onboarding_template_revisions",
  {
    id: serial("id").primaryKey(),
    organizationId: integer("organization_id")
      .notNull()
      .references(() => organizationsTable.id, { onDelete: "cascade" }),
    step: text("step").notNull(),
    subject: text("subject").notNull(),
    body: text("body").notNull(),
    action: text("action").notNull(),
    actorUserId: integer("actor_user_id").references(() => usersTable.id, {
      onDelete: "set null",
    }),
    actorName: text("actor_name").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    index("email_onboarding_template_revisions_org_step_id_idx").on(
      table.organizationId,
      table.step,
      table.id,
    ),
    index(
      "email_onboarding_template_revisions_org_step_created_at_id_idx",
    ).on(table.organizationId, table.step, table.createdAt, table.id),
  ],
);

export const insertEmailOnboardingTemplateSchema = createInsertSchema(
  emailOnboardingTemplatesTable,
).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertEmailOnboardingTemplate = z.infer<
  typeof insertEmailOnboardingTemplateSchema
>;
export type EmailOnboardingTemplate =
  typeof emailOnboardingTemplatesTable.$inferSelect;
export type EmailOnboardingTemplateRevision =
  typeof emailOnboardingTemplateRevisionsTable.$inferSelect;