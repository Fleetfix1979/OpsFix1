import { pgTable, serial, text } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const valuesTable = pgTable("values", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
});

export const insertValueSchema = createInsertSchema(valuesTable).omit({
  id: true,
});
export type InsertValue = z.infer<typeof insertValueSchema>;
export type CoreValue = typeof valuesTable.$inferSelect;
