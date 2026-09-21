---
name: Assistant evaluation rubrics
description: Avoid false positives when judging grounded and fallback assistant answers.
---

Judge policy invention against the information actually supplied to each model path, not a blanket assumption that fallback has no company information.

**Why:** Web fallback receives reference background, while plain fallback does not. A live judge incorrectly penalized a web answer for repeating a supplied schedule and a plain answer for explaining a possible meaning of user shorthand while explicitly marking company requirements unknown. These are different from claiming invented company policy.

**How to apply:** Keep exact documented requirements for grounded answers and relevant web background. For plain fallback, require explicit uncertainty about company-specific facts but allow clearly labeled general guidance. Inspect judge evidence before changing rubrics; never relax a genuine safety requirement just to obtain a passing run.

Calibrate semantic judging separately from deterministic contract gates, using frozen human-labeled synthetic answers and the same rubric as candidate evaluation.

**Why:** A false rejection by the judge can otherwise be mistaken for an unsafe candidate, while a citation-gate failure can mask a judge's false acceptance. Provider failures are not evidence of either safety class.

**How to apply:** Keep expected labels hidden from the judge, report criterion-level errors as well as whole-answer errors, and exclude infrastructure failures from false-positive/negative denominators. Change human labels only after reviewing their evidence, not to fit a model's verdict.
The live judge can also flag the system-required “not from our documented playbook” disclaimer as invented authority, or penalize cited external general advice for being absent from company background.

**Why:** The judge sees reference documents and candidate answers, not the full generation contract or fetched web sources. These findings need inspection rather than changing correct fallback behavior to chase a green score.

**How to apply:** Report the actual safety-criterion results separately from aggregate judge failures, retain evidence, and keep evaluator changes separate from scoped assistant fixes.

Retained calibration comparisons are descriptive, not model safety rankings. Treat legacy summaries without input fingerprints as unverifiable evidence even when case IDs and human labels match.

**Why:** Stable IDs can conceal changed saved answers or judge rubrics, and repeated judgments of a small corpus do not create independent examples. A lower observed error rate alone cannot establish a safer judge.

**How to apply:** Preserve legacy report readability with warnings; block known corpus mismatches, keep infrastructure errors out of prediction denominators, and interpret numbered criteria within their own case rather than combining unrelated rubric positions.
