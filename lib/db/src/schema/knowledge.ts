import { pgTable, serial, integer, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { organizationsTable } from "./organizations";

export const knowledgeArticlesTable = pgTable("knowledge_articles", {
  id: serial("id").primaryKey(),
  organizationId: integer("organization_id")
    .notNull()
    .references(() => organizationsTable.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  source: text("source").notNull().default(""),
  category: text("category").notNull().default(""),
  groupKey: text("group_key"),
  summary: text("summary").notNull().default(""),
  body: text("body").notNull().default(""),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const knowledgeChunksTable = pgTable("knowledge_chunks", {
  id: serial("id").primaryKey(),
  organizationId: integer("organization_id")
    .notNull()
    .references(() => organizationsTable.id, { onDelete: "cascade" }),
  articleId: integer("article_id").notNull(),
  heading: text("heading").notNull().default(""),
  content: text("content").notNull().default(""),
  ordinal: integer("ordinal").notNull().default(0),
});

// Log of every question asked to the playbook assistant, used for the owner
// usage report (most common questions, who is asking, unanswered gaps).
// outcome values: "grounded" (answered from company standards with citations),
// "web" (web-augmented AI answer), "general_ai" (AI answer without web),
// "dead_end" (no answer could be produced), "error" (assistant request failed).
export const assistantQueriesTable = pgTable("assistant_queries", {
  id: serial("id").primaryKey(),
  organizationId: integer("organization_id")
    .notNull()
    .references(() => organizationsTable.id, { onDelete: "cascade" }),
  userId: integer("user_id"),
  userName: text("user_name").notNull().default(""),
  question: text("question").notNull(),
  outcome: text("outcome").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertKnowledgeArticleSchema = createInsertSchema(
  knowledgeArticlesTable,
).omit({ id: true, updatedAt: true });
export type InsertKnowledgeArticle = z.infer<typeof insertKnowledgeArticleSchema>;
export type KnowledgeArticle = typeof knowledgeArticlesTable.$inferSelect;

export const insertKnowledgeChunkSchema = createInsertSchema(
  knowledgeChunksTable,
).omit({ id: true });
export type InsertKnowledgeChunk = z.infer<typeof insertKnowledgeChunkSchema>;
export type KnowledgeChunk = typeof knowledgeChunksTable.$inferSelect;

export const insertAssistantQuerySchema = createInsertSchema(
  assistantQueriesTable,
).omit({ id: true, createdAt: true });
export type InsertAssistantQuery = z.infer<typeof insertAssistantQuerySchema>;
export type AssistantQuery = typeof assistantQueriesTable.$inferSelect;
