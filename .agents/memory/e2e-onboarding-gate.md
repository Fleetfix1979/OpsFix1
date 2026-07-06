---
name: e2e onboarding gate blocks fresh test users
description: How to get Clerk-auth e2e tests past the onboarding wizard and trial gate.
---

# Fresh test users hit the AI onboarding wizard with no data

A freshly created Clerk test user (via testing skill `testClerkAuth: true`) lands in a
brand-new empty self-serve org (they are its OWNER) and is forced through the AI-driven
onboarding wizard.

**Why:** org + onboarding are created lazily on first authenticated request; onboarding
content is AI-generated, not seeded.

**How to apply — the gate is bypassable with a [DB] step (proven working):**
After `[Clerk Auth]` sign-in, add a `[DB]` step:
`UPDATE organizations SET onboarding_status = 'complete', trial_ends_at = NOW() + INTERVAL '14 days' WHERE id = (SELECT m.organization_id FROM memberships m JOIN users u ON u.id = m.user_id WHERE u.email = '<test email>')`
then reload. The dashboard loads and owner-only UI is testable end-to-end (fresh user =
owner of their own org). Data-bearing screens (roles/knowledge) are still empty — for
those, use a mockup-sandbox isolated render with sample data instead.

**Caveat:** the assistant's web-fallback answer can take 60-120s; tell the test agent to
wait and not fail early. Also observed: the api-server workflow can get restarted around
test runs — an in-flight request then 502s; retry rather than assuming a code bug, but if
a fire-and-forget side effect (e.g. usage logging) is missing its DB row, the process died
mid-request.
