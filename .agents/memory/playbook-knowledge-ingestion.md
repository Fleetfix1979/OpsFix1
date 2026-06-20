---
name: Playbook to assistant ingestion
description: Why authored playbooks must be mirrored into knowledge_articles/chunks to be answerable by "Ask the Playbook".
---

# Playbook → assistant ingestion

The "Ask the Playbook" assistant grounds **only** on `knowledge_chunks` (lexical RAG,
scored by keyword overlap, scoped by `organization_id`). It never reads the
`playbooks` table directly. So any content that should be answerable by the
assistant must exist as a `knowledge_articles` row + its `knowledge_chunks`.

**Rule:** When playbook content is created or changed, mirror it into the knowledge
base. Playbook CRUD (`artifacts/api-server/src/routes/playbooks.ts`) and onboarding
generation both ingest playbooks via the shared helpers in
`artifacts/api-server/src/lib/knowledgeIngest.ts`, and link the article back via
`playbooks.knowledge_article_id` (nullable) so PATCH can re-ingest and DELETE can
clean up the article + chunks.

**Why:** Originally only onboarding ingested playbooks; playbooks authored later
through the admin UI were invisible to the assistant. Capturing standard answers
"into the playbook/assistant" requires the ingest step, not just a playbooks insert.

**How to apply:** Keep ingest/remove always scoped by `organizationId` (tenant
isolation). Do playbook write + ingest in one DB transaction to avoid orphaned
articles/chunks. If you add another source of answerable content, ingest it the
same way rather than expecting the assistant to read its table.
