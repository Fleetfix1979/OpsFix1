import { pgTable, serial, text, jsonb, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { organizationsTable } from "./organizations";

export type Kpi = { name: string; target: string };

export const rolesTable = pgTable("roles", {
  id: serial("id").primaryKey(),
  organizationId: integer("organization_id")
    .notNull()
    .references(() => organizationsTable.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  holder: text("holder").notNull(),
  department: text("department").notNull(),
  reportsTo: text("reports_to"),
  responsibilities: text("responsibilities").notNull().default(""),
  kpis: jsonb("kpis").$type<Kpi[]>().notNull().default([]),
  groupKey: text("group_key"),
});

export const insertRoleSchema = createInsertSchema(rolesTable).omit({
  id: true,
});
export type InsertRole = z.infer<typeof insertRoleSchema>;
export type Role = typeof rolesTable.$inferSelect;
