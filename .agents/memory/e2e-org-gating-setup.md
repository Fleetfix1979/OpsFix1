---
name: E2E setup for org access-gating tests
description: How to put a tenant org into a gated (expired-trial) state for browser e2e tests in this multi-tenant app.
---

When e2e-testing access gating / trial-expiry routing, the gated org state must actually exist in the DB for the org the browser session uses. Two pitfalls make tests silently exercise the wrong (non-gated) state:

- Self-serve organizations are created with `domain = NULL` (see `resolveOrganization` in api-server tenancy middleware). So `UPDATE organizations ... WHERE domain='<email-domain>'` matches ZERO rows. Targeting test orgs by email domain does not work for self-serve orgs.
- A fresh Clerk test sign-in always creates a brand-new org with a FUTURE `trial_ends_at`. Any DB update done before sign-in is irrelevant, and the testing harness does not reliably interpolate `${variables}` (e.g. the login email) into [DB] steps, so post-sign-in membership-join updates can no-op.

**Reliable setup:** pre-INSERT an org with a real `domain` (e.g. `gatedco.com`) in the gated state (`access_status='trialing'`, `trial_ends_at = now() - interval '2 days'`, `onboarding_status='not_started'`). A new user signing in with that email domain JOINS that existing gated org via domain matching (precedence step 1), so no in-test DB mutation or variable interpolation is needed. Then just sign in + load `/` and assert the billing/upgrade screen.

**Why:** access gating (`isOrgGated`) is checked BEFORE onboarding in the web `AppOrOnboarding`; a non-expired trial correctly shows onboarding, so a test whose trial never actually expired will look like a routing bug when the code is fine. Always confirm `trial_ends_at < now()` for the session's org before blaming the frontend.
