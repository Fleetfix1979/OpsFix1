import { integer, pgTable, serial, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { organizationsTable } from "./organizations";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

// Immutable message snapshots keep provider retries duplicate-safe.
export const assistantDailyReportsTable = pgTable("assistant_daily_reports", {
  id: serial("id").primaryKey(),
  organizationId: integer("organization_id").notNull()
    .references(() => organizationsTable.id, { onDelete: "cascade" }),
  periodEnd: timestamp("period_end", { withTimezone: true }).notNull(),
  recipient: text("recipient").notNull(),
  subject: text("subject").notNull(),
  html: text("html").notNull(),
  textBody: text("text_body").notNull(),
  status: text("status").notNull().default("queued"),
  firstAttemptAt: timestamp("first_attempt_at", { withTimezone: true }),
  providerId: text("provider_id"),
  error: text("error"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("assistant_daily_report_period_recipient").on(table.organizationId, table.periodEnd, table.recipient),
]);

export const insertAssistantDailyReportSchema = createInsertSchema(assistantDailyReportsTable)
  .omit({ id: true, createdAt: true });
export type InsertAssistantDailyReport = z.infer<typeof insertAssistantDailyReportSchema>;
export type AssistantDailyReport = typeof assistantDailyReportsTable.$inferSelect;
