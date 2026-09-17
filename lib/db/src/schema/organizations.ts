import {
  pgTable,
  serial,
  integer,
  text,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const organizationsTable = pgTable("organizations", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  // Email domain that grants automatic membership (e.g. "obryanautorepair.com").
  // Null for self-serve organizations created on signup.
  domain: text("domain"),
  // "free_domain" | "trialing" | "active" | "past_due" | "canceled"
  accessStatus: text("access_status").notNull().default("trialing"),
  // "not_started" | "in_progress" | "complete"
  onboardingStatus: text("onboarding_status").notNull().default("not_started"),
  trialEndsAt: timestamp("trial_ends_at"),
  // Stripe linkage for self-serve (non-free-domain) organizations.
  stripeCustomerId: text("stripe_customer_id"),
  stripeSubscriptionId: text("stripe_subscription_id"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const usersTable = pgTable("users", {
  id: serial("id").primaryKey(),
  clerkUserId: text("clerk_user_id").notNull().unique(),
  email: text("email").notNull(),
  name: text("name").notNull().default(""),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const membershipsTable = pgTable(
  "memberships",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    organizationId: integer("organization_id")
      .notNull()
      .references(() => organizationsTable.id, { onDelete: "cascade" }),
    // "owner" | "member"
    role: text("role").notNull().default("member"),
    // Optional role group: "leadership" | "management" | "sales" | "technicians".
    // Null means no group (sees only company-wide content unless owner).
    groupKey: text("group_key"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [unique().on(table.userId, table.organizationId)],
);

export const invitationsTable = pgTable("invitations", {
  id: serial("id").primaryKey(),
  organizationId: integer("organization_id")
    .notNull()
    .references(() => organizationsTable.id, { onDelete: "cascade" }),
  email: text("email").notNull(),
  // "owner" | "member"
  role: text("role").notNull().default("member"),
  // "pending" | "accepted"
  status: text("status").notNull().default("pending"),
  invitedByUserId: integer("invited_by_user_id").references(
    () => usersTable.id,
    { onDelete: "set null" },
  ),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/**
 * A removed membership is deliberately retained as a tombstone instead of
 * deleting the identity or organization.  Tenancy uses this table to prevent
 * a domain rule or stale invitation from silently restoring access.  An owner
 * invitation explicitly clears the tombstone before access is restored.
 */
export const membershipRemovalsTable = pgTable(
  "membership_removals",
  {
    id: serial("id").primaryKey(),
    organizationId: integer("organization_id")
      .notNull()
      .references(() => organizationsTable.id, { onDelete: "cascade" }),
    userId: integer("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    removedByUserId: integer("removed_by_user_id").references(
      () => usersTable.id,
      { onDelete: "set null" },
    ),
    removedAt: timestamp("removed_at").notNull().defaultNow(),
  },
  (table) => [unique().on(table.organizationId, table.userId)],
);

/**
 * A narrowly-scoped, one-time assignment queued by a trusted onboarding
 * updater.  This is intentionally separate from invitations: it does not
 * send mail, and it is consumed only after the matching Clerk identity has
 * authenticated and has a membership in this exact organization.
 */
export const onboardingAssignmentsTable = pgTable(
  "onboarding_assignments",
  {
    id: serial("id").primaryKey(),
    organizationId: integer("organization_id")
      .notNull()
      .references(() => organizationsTable.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    // "member" only for the current supported assignment path.
    role: text("role").notNull().default("member"),
    groupKey: text("group_key"),
    // "pending" | "consumed" | "revoked"
    status: text("status").notNull().default("pending"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    consumedAt: timestamp("consumed_at"),
  },
  (table) => [unique().on(table.organizationId, table.email)],
);

export const insertOrganizationSchema = createInsertSchema(
  organizationsTable,
).omit({ id: true, createdAt: true });
export type InsertOrganization = z.infer<typeof insertOrganizationSchema>;
export type Organization = typeof organizationsTable.$inferSelect;

export type User = typeof usersTable.$inferSelect;
export type Membership = typeof membershipsTable.$inferSelect;
export type Invitation = typeof invitationsTable.$inferSelect;
export type MembershipRemoval = typeof membershipRemovalsTable.$inferSelect;
export type OnboardingAssignment = typeof onboardingAssignmentsTable.$inferSelect;
