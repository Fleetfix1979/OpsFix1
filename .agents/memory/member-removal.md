---
name: Membership removal
description: Removal must prevent self-serve fallback without deleting identity or history.
---
Removing company access must preserve identity and history but prevent automatic re-enrollment, including self-serve organization creation when no legitimate membership remains.

**Why:** Domain-only blocking missed null-domain companies: a removed session silently received a new organization and onboarding rather than an access-removed response.

**How to apply:** Check removal before self-serve provisioning, after legitimate membership/invitation resolution. Preserve access to other legitimate organizations and allow explicit owner re-invitation.

One-time onboarding assignments must stay consumed or revoked across restarts; later owner edits and removals take precedence.

**Why:** A recurring startup assignment can silently undo a manager's later access decision. An absent user needs a pending assignment, not a fabricated identity or permanent email-based permission override.

**How to apply:** Persist completion/revocation, scope to the exact company and identity, and assign only after normal authentication establishes membership.