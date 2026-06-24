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

## Reproducible seed: split ownership

The O'Bryan seed is split across two scripts. The structured-data seeder owns the
`playbooks` rows; the knowledge-base ingester owns `knowledge_articles` +
`knowledge_chunks` and **fully wipes the org's knowledge base on every run** before
rebuilding it. Consequence: any playbook-derived knowledge (and its back-link) must
be (re)created by the ingester, not the structured seeder — otherwise the wipe
clobbers it.

**Rule:** Before the ingester deletes the org's articles/chunks, first null every
`playbooks.knowledge_article_id` for that org, so the wipe never leaves playbooks
pointing at deleted articles. Re-link after the new articles are created.

**Why:** A rerun otherwise leaves dangling links on any playbook that had a
knowledge link set (e.g. one created through the app UI), which the app's
re-ingest/cleanup-on-edit logic then trusts.

## Playbook videos must ride inside the article body

A playbook's `videoUrl` is a separate column; the assistant/knowledge view only
ever sees `knowledge_articles.body`. So to make a cited source actually show its
video, `playbookBody()` appends the video as a markdown link (`[Watch the video
guide](url)`) and `ingestPlaybook` must be passed `videoUrl`. The knowledge
detail page renders recognized video links (YouTube/Vimeo/direct file) as an
embedded player via a shared `VideoEmbed` component (span-wrapped so it is valid
inside a markdown `<p>`). Use embed/player URLs, never the raw watch URL.

**Why:** the column alone is invisible to the assistant; older playbooks were
mirrored before videos flowed into the body (or weren't mirrored at all). A
guarded, idempotent boot updater re-ingests org playbooks whose article is
missing or whose body lacks the video link — same pattern as the other
`maybeApply*` updaters, since schema/data changes don't auto-reach prod.

