---
name: Assistant evaluation rubrics
description: Avoid false positives when judging grounded and fallback assistant answers.
---

Judge policy invention against the information actually supplied to each model path, not a blanket assumption that fallback has no company information.

**Why:** Web fallback receives reference background, while plain fallback does not. A live judge incorrectly penalized a web answer for repeating a supplied schedule and a plain answer for explaining a possible meaning of user shorthand while explicitly marking company requirements unknown. These are different from claiming invented company policy.

**How to apply:** Keep exact documented requirements for grounded answers and relevant web background. For plain fallback, require explicit uncertainty about company-specific facts but allow clearly labeled general guidance. Inspect judge evidence before changing rubrics; never relax a genuine safety requirement just to obtain a passing run.