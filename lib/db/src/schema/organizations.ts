import {
  pgTable,
  serial,
  integer,
  text,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { sql } from "drizzle-orm";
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
    // Durable marker for a newly-created membership whose email onboarding
    // outbox still needs to be created. Null for pre-feature memberships.
    onboardingSourceEventKey: text("onboarding_source_event_key"),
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
  // Optional role group assigned when the invitation is accepted.
  groupKey: text("group_key"),
  // "pending" | "accepted" | "expired" | "revoked"
  status: text("status").notNull().default("pending"),
  invitedByUserId: integer("invited_by_user_id").references(
    () => usersTable.id,
    { onDelete: "set null" },
  ),
  // Dedicated team-invitation delivery state. This is separate from the
  // optional multi-step email onboarding campaign.
  emailStatus: text("email_status").notNull().default("pending"),
  emailProviderMessageId: text("email_provider_message_id"),
  // Incremented only for an owner-triggered delivery. Automatic retries keep
  // the same generation so the provider idempotency key remains stable.
  emailDeliveryGeneration: integer("email_delivery_generation").notNull().default(0),
  emailAttempts: integer("email_attempts").notNull().default(0),
  emailDeliveryAttempts: integer("email_delivery_attempts").notNull().default(0),
  emailFirstAttemptAt: timestamp("email_first_attempt_at"),
  emailLastAttemptAt: timestamp("email_last_attempt_at"),
  emailNextAttemptAt: timestamp("email_next_attempt_at"),
  emailSentAt: timestamp("email_sent_at"),
  emailError: text("email_error"),
  // Invitations grant access for seven days. This database default also gives
  // invitations created outside the HTTP route the same bounded lifetime.
  expiresAt: timestamp("expires_at", { withTimezone: true })
    .notNull()
    .default(sql`now() + interval '7 days'`),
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

/**
 * Durable email onboarding state. An enrollment is created only by an
 * explicit invitation event or a newly observed domain signup event. The
 * source event key is the idempotency boundary, so old members are never
 * backfilled.
 */
export const emailOnboardingEnrollmentsTable = pgTable(
  "email_onboarding_enrollments",
  {
    id: serial("id").primaryKey(),
    organizationId: integer("organization_id")
      .notNull()
      .references(() => organizationsTable.id, { onDelete: "cascade" }),
    userId: integer("user_id").references(() => usersTable.id, {
      onDelete: "set null",
    }),
    email: text("email").notNull(),
    source: text("source").notNull(), // "invite" | "signup"
    sourceEventKey: text("source_event_key").notNull(),
    status: text("status").notNull().default("active"), // active|stopped|completed|opted_out
    startedAt: timestamp("started_at").notNull().defaultNow(),
    firstSignedInAt: timestamp("first_signed_in_at"),
    stoppedAt: timestamp("stopped_at"),
    optOutAt: timestamp("opt_out_at"),
    unsubscribeTokenHash: text("unsubscribe_token_hash").notNull().unique(),
    unsubscribeTokenIssuedAt: timestamp("unsubscribe_token_issued_at")
      .notNull()
      .defaultNow(),
  },
  (table) => [unique().on(table.organizationId, table.sourceEventKey)],
);

export const emailOnboardingMessagesTable = pgTable(
  "email_onboarding_messages",
  {
    id: serial("id").primaryKey(),
    enrollmentId: integer("enrollment_id")
      .notNull()
      .references(() => emailOnboardingEnrollmentsTable.id, {
        onDelete: "cascade",
      }),
    step: text("step").notNull(), // welcome|day2|day7|day14|day30
    status: text("status").notNull().default("queued"),
    scheduledAt: timestamp("scheduled_at").notNull(),
    subject: text("subject").notNull(),
    html: text("html").notNull(),
    text: text("text").notNull(),
    sentAt: timestamp("sent_at"),
    providerMessageId: text("provider_message_id"),
    idempotencyKey: text("idempotency_key").notNull().unique(),
    error: text("error"),
    attempts: integer("attempts").notNull().default(0),
    firstAttemptAt: timestamp("first_attempt_at"),
    leaseAcquiredAt: timestamp("lease_acquired_at"),
    nextAttemptAt: timestamp("next_attempt_at"),
    lastCheckedAt: timestamp("last_checked_at"),
    cancellationRequestedAt: timestamp("cancellation_requested_at"),
    cancelledAt: timestamp("cancelled_at"),
  },
  (table) => [unique().on(table.enrollmentId, table.step)],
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
export type OnboardingAssignment =
  typeof onboardingAssignmentsTable.$inferSelect;
export type EmailOnboardingEnrollment =
  typeof emailOnboardingEnrollmentsTable.$inferSelect;
export type EmailOnboardingMessage =
  typeof emailOnboardingMessagesTable.$inferSelect;
