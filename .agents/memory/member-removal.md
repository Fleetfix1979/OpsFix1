---
name: Membership removal
description: Removal must prevent self-serve fallback without deleting identity or history.
---
Removing company access must preserve identity and history but prevent automatic re-enrollment, including self-serve organization creation when no legitimate membership remains.

**Why:** Domain-only blocking missed null-domain companies: a removed session silently received a new organization and onboarding rather than an access-removed response.

**How to apply:** Check removal before self-serve provisioning, after legitimate membership/invitation resolution. Preserve access to other legitimate organizations and allow explicit owner re-invitation.