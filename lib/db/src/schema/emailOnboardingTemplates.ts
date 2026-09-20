import {
  pgTable,
  serial,
  integer,
  boolean,
  text,
  timestamp,
  unique,
  check,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { organizationsTable } from "./organizations";

/**
 * Per-organization overrides for the email onboarding campaign. Missing rows
 * intentionally mean that the built-in template for that step is active.
 */
export const emailOnboardingTemplatesTable = pgTable(
  "email_onboarding_templates",
  {
    id: serial("id").primaryKey(),
    organizationId: integer("organization_id")
      .notNull()
      .references(() => organizationsTable.id, { onDelete: "cascade" }),
    step: text("step").notNull(), // welcome|day2|day7|day14|day30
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
    check("email_onboarding_templates_revision_nonnegative", sql`${table.revision} >= 0`),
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