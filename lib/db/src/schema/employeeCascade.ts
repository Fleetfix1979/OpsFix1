import {
  pgTable,
  serial,
  integer,
  text,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";
import { organizationsTable, usersTable } from "./organizations";

/**
 * OpsFix Direction #3 — employee offboarding cascade (Hub #65 app side).
 *
 * Feature-scoped record of a cascade deactivation: the exact prior
 * role/group and the prior membership id. This is what makes
 * POST /bot/employees/deactivate idempotent (a repeat call returns the
 * same recorded prior_role) and reactivate exact (restores the recorded
 * role/group, never a default). The membership_removals tombstone is
 * still written alongside it so tenancy cannot silently re-provision a
 * terminated employee; reactivate clears both.
 *
 * New table rather than new columns on membership_removals, per this
 * repo's schema guidance (feature-scoped, lower publish risk). Schema
 * reaches production via the Publish flow diff — ship with the code in
 * one republish.
 */
export const employeeCascadeRemovalsTable = pgTable(
  "employee_cascade_removals",
  {
    id: serial("id").primaryKey(),
    organizationId: integer("organization_id")
      .notNull()
      .references(() => organizationsTable.id, { onDelete: "cascade" }),
    userId: integer("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    // "owner" | "member" at removal time.
    priorRole: text("prior_role").notNull(),
    // Optional role group at removal time, null when none.
    priorGroupKey: text("prior_group_key"),
    // memberships.id that was removed; the Hub's record_id.
    priorMembershipId: integer("prior_membership_id").notNull(),
    removedAt: timestamp("removed_at").notNull().defaultNow(),
  },
  (table) => [
    unique().on(table.organizationId, table.userId),
    unique().on(table.priorMembershipId),
  ],
);

export type EmployeeCascadeRemoval =
  typeof employeeCascadeRemovalsTable.$inferSelect;
