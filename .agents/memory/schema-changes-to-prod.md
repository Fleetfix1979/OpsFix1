---
name: Schema changes do not auto-reach production
description: How DB schema is applied in this repo and why to avoid new columns when shipping to an already-deployed app
---

# Schema changes do not auto-reach production

The repo applies DB schema with `drizzle-kit push` only (`lib/db` scripts `push` / `push-force`). There are NO migration files and NO migrate-on-boot in the api-server startup. Publishing/deploying does NOT run `drizzle-kit push` against the production DB.

**Why it matters:** If you add a column to a Drizzle table and reference it in code, dev works (after you push), but on publish the live DB is missing the column. Any query selecting that column then throws on every request — e.g. it would have broken the live "Ask the Playbook" assistant.

**How to apply:**
- Prefer data-layer solutions over new columns when a feature must ship to the already-deployed O'Bryan org. Example: attachments for knowledge articles were stored as markdown PDF links inside the existing `body` column (parsed server-side) instead of a new `attachments` jsonb column — zero migration, ships safely on publish.
- If a real schema change is unavoidable, you must also push it to the production DB explicitly (see the `database` skill, "push dev to prod"); it will not happen automatically on deploy.

**Related pattern — boot updaters:** The seed restore (`maybeRestoreObryan`) skips an already-populated prod org. To get new/updated content into the live org, add an idempotent boot updater (pattern: `applyTechStandards.ts`, `applyAbandonedVehicleDoc.ts`) wired in `index.ts` after restore, scoped by org domain `obryanautorepair.com`, that only writes when content differs (keeps ids stable for citations). This converges both a fresh restore and the populated prod org on the next boot/publish.
