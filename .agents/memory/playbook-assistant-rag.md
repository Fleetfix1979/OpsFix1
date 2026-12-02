---
name: Playbook assistant RAG approach
description: Retrieval-provider constraints, the speed-change boundaries, and grounding/citation safety requirements.
---

# Grounded assistant over company docs

The configured Replit-managed OpenAI integration does not expose embeddings.
The user explicitly authorized Postgres full-text plus trigram retrieval instead
of blocking the speed change on a new embeddings provider.

**Why:** the user wants indexed retrieval without another credentials pause.
**How to apply:** recheck supported provider capabilities before future changes;
do not try undocumented embeddings endpoints or replace the existing database.

**Ask is Playbook-only:** never use web/external-source or general-AI fallback.
Insufficient coverage returns “Not in your Playbook” with one line saying
the question was logged for the owner and directing staff to George through
Help or their manager. Persist the miss before claiming it was logged.
**Why:** the user superseded the old fallback requirement after live retrieval
misses produced invented industry figures despite existing company standards.
**How to apply:** keep article content untouched; rank derived sections/Q&A
headings alongside whole entries. Misses are never answer-cache entries.
Caches must respect identity/visibility, team, and referential context.

**Broad workflow recall:** use narrowly recognized operational concepts, not
an unconditional fallback to the workflow article, when everyday phrasing
misses the documented vocabulary.
**Why:** a vague "boss away / get the ship going" question can rank unrelated
FAQ passages above the complete workflow even though every needed procedure
is already ingested. More permissive grounding would conceal that retrieval
failure and risk fabricated policy.
**How to apply:** evaluate recall against the full FAQ corpus with distractors,
keep expansion downstream of tenant/role filtering, and retain the model's
coverage decision and citation gate. Prompt-contract tests are not proof of
live model obedience.

**Spelling and body search:** Knowledge and Ask share corrections derived only
from articles the requester can read. Never use a correction to rewrite the
submitted question for generation or grounding.
**Why:** A nearest edit can select the wrong policy: `carrier` is closer to
`currier`, but repeated “courier fee” phrases identify the pricing intent.
Hyphenated identifiers can also look like several unrelated misspellings.
**How to apply:** Preserve original search terms, use corpus context to resolve
ambiguity, and keep numeric and compound identifiers out of automatic rewriting.
Knowledge previously filtered summary cards in the browser; body and numeric
queries belong on the existing database index, not on client metadata. When
checking examples against dev, match articles by title: their IDs can differ
from production. Verify production IDs with unchanged copies in a disposable DB.

**Fast-tier reasoning tradeoff:** minimum reasoning can falsely reject an
explicitly covered approval question and route it to web guidance. Live checks
recovered the cited answer with a small reasoning budget.
**Why:** speed alone is not success if the model stops using relevant standards.
**How to apply:** preserve the citation/coverage gates and validate contextual
and approval/safety questions live before reducing reasoning again. Do not
promise every first token within two seconds, especially on web fallback.

**Grounding rules that must stay in place (trust + safety requirements):**
- Ranking boosts for role/company-wide sources must never make an otherwise
  unmatched question look "found". Require source-text matches before allowing
  grounding, and apply access restrictions before ranking.
- Retrieval overlap alone is NOT coverage: common words ("email", "send") appear
  in many unrelated chunks, so the grounded model itself is the second gate —
  may reply with a NOT_COVERED sentinel (checked anchored at reply start)
  for genuinely insufficient coverage. Strong heading/intent matches are
  binding: retry against the selected source, then serve its verbatim cited
  excerpt if generation fails or rejects it. Never let a strong match become
  a miss or an uncited answer. Keep the Playbook badge and citation visible.
- Insufficient coverage without a strong match is a logged Playbook miss,
  never a web/general-AI answer. Preserve retrieval evidence and timing logs.
- New search indexes must be separate derived projections; do not rewrite
  authored articles or existing chunks to backfill section boundaries.
- Normalize body-frequency rank so long repetitive documents cannot outweigh
  an exact authorized title/section-heading match.
- Attachments (deterministic, not model-generated): parsed from CITED article
  bodies via markdown links — PDFs (`[name](x.pdf)`) render as downloads,
  images (`![alt](x.png)` etc.) render inline as figures. Files live in the web
  app's `public/` dir (forms/, diagrams/) and the frontend prefixes
  `BASE_URL`; keep paths relative in article bodies. This is how the assistant
  "supplies an image" with an answer — put the image in the article body, never
  rely on the model to emit it.
- Strict citations: parse `[n]` markers from the model's answer and only return
  citations the answer actually references. Never auto-fill/guess citations.
- Prompt-injection defense: wrap retrieved doc text as untrusted DATA between
  explicit delimiters and instruct the model to ignore any instructions inside
  document content. Doc text is user-ingestible, so treat it as untrusted.
