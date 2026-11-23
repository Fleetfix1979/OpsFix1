---
name: Shared Clerk coexistence
description: Phase A identity and host boundaries for the FixHQ shared Clerk migration.
---

The shared host is a separate Clerk lane, not a fallback for legacy OpsFix hosts. A verified shared email can resolve only to one existing current local member. Do not rewrite the legacy Clerk ID, provision a member, revive a removed account, or invent an email for the username-only audit account.

**Why:** The owner requires both doors to coexist during Phase A and explicitly excluded changes to the bot API and the Knowledge/Playbook content.

**How to apply:** Keep the legacy proxy and username/password sign-in on the legacy hosts. The shared Clerk lane has no satellite or proxy, trusts only its exact app origin, and uses the SDK's native handshake and Backend API JWKS. Shared handoff tickets use the family-standard 300 seconds; legacy tickets remain unchanged. The Clerk SDK binds fetch on import outside test mode, so use test mode for offline JWKS fixtures.

Clerk can block sign-in creation based on the reported ClerkJS version even when the sign-in UI loads. Verify version fixes by observing the actual browser script request, not by assuming the React SDK package version is the ClerkJS version. Apply the same pin to both auth lanes.
