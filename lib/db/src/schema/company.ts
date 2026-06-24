import { pgTable, serial, text, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { organizationsTable } from "./organizations";

export const companyTable = pgTable("company", {
  id: serial("id").primaryKey(),
  organizationId: integer("organization_id")
    .notNull()
    .references(() => organizationsTable.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  mission: text("mission").notNull().default(""),
  vision: text("vision").notNull().default(""),
  targetMarket: text("target_market").notNull().default(""),
  // Logo shown in the command-center wheel. Either an absolute URL grabbed from
  // the company website during onboarding, or an uploaded object path.
  logoUrl: text("logo_url").notNull().default(""),
});

export const insertCompanySchema = createInsertSchema(companyTable).omit({
  id: true,
});
export type InsertCompany = z.infer<typeof insertCompanySchema>;
export type Company = typeof companyTable.$inferSelect;
