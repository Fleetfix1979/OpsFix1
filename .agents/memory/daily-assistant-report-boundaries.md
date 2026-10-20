---
name: Daily assistant report boundaries
description: Noon report coverage and why fresh usage emails need a scheduled runner rather than provider pre-rendering.
---

The owner requested a daily Ask the Playbook report at noon Central. Use the previous local noon through the current local noon, with an exclusive end, and America/Chicago for daylight-saving transitions.

**Why:** A midnight-to-noon report would omit afternoon questions. Local calendar boundaries keep adjacent reports non-overlapping even on 23- and 25-hour days.

**How to apply:** Keep this coverage rule when changing report formats or scheduling. Recipient details belong in the application configuration, not memory.

Generate usage report content at delivery time in an independently scheduled job. Do not rely solely on a web-server interval or pre-schedule tomorrow's report with today's data.

**Why:** The existing autoscale site can sleep, and provider-owned email schedules freeze message content before new questions arrive.

**How to apply:** Website publishing alone does not establish the independent schedule. Distinguish tested report code from an activated production schedule, and do not claim daily delivery is active without verifying activation.
