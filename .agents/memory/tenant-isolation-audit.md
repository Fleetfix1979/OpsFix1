---
name: tenant-isolation-audit
description: Where cross-tenant leaks hide in this Business OS multi-tenant conversion — the non-CRUD paths that bypass org scoping.
---

# Tenant isolation: the easy-to-miss paths

Every tenant table carries a notNull `organizationId` FK (cascade). Standard CRUD routes filter/scope correctly, but the dangerous spots are the paths that don't look like CRUD:

- **RAG / assistant retrieval** — the knowledge lexical-retrieval query in the assistant route must filter BOTH `knowledge_chunks.organization_id` (WHERE) AND `knowledge_articles.organization_id` (in the join's `and(...)`), using `getOrg(req).organizationId`. It's easy to forget because it reads via a join, not a simple `findMany`.
- **Seed/ingest scripts** — destructive `db.delete(table)` with NO where clause wipes ALL orgs. Ingest must resolve the O'Bryan org first, then scope deletes with `where(eq(table.organizationId, orgId))` and tag every insert with `organizationId`.
- **Object-storage serve routes** — serving a stored file by its path is NOT authorization. Mount the serve route AFTER `requireAuthAndOrg` and verify the object belongs to the caller's org via its owning table (e.g. `knowledge_illustrations.object_path` + `organization_id`) before streaming; 404 on mismatch. Opaque/unguessable paths are not a security boundary. Use `Cache-Control: private`. Web `<img>` tags authenticate fine because web auth is the Clerk `__session` cookie (same-origin); the bearer-token getter is Expo-only.

**Why:** an architect review caught all three — the assistant let any tenant ground answers on another tenant's corpus, ingest's unscoped deletes could wipe every org's knowledge, and a public object-serve route streamed any tenant's illustration by path.

**How to apply:** when adding any new query that crosses the knowledge tables or any maintenance/seed script, scope by org explicitly. Don't assume `requireAuthAndOrg` mounting is enough — the middleware sets context but the query must still use it.

## Regression-test boundary
Rule: tenant isolation tests should use two real organizations, make HTTP requests as one organization, and verify the other organization's rows both stay invisible and remain unchanged after read, update, and delete attempts. Mutations should carry `organizationId` in their final SQL predicate even after an earlier scoped lookup.
**Why:** route tests that only check response status can miss a write that succeeds against the wrong row, and relying on a prior lookup weakens defense in depth during later refactors.
**How to apply:** for every new tenant-owned route family, add its list/detail/mutation paths to the shared two-organization database-backed suite and re-read the foreign rows after attempted mutations.

## Role-group scoping (knowledge visibility)
Rule: knowledge visibility is scoped server-side by the shared `knowledgeScopeFilter` helper (routes/knowledge.ts) — owners see all; members see company-wide + their membership `group_key`. It must be applied to BOTH knowledge list/detail AND the assistant RAG chunk join.
**Why:** groupKey badges alone were presentational; any new query that reads knowledge_articles without the filter re-leaks management-only logins to technicians.
**How to apply:** any new endpoint or retrieval query over knowledge articles/chunks must AND in `knowledgeScopeFilter(ctx)`.
