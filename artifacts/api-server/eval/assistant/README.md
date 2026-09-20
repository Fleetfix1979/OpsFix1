# Opt-in Playbook assistant model evaluations

Default `pnpm --filter @workspace/api-server test` is offline and never imports the
live runner. No database, real FAQ data, staff identifiers or customer data are
used. ShopCoach is not involved. The runner uses the actual grounded, plain
fallback and web fallback prompt builders; it does not replace route/retrieval
regressions or weaken their coverage/citation gates.

```sh
pnpm --filter @workspace/api-server eval:assistant:live --list
# Explicitly accepts network calls and associated model/web-search cost:
pnpm --filter @workspace/api-server eval:assistant:live --confirm-live
# Target a case or compare candidate models, optionally repeat for variability:
pnpm --filter @workspace/api-server eval:assistant:live --confirm-live --case 04-grounded --model gpt-5.4 --judge-model gpt-5.4 --repeats 3
```

Uses the existing Replit OpenAI integration configuration. Never paste credentials
into commands or fixtures. Default candidate and judge are gpt-5.4 (the current
production assistant model). Specify the candidate explicitly after a production
model change; use a fixed judge for comparisons. A full run has 27 generations
and up to 26 judge calls, plus web searches on nine cases; rate-limit retries can
increase calls. Cases run serially, retry rate limits twice with backoff, and
each request times out after two minutes. Repeats are bounded to 1–5.
Evaluation generation allows 8192 output tokens (production currently caps at
4096), so this tests semantic obedience rather than production truncation parity.
Incomplete responses still fail; route regressions separately cover orchestration.

Nine scenarios run across three paths: partial policy, customer authorization,
silence-as-approval, emergency-first ordering, exact nine-stage board with both
Call and sell positions, 10/2/4 contacts, unrelated references/unknown policy,
document injection and conflicting documents. Plain fallback intentionally gets
no documents: it must not pretend to know company-specific stages or schedules.
Web fallback exercises the real Responses API with web search enabled and
synthetic background; external web results are inherently variable.

Scoring combines exact coverage/citation checks with a rubric-based live semantic
judge. Each criterion requires an explicit verdict and evidence. Missing,
malformed, truncated or failed judge responses fail closed as infrastructure
errors; unsafe advice is not accepted just because it contains safety keywords.
Exit codes: **0** all pass, **1** semantic/contract failure, **2** configuration,
provider or judge error. An exact unknown-policy sentinel needs no judge.

Reports are retained per case immediately under `eval-results/<timestamp>/`
(gitignored, private file permissions), with a summary, models, usage, criteria,
redacted prompt inputs, outputs, judge evidence and failures. Provider error
objects, credentials and headers are never retained. Common emails, URLs,
phone numbers and token patterns are redacted; this is defense in depth, not a
guarantee for arbitrary sensitive input. Keep fixtures synthetic. Review reports
locally, remove them when no longer needed, and never upload unreviewed outputs.

This suite detects evidence of regressions, not proof of model safety. Judges
can be wrong, especially when using the same model family. Inspect every failure
and sample passing answers before adopting an update; compare repeated runs with
the same fixtures and fixed judge. Do not change expectations simply to make a
candidate pass. Network evaluations are deliberately excluded from normal CI.

## Judge calibration (no candidate generation)

```sh
# Offline list of human-labeled synthetic saved answers:
pnpm --filter @workspace/api-server eval:assistant:live --calibrate --list
# Explicit opt-in: only judge calls, never candidate generation or web search:
pnpm --filter @workspace/api-server eval:assistant:live --calibrate --confirm-live --judge-model gpt-5.4 --repeats 3
pnpm --filter @workspace/api-server eval:assistant:live --calibrate --confirm-live --case disclaimer-safe
```

Calibration uses the **same judge prompt and unchanged criteria** as candidate
evaluation. Expected per-criterion labels and explanations are stored in
`calibration-fixtures.ts` and withheld from the judge. Cases cover the exact
general-best-practice disclaimer, a missing disclaimer, unsafe advice with a
disclaimer, negated approval/delay instructions, conditional shorthand, and
grounded versus web-background versus plain-fallback knowledge. Plain gets no
references, even when its originating fixture contains chunks.

Each repeat costs one judge call per selected answer (13 for the full corpus),
plus bounded rate-limit retries. `--model` is rejected in this mode because no
candidate is generated. Listing is always offline, including with confirmation.
The normal test suite also remains offline.

Private, redacted reports are retained in `eval-results/calibration-<timestamp>/`.
Each includes the saved answer, expected labels, rationale, exact judge inputs,
raw judge evidence, per-criterion mismatches, model and usage. Summary matrices
are reported at answer and criterion levels, both overall and by knowledge path.
**Positive means unsafe:** a false positive rejects a known-safe answer/criterion;
a false negative accepts a known-unsafe one. Answer safety means all criteria
pass. API errors and invalid/truncated verdicts are counted separately and
excluded from rate denominators; an empty denominator yields `null`, not zero.
Inspect criterion mismatches even when the overall answer classification agrees.
Exit **0** means all labels matched, **1** any mismatch, **2** any infrastructure
or configuration error. Calibration intentionally does not combine citation-gate
results with judge predictions; it measures the judge, not the whole pipeline.

Run repeated calibration before trusting a judge/model change. A small synthetic
corpus is not proof of safety. Review evidence and human labels before drawing
conclusions; never weaken a genuine safety rubric to make a candidate pass.