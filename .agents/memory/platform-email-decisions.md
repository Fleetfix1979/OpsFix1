---
name: Platform email boundaries
description: Why platform-wide campaigns are separate from onboarding, and why weekly delivery uses provider callbacks.
---

Platform announcements and weekly tips are separate from company onboarding. Only an explicitly designated, server-verified platform administrator may manage them; company-owner access must never imply this permission.

**Why:** The user requested an audience across every OpsFix company. Tenant owners have authority within their company, not permission to contact other companies' users.

**How to apply:** Keep campaign access and opt-out preferences distinct from the existing company onboarding sequence. Never broaden onboarding eligibility just because a platform campaign targets all users.

Start campaigns paused or in draft, with explicit administrator activation. Do not send announcements, schedule real recipients, or register production delivery callbacks while implementing or testing.

**Why:** Development and production have separate databases. A development schedule that points at the published callback can send real email without a matching production record or effective cancellation.

**How to apply:** Production activation owns provider setup. Exercise delivery with an injected provider in tests; previews and content editing must work without sending.

Use provider-scheduled delivery and verified callbacks to continue weekly tips, with reconciliation for retries and missed events.

**Why:** Autoscale can sleep, and pre-scheduling a finite set of emails does not create an indefinite weekly series. A process timer alone is not a reliable recurring scheduler.

**How to apply:** Preserve stable message snapshots and cancellation intent across provider requests. Confirmed cancellation must allow a fresh schedule for the same upcoming week when the administrator resumes.

Treat a missing provider ID or a provider 404 as unresolved acceptance, not permission to resend.

**Why:** Resend has no read-only lookup by idempotency key. A response can be lost after acceptance, and replaying a send to discover its ID can become a new delivery after the provider's retention window. Recovery intentionally favors avoiding duplicates over recovering every failed message.

**How to apply:** Keep uncertain messages blocked for manual investigation. Do not introduce a “force retry” or reset the original idempotency age to make recovery possible.

Keep delivery-attention acknowledgement separate from resolution, shared across platform admins and stable for an immutable job.

**Why:** Ambiguous provider acceptance can persist indefinitely. Re-alerting after every reconciliation or age change defeats the low-noise requirement; acknowledgement must never imply permission to resend.

**How to apply:** New jobs can alert, but ordinary reconciliation and polling should not reopen acknowledged alerts. Any future escalation policy needs an explicit product decision.