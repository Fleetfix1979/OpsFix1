import { pgTable, serial, text, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { organizationsTable } from "./organizations";

export const meetingsTable = pgTable("meetings", {
  id: serial("id").primaryKey(),
  organizationId: integer("organization_id")
    .notNull()
    .references(() => organizationsTable.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  cadence: text("cadence").notNull(),
  agenda: text("agenda").notNull().default(""),
  owner: text("owner").notNull(),
  nextDate: text("next_date"),
  groupKey: text("group_key"),
});

export const insertMeetingSchema = createInsertSchema(meetingsTable).omit({
  id: true,
});
export type InsertMeeting = z.infer<typeof insertMeetingSchema>;
export type Meeting = typeof meetingsTable.$inferSelect;
