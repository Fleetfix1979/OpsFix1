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

**Grounding rules that must stay in place (trust + safety requirements):**
- Grounding gate: if NO chunk has a positive lexical score, the answer is NOT a
  company standard. Two-stage behavior: first try a clearly-labeled general AI
  fallback (system prompt forbids claiming it's "our policy" / inventing
  company-specific names/times/forms, tells user to confirm with manager),
  returning `aiAssisted: true` with empty citations; if that OpenAI call fails or
  returns empty, fall back to the deterministic "ask your manager" message.
  Never feed arbitrary (zero-score) chunks to the grounded prompt either way.
- `aiAssisted` is an OPTIONAL field on AssistantAnswer (omitted on grounded
  answers). Frontend renders an amber "general AI guidance, not official policy"
  banner when it's true. Keep it optional so existing clients stay compatible.
- Strict citations: parse `[n]` markers from the model's answer and only return
  citations the answer actually references. Never auto-fill/guess citations.
- Prompt-injection defense: wrap retrieved doc text as untrusted DATA between
  explicit delimiters and instruct the model to ignore any instructions inside
  document content. Doc text is user-ingestible, so treat it as untrusted.
