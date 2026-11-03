---
name: Schema changes and the production database
description: How dev schema changes reach (or fail to reach) the production DB in this repo.
---

# Schema changes reach production via the Publish flow

Dev schema is applied with `drizzle-kit push` (`lib/db` scripts `push` / `push-force`).
There are NO migration files and NO migrate-on-boot in the api-server.

**Production:** per the `database` skill, Replit's Publish flow diffs the dev schema
against prod when the user clicks Publish, asks the user to resolve renames, and applies
the diff. The agent must NOT write migration scripts, startup DDL, or otherwise touch the
prod schema. So after a schema change: push to dev, then tell the user the change goes
live when they republish.

**Why it matters:** code referencing a new column deployed BEFORE a republish-applied
schema diff would break the live app. Ship schema + code together via one republish.

**How to apply:**
- Still prefer data-layer solutions over new columns when practical (e.g. attachments
  stored as markdown links inside the existing `body` column — zero migration risk).
- New tables are lower-risk than altering hot tables: reads/writes to a new table are
  feature-scoped, and fire-and-forget writers should swallow errors so an un-migrated
  environment never breaks existing features.

**Related pattern — boot updaters:** to get new/updated CONTENT (not schema) into the
live org, add an idempotent boot updater (pattern: `applyTechStandards.ts`) wired in
`index.ts` after restore, scoped by org domain, writing only when content differs.

## Non-interactive development schema pushes

Do not trust the exit code alone when Drizzle encounters an interactive schema prompt.

**Why:** In this workspace a push printed “Interactive prompts require a TTY” while returning success, so a chained test command ran even though the new table was absent. The prompt offered to truncate an existing onboarding table.

**How to apply:** Inspect push output and confirm the intended schema exists. Never force a truncation to unblock an additive feature; use a reviewed additive development-only schema change when unrelated prompts block the normal push.

## PostgreSQL extension prerequisite

Publish does not automatically install PostgreSQL extensions. Extension-dependent
indexes require the extension to be enabled in the production database first.

**Why:** official documentation excludes extensions from schema synchronization;
the assistant search work found pg_trgm installed in development but absent in
production. Publishing the expression indexes alone is insufficient.

**How to apply:** check extension existence read-only in each target. Explain
the production SQL-console prerequisite to the user; do not add startup or
deploy-time DDL or bypass the production write restriction.

## Search expressions and Publish introspection

Prefer generated search columns with plain-column indexes over complex expression
indexes when the Publish-generated diff cannot round-trip their definitions.

**Why:** PostgreSQL accepted the weighted full-text and concatenated trigram
expression indexes, but a freshly recomputed Publish diff truncated both
expressions, including a quoted `char` cast. Valid development DDL alone did not
establish that the publish-time SQL was valid.

**How to apply:** compare catalog definitions with the actual Publish diff.
After changing representation, validate the exact regenerated statements in an
isolated database, including extension prerequisites, and preserve the original
ranking expressions and document data. Do not patch deploy-time SQL or migrate
production directly.
