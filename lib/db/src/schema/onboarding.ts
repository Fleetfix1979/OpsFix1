import {
  pgTable,
  serial,
  integer,
  text,
  jsonb,
  timestamp,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { organizationsTable } from "./organizations";

export type OnboardingQuestion = {
  id: string;
  question: string;
  // "business" = general operating question, "contingency" = edge-case / emergency
  kind: "business" | "contingency";
  // Suggested multiple-choice answers. The owner picks one (or "Other" to type
  // their own). Optional for backward compatibility with older rows.
  options?: string[];
};

export type OnboardingPosition = {
  id: string;
  title: string;
};

export const onboardingTable = pgTable("onboarding", {
  id: serial("id").primaryKey(),
  organizationId: integer("organization_id")
    .notNull()
    .unique()
    .references(() => organizationsTable.id, { onDelete: "cascade" }),
  // Current wizard step (1=basics, 2=questions+positions, 3=role questions, 4=done)
  step: integer("step").notNull().default(1),
  industry: text("industry").notNull().default(""),
  companyName: text("company_name").notNull().default(""),
  size: text("size").notNull().default(""),
  // Optional company website the owner provides so the AI can pre-fill answers.
  website: text("website").notNull().default(""),
  // Logo URL auto-detected from the company website during review.
  logoUrl: text("logo_url").notNull().default(""),
  // Generated business + contingency questions.
  questions: jsonb("questions")
    .$type<OnboardingQuestion[]>()
    .notNull()
    .default([]),
  // Answers to business/contingency questions keyed by question id.
  answers: jsonb("answers")
    .$type<Record<string, string>>()
    .notNull()
    .default({}),
  // Employee positions the company listed.
  positions: jsonb("positions")
    .$type<OnboardingPosition[]>()
    .notNull()
    .default([]),
  // Role-specific questions keyed by position id.
  roleQuestions: jsonb("role_questions")
    .$type<Record<string, OnboardingQuestion[]>>()
    .notNull()
    .default({}),
  // Answers to role-specific questions keyed by question id.
  roleAnswers: jsonb("role_answers")
    .$type<Record<string, string>>()
    .notNull()
    .default({}),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertOnboardingSchema = createInsertSchema(onboardingTable).omit({
  id: true,
  updatedAt: true,
});
export type InsertOnboarding = z.infer<typeof insertOnboardingSchema>;
export type Onboarding = typeof onboardingTable.$inferSelect;
