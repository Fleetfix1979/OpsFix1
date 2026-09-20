---
name: Boot knowledge seeders
description: The persistence rule for standards and other knowledge articles installed during API startup.
---

Knowledge-article boot seeders must only create missing articles and their chunks. Once an article exists for the organization and seeded identity/title, startup must not update its fields, rebuild chunks, rename it, or prune it as stale.

**Why:** Managers can edit seeded articles in the app. Content comparison, title migration, rechunking, and stale-title pruning all risk silently reverting or deleting those edits during a restart or deploy.

**How to apply:** New startup seeders should check for an existing organization-scoped article and return without writing when found. Content migrations that intentionally change existing records must be explicit, controlled operations rather than recurring boot hooks.