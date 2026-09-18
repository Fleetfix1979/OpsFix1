---
name: Playbook assistant RAG approach
description: Why the "Ask the Playbook" assistant uses lexical retrieval (not embeddings) and how grounding/citations are enforced.
---

# Grounded assistant over company docs

The Replit-managed OpenAI integration proxy does NOT expose an embeddings
endpoint. So retrieval-augmented features cannot use vector search.

**Decision:** retrieve with lexical term-overlap scoring over the knowledge
chunk table (heading match weighted higher than body, group-key match boosted),
take the top-scoring chunks, and feed them to the chat model with a strict
grounding system prompt.

**Why:** embeddings are unavailable on the integration; the doc corpus is small
(single-shop playbooks), so lexical recall is good enough.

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

**Grounding rules that must stay in place (trust + safety requirements):**
- Grounding gate is based on `termScore` (source-text overlap, including narrow
  operational-concept expansion against titles/headings/content),
  NOT the ranking `score` — role/company-wide boosts add to `score` for ranking
  but must never make an unmatched question look "found". `hasRealMatch =
  some(termScore > 0)`.
- Lexical overlap alone is NOT coverage: common words ("email", "send") appear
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
