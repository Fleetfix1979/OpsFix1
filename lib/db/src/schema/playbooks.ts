import {
  pgTable,
  serial,
  text,
  jsonb,
  timestamp,
  integer,
  boolean,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { organizationsTable } from "./organizations";

export const playbooksTable = pgTable("playbooks", {
  id: serial("id").primaryKey(),
  organizationId: integer("organization_id")
    .notNull()
    .references(() => organizationsTable.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  category: text("category").notNull(),
  description: text("description").notNull().default(""),
  steps: jsonb("steps").$type<string[]>().notNull().default([]),
  owner: text("owner").notNull(),
  videoUrl: text("video_url"),
  groupKey: text("group_key"),
  approved: boolean("approved").notNull().default(false),
  knowledgeArticleId: integer("knowledge_article_id"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertPlaybookSchema = createInsertSchema(playbooksTable).omit({
  id: true,
  updatedAt: true,
  knowledgeArticleId: true,
});
export type InsertPlaybook = z.infer<typeof insertPlaybookSchema>;
export type Playbook = typeof playbooksTable.$inferSelect;
