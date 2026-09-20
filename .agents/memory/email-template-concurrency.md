---
name: Email template concurrency
description: Why reset and conflict recovery must retain revision history and draft baselines.
---

Treat reset as a versioned write, not deletion of concurrency state. Never automatically retry a conflicted draft against a newly fetched revision.

**Why:** Default → custom → default can look unchanged to an old editor while still representing another owner's intentional edits. Automatically adopting a new revision would turn conflict recovery back into silent last-write-wins.

**How to apply:** Preserve the draft's original baseline while editing. Only adopt the current revision after an explicit reload or compare-and-continue choice, and still check it atomically on the next save/reset. Retained reset state must not become a custom enrollment-content override.