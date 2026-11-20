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

**Speed-change scope:** "Do not change any document content, the Usage logging
of questions, or who can access Ask." Preserve the existing documents, answer
structure, honesty rules, and labeled web/general-AI fallback.
**Why:** the user explicitly limited this work to speed and retrieval mechanics.
**How to apply:** missing coverage still uses the existing fallback, not a new
documents-only refusal. Caches must respect identity/visibility, selected team,
and referential conversation context, not just question text.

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
  it must reply with a NOT_COVERED sentinel (checked anchored at reply start)
  when the matched standards don't genuinely answer the question, which routes
  to the web fallback. Zero-[n]-citation grounded answers also fall through as
  a backup. Fallback reason is logged (no_real_match / sentinel /
  zero_citations).
- Not-found (no real match) = three-stage fallback, all clearly labeled NOT
  company policy (`aiAssisted: true`, empty company citations): (1) web-augmented
  answer via OpenAI **Responses API + `web_search` tool** — the Replit-managed
  proxy DOES support `web_search`; it returns `web_search_call` + `message`
  items, and cited pages come from `message.content[].annotations[]` of type
  `url_citation` ({url, title}). Surface those deduped as optional
  `webSources[]`. Related company chunks may be passed as background but must be
  wrapped as untrusted DATA between delimiters. (2) if web call fails/empty →
  plain general-AI chat answer (no web, no webSources). (3) if that fails →
  deterministic "ask your manager" message.
- System prompts forbid claiming it's "our policy" / inventing company-specific
  names/times/forms, and tell the user to confirm with their manager.
- Frontend banner text is conditional on `webSources` presence ("outside web
  sources" only when web was actually used).
- `aiAssisted` is an OPTIONAL field on AssistantAnswer (omitted on grounded
  answers). Frontend renders an amber "general AI guidance, not official policy"
  banner when it's true. Keep it optional so existing clients stay compatible.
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
