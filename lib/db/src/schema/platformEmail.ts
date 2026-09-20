import { pgTable, serial, integer, text, boolean, timestamp, jsonb, uniqueIndex } from "drizzle-orm/pg-core";

export const platformEmailSettingsTable = pgTable("platform_email_settings", {
  id: integer("id").primaryKey(),
  weeklyEnabled: boolean("weekly_enabled").notNull().default(false),
  weekday: integer("weekday").notNull().default(1),
  hour: integer("hour").notNull().default(9),
  timeZone: text("time_zone").notNull().default("America/Chicago"),
  seeded: boolean("seeded").notNull().default(false),
  webhookId: text("webhook_id"),
  webhookSecret: text("webhook_secret"),
});
export const platformEmailTipsTable = pgTable("platform_email_tips", {
  id: serial("id").primaryKey(), subject: text("subject").notNull(), body: text("body").notNull(),
  sortOrder: integer("sort_order").notNull().default(0), enabled: boolean("enabled").notNull().default(true),
});
export const platformEmailAnnouncementsTable = pgTable("platform_email_announcements", {
  id: serial("id").primaryKey(), subject: text("subject").notNull(), body: text("body").notNull(),
  status: text("status").notNull().default("draft"),
  scheduledAt: timestamp("scheduled_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
export const platformEmailRecipientsTable = pgTable("platform_email_recipients", {
  id: serial("id").primaryKey(), email: text("email").notNull().unique(),
  token: text("token").notNull().unique(),
  weeklyTips: boolean("weekly_tips").notNull().default(true),
  announcements: boolean("announcements").notNull().default(true),
  suppressed: boolean("suppressed").notNull().default(false),
});
export const platformEmailJobsTable = pgTable("platform_email_jobs", {
  id: serial("id").primaryKey(),
  recipientId: integer("recipient_id").notNull().references(() => platformEmailRecipientsTable.id),
  kind: text("kind").notNull(),
  announcementId: integer("announcement_id").references(() => platformEmailAnnouncementsTable.id),
  sequence: integer("sequence").notNull().default(0),
  key: text("key").notNull().unique(),
  payload: jsonb("payload").notNull(),
  scheduledAt: timestamp("scheduled_at", { withTimezone: true }).notNull(),
  status: text("status").notNull().default("queued"),
  providerId: text("provider_id"),
  cancelIntent: boolean("cancel_intent").notNull().default(false),
  firstAttempt: timestamp("first_attempt", { withTimezone: true }),
  leaseUntil: timestamp("lease_until", { withTimezone: true }),
  nextAttempt: timestamp("next_attempt", { withTimezone: true }).notNull().defaultNow(),
  attempts: integer("attempts").notNull().default(0),
  error: text("error"),
  acceptance: text("acceptance").notNull().default("unknown"),
  reconciliation: text("reconciliation").notNull().default("not_checked"),
  reconciledAt: timestamp("reconciled_at", { withTimezone: true }),
}, (t) => [uniqueIndex("platform_email_provider_id_unique").on(t.providerId)]);
export const platformEmailRecoveryAuditTable = pgTable("platform_email_recovery_audit", {
  id: serial("id").primaryKey(),
  jobId: integer("job_id").notNull().references(() => platformEmailJobsTable.id),
  actorId: text("actor_id").notNull(),
  action: text("action").notNull(),
  outcome: text("outcome").notNull(),
  confirmed: boolean("confirmed").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
export const platformEmailEventsTable = pgTable("platform_email_events", {
  id: text("id").primaryKey(),
  receivedAt: timestamp("received_at", { withTimezone: true }).notNull().defaultNow(),
});