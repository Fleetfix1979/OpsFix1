import { sql } from "drizzle-orm";
import { pgTable, serial, integer, text, index, uniqueIndex, customType } from "drizzle-orm/pg-core";
import { knowledgeArticlesTable } from "./knowledge";
import { organizationsTable } from "./organizations";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

const tsvector = customType<{ data: string }>({ dataType: () => "tsvector" });

/** Disposable search projections, separate from authored articles and chunks. */
export const knowledgeSearchUnitsTable = pgTable("knowledge_search_units", {
  id: serial("id").primaryKey(),
  organizationId: integer("organization_id").notNull().references(() => organizationsTable.id, { onDelete: "cascade" }),
  articleId: integer("article_id").notNull().references(() => knowledgeArticlesTable.id, { onDelete: "cascade" }),
  ordinal: integer("ordinal").notNull(),
  fingerprint: text("fingerprint").notNull(),
  heading: text("heading").notNull().default(""),
  content: text("content").notNull(),
  searchVector: tsvector("search_vector").generatedAlwaysAs(sql`(
    setweight(to_tsvector('english', heading), 'A') ||
    setweight(to_tsvector('english', content), 'C')
  )`),
  headingVector: tsvector("heading_vector").generatedAlwaysAs(sql`to_tsvector('english', heading)`),
  searchText: text("search_text").generatedAlwaysAs(sql`lower(heading || ' ' || content)`),
}, t => [
  uniqueIndex("knowledge_unit_article_ord_idx").on(t.organizationId, t.articleId, t.ordinal),
  index("knowledge_unit_fts_idx").using("gin", t.searchVector),
  index("knowledge_unit_heading_idx").using("gin", t.headingVector),
  index("knowledge_unit_trgm_idx").using("gin", t.searchText.op("gin_trgm_ops")),
]);

export const insertKnowledgeSearchUnitSchema = createInsertSchema(knowledgeSearchUnitsTable)
  .omit({ id: true });
export type InsertKnowledgeSearchUnit = z.infer<typeof insertKnowledgeSearchUnitSchema>;
export type KnowledgeSearchUnit = typeof knowledgeSearchUnitsTable.$inferSelect;
