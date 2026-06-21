---
name: e2e onboarding gate blocks fresh test users
description: Why Clerk-auth e2e tests can't reach data-bearing screens, and the fallback.
---

# Fresh test users hit the AI onboarding wizard with no data

A freshly created Clerk test user (via testing skill `testClerkAuth: true`) lands in a
brand-new empty org and is forced through the AI-driven onboarding wizard ("Let us build
your operating system"). That wizard generates roles/playbooks/etc. via the OpenAI
integration, so a test user has **no role/knowledge/meeting data** to interact with.

**Why:** org + onboarding are created lazily on first authenticated request; onboarding
content is AI-generated, not seeded. So any e2e that needs populated data-bearing screens
(roles, knowledge, the role wheel, etc.) cannot be reached by a fresh test user.

**How to apply:** Do NOT retry the same fresh-user e2e for data-dependent features — it
will report "unable" at the onboarding wall. To verify a self-contained UI component
(e.g. the SVG continuous-improvement wheel), render an isolated copy in the
mockup-sandbox with hardcoded sample data and screenshot it via `external_url`, then
delete the throwaway mockup. Reserve full e2e for flows reachable without seeded data.
