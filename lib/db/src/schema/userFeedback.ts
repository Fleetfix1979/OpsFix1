import { pgTable, serial, integer, text, timestamp, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { organizationsTable, usersTable } from "./organizations";

export const userFeedbackTable = pgTable("user_feedback", {
  id: serial("id").primaryKey(),
  organizationId: integer("organization_id").notNull()
    .references(() => organizationsTable.id, { onDelete: "cascade" }),
  userId: integer("user_id").references(() => usersTable.id, { onDelete: "set null" }),
  username: text("username").notNull(),
  role: text("role").notNull(),
  groupKey: text("group_key"),
  page: text("page").notNull(),
  category: text("category").$type<"bug" | "idea" | "playbook" | "other" | null>(),
  text: text("text").notNull(),
  status: text("status").$type<"new" | "reviewed" | "resolved">().notNull().default("new"),
  reviewedBy: integer("reviewed_by").references(() => usersTable.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index("user_feedback_company_created").on(table.organizationId, table.createdAt, table.id)]);

export const insertUserFeedbackSchema = createInsertSchema(userFeedbackTable)
  .omit({ id: true, createdAt: true, updatedAt: true });
export type InsertUserFeedback = z.infer<typeof insertUserFeedbackSchema>;
export type UserFeedback = typeof userFeedbackTable.$inferSelect;
