import { pgTable, serial, text } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const companyTable = pgTable("company", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  mission: text("mission").notNull().default(""),
  vision: text("vision").notNull().default(""),
  targetMarket: text("target_market").notNull().default(""),
});

export const insertCompanySchema = createInsertSchema(companyTable).omit({
  id: true,
});
export type InsertCompany = z.infer<typeof insertCompanySchema>;
export type Company = typeof companyTable.$inferSelect;
