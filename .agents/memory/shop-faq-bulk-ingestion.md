---
name: Shop-floor FAQ bulk ingestion
description: How large pasted Q&A knowledge dumps get into the assistant's knowledge base via a generator + boot updater.
---

When the user pastes many plain-text Q&A batches ("add these to the database" for the
"Ask the Playbook" assistant), do NOT hand-transcribe them into a TS file.

**Pipeline:**
- Source files land in `attached_assets/Pasted-*.txt` (complete on disk even when the chat view truncates them).
- A dev-only generator parses them (emoji/plain section headers → article titles; `Question:`/`Answer:` pairs, handles single-line files; dedupes within a section) and emits a committed TS data module.
- One idempotent boot updater ingests that data: one knowledge article per section, one knowledge chunk per Q&A with **heading = question, content = answer** (the lexical RAG weights heading term overlap highest, so question-as-heading is correct). `source="FAQ"`, `groupKey=null` (company-wide), org-scoped by domain.
- Re-run flow for new batches: drop files in `attached_assets`, re-run the generator, restart `artifacts/api-server: API Server`. The updater upserts-by-title and **prunes** FAQ articles whose titles disappear, so renames/removals don't leave stale rows.

**Why:** the dumps are huge (hundreds–thousands of Q&A) and arrive in many heterogeneous-format batches; a parser reading from disk is accurate and scales, hand-transcription does not. Keep this as the single ingestion path.
