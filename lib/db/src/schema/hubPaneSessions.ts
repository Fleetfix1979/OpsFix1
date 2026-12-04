import { pgTable, text, timestamp } from "drizzle-orm/pg-core";

/**
 * Server-side Hub pane sessions (ShopCoach/HireFix pattern). The browser
 * holds a random 32-byte token in a partitioned cookie; only its SHA-256
 * hash is stored here. A row authenticates the Hub-verified Clerk identity
 * it was minted for until it expires or is revoked — Clerk's own session
 * cookie cannot survive in the cross-site Hub pane, this one can.
 */
export const hubPaneSessionsTable = pgTable("hub_pane_sessions", {
  tokenHash: text("token_hash").primaryKey(),
  clerkUserId: text("clerk_user_id").notNull(),
  email: text("email").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  expiresAt: timestamp("expires_at").notNull(),
  revokedAt: timestamp("revoked_at"),
});
