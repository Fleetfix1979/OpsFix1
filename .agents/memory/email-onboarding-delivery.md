---
name: Email onboarding delivery
description: Provider scheduling and cancellation constraints observed during onboarding email work.
---
Use provider scheduling for follow-up emails rather than depending on an always-running web process.

**Why:** The app uses autoscale, which may sleep between requests. Provider-owned schedules do not require an employee to keep OpsFix open.

**How to apply:** Persist scheduling results and cancellation intent; retry scheduling failures separately rather than treating queued mail as sent.

Resend cancellation is eventually consistent immediately after scheduling. A real test returned HTTP 422 “Email is not scheduled” immediately after a successful schedule, then GET showed the future schedule and a later cancellation succeeded.

**Why:** Treating that initial 422 as a permanent no-op could leave a removed recipient's check-in scheduled.

**How to apply:** Keep cancellation intent and the provider message ID durable until cancellation is confirmed. A lost send/cancel race must retain the returned provider ID for retry. Never let a stale status refresh erase pending cancellation.

The live feedback widget can be injected by Replit rather than appearing in app source.

**Why:** Code search found no widget, while a production screenshot showed “Share your feedback” in the lower-right.

**How to apply:** Check the published page before concluding feedback is missing or building a duplicate widget; feedback may ask visitors to sign in separately.

Treat company template revisions as future-enrollment changes, even for existing messages that have not yet been sent.

**Why:** The owner-editing requirement explicitly excludes silently revising provider schedules or idempotency payloads. “Unsent” does not mean a provider has never received the payload; an ambiguous delivery attempt can already have reserved its idempotency key.

**How to apply:** Any future “apply to existing recipients” feature needs a separate explicit policy and provider reconciliation design. Do not implement it by re-rendering queued or retryable messages from the latest template.