import { pgTable, serial, text, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { organizationsTable } from "./organizations";

export const valuesTable = pgTable("values", {
  id: serial("id").primaryKey(),
  organizationId: integer("organization_id")
    .notNull()
    .references(() => organizationsTable.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
});

export const insertValueSchema = createInsertSchema(valuesTable).omit({
  id: true,
});
export type InsertValue = z.infer<typeof insertValueSchema>;
export type CoreValue = typeof valuesTable.$inferSelect;
