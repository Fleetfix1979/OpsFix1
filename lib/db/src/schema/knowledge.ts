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

export const knowledgeIllustrationsTable = pgTable("knowledge_illustrations", {
  id: serial("id").primaryKey(),
  organizationId: integer("organization_id")
    .notNull()
    .references(() => organizationsTable.id, { onDelete: "cascade" }),
  question: text("question").notNull().default(""),
  prompt: text("prompt").notNull().default(""),
  description: text("description").notNull().default(""),
  objectPath: text("object_path").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertKnowledgeIllustrationSchema = createInsertSchema(
  knowledgeIllustrationsTable,
).omit({ id: true, createdAt: true });
export type InsertKnowledgeIllustration = z.infer<
  typeof insertKnowledgeIllustrationSchema
>;
export type KnowledgeIllustration =
  typeof knowledgeIllustrationsTable.$inferSelect;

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
