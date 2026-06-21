---
name: Production data restore (separate prod DB)
description: How to seed/restore curated data into the production database, which is a SEPARATE database from development.
---

# Production is a separate database from development

Replit deployments for this project use a **different** Postgres database than
the dev workspace. Data seeded in dev (e.g. the O'Bryan workspace) does NOT
appear in the published app. `executeSql` with `environment:"production"` is
READ-ONLY, so prod cannot be written from agent tools directly.

## Supported pattern to write curated data into prod

1. Export the curated rows from the dev DB into a committed JSON snapshot
   (`artifacts/api-server/src/restore/obryan-snapshot.json`). esbuild bundles
   JSON imports by default, so it ships inside `dist/index.mjs`.
2. A guarded startup hook in the api-server (`restore/restoreObryan.ts`,
   called from `index.ts` before `app.listen`) loads it.
3. Gate it behind a production-only env flag (`setEnvVars({ values:{...},
   environment:"production" })`). Dev never has the flag, so it stays dormant.
4. User must **republish** for the new server bundle + flag to take effect.

**Why:** prod started empty; the owner had signed up and been given a single
empty bootstrap org. We must not detach his login.

## Key correctness rules

- **Convert the existing bootstrap org, do NOT create a new org.** Org access is
  resolved by membership first (see `middlewares/tenancy.ts`), so the signed-in
  owner is locked to whatever org his membership points at. Converting that org
  in place (set name/domain/accessStatus `free_domain`/onboarding complete/
  trialEndsAt null) keeps him attached and lands him in the data.
- **Wrap all writes in a single `db.transaction`** so the restore is
  all-or-nothing. On failure it rolls back, leaving the org un-converted so the
  next boot retries cleanly (no partial/duplicated rows).
- **Idempotency:** skip if the org already has playbooks. Combined with the
  transaction this is safe (either fully committed → skip, or rolled back → retry).
- **FK remap on insert** (snapshot stores old ids): knowledge article id →
  `knowledge_chunks.articleId` and `playbooks.knowledgeArticleId`; project id →
  `tasks.projectId`. roles.reportsTo is a title string, no remap.
- **Conversion-target safety:** only convert when there is exactly one org with
  a null/empty domain (or an existing un-populated org with the target domain).
  After conversion the org has a domain, so the single-null-domain branch never
  fires again and future customer orgs are never clobbered.

## Updating an ALREADY-populated live org (data fix, not initial seed)

Restore skips populated orgs, and publishing never copies dev rows to prod, so
edits to existing live data need a different path: add an **idempotent boot-time
routine** (pattern: `restore/applyTechStandards.ts`, called from `index.ts`
after `maybeRestoreObryan`) **scoped to the target org by domain**, that
short-circuits when data already matches and is safe to run every boot. Mirror
every such change in THREE places: dev DB (shows in dev preview), the seed
snapshot (future fresh restores), and the boot updater (existing live org). It
lands in prod on the next Publish. Note `organizations.domain` is not unique;
resolving by domain takes the first match.
