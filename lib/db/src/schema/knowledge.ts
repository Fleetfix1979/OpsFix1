import { pgTable, serial, integer, text, timestamp, index, jsonb, boolean, customType } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { organizationsTable } from "./organizations";

const tsvector = customType<{ data: string }>({ dataType: () => "tsvector" });

export const knowledgeArticlesTable = pgTable("knowledge_articles", {
  id: serial("id").primaryKey(),
  organizationId: integer("organization_id")
    .notNull()
    .references(() => organizationsTable.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  source: text("source").notNull().default(""),
  category: text("category").notNull().default(""),
  groupKey: text("group_key"),
  approved: boolean("approved").notNull().default(false),
  summary: text("summary").notNull().default(""),
  body: text("body").notNull().default(""),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  // Stored generated columns preserve automatic save/backfill maintenance,
  // without expression indexes that the Publish introspector truncates.
  searchVector: tsvector("search_vector").generatedAlwaysAs(sql`(
    setweight(to_tsvector('english', title), 'A') ||
    setweight(to_tsvector('english', summary), 'B') ||
    setweight(to_tsvector('english', body), 'C')
  )`),
  searchText: text("search_text").generatedAlwaysAs(sql`lower(title || ' ' || summary || ' ' || body)`),
}, (t) => [
  index("knowledge_org_search_idx").on(t.organizationId),
  index("knowledge_fts_idx").using("gin", t.searchVector),
  index("knowledge_trgm_idx").using("gin", t.searchText.op("gin_trgm_ops")),
]);

export const knowledgeChunksTable = pgTable("knowledge_chunks", {
  id: serial("id").primaryKey(),
  organizationId: integer("organization_id")
    .notNull()
    .references(() => organizationsTable.id, { onDelete: "cascade" }),
  articleId: integer("article_id").notNull(),
  heading: text("heading").notNull().default(""),
  content: text("content").notNull().default(""),
  ordinal: integer("ordinal").notNull().default(0),
}, (t) => [index("knowledge_chunk_article_idx").on(t.organizationId, t.articleId)]);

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
  retrievalMs: integer("retrieval_ms"),
  generationMs: integer("generation_ms"),
  totalMs: integer("total_ms"),
  firstTextMs: integer("first_text_ms"),
  documentsRetrieved: integer("documents_retrieved"),
  cacheHit: boolean("cache_hit").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Conversation/cache keys include organization, identity/visibility and team.
// Prior answers are conversational data only, never a replacement for sources.
export type AssistantNarrowingChoice = {
  key: string;
  label: string;
  count: number;
};

export type AssistantNarrowing = {
  rootQuestion: string;
  question: string;
  choices: AssistantNarrowingChoice[];
  path: string[];
  depth: number;
  remaining: number;
};

export type AssistantTurn = {
  question: string;
  result: {
    answer: string;
    citations: { articleId: number; title: string; source: string; heading: string }[];
    attachments: { name: string; url: string }[];
    aiAssisted?: boolean;
    correctedWords?: string;
    webSources?: { title: string; url: string }[];
    narrowing?: AssistantNarrowing;
  };
};

export const assistantConversationsTable = pgTable("assistant_conversations", {
  key: text("key").primaryKey(),
  organizationId: integer("organization_id").notNull().references(() => organizationsTable.id, { onDelete: "cascade" }),
  userId: integer("user_id").notNull(),
  corpusVersion: text("corpus_version").notNull(),
  turns: jsonb("turns").$type<AssistantTurn[]>().notNull().default([]),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const assistantAnswerCacheTable = pgTable("assistant_answer_cache", {
  key: text("key").primaryKey(),
  organizationId: integer("organization_id").notNull().references(() => organizationsTable.id, { onDelete: "cascade" }),
  corpusVersion: text("corpus_version").notNull(),
  result: jsonb("result").$type<AssistantTurn["result"]>().notNull(),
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
