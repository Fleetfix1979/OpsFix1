---
name: FixHQ launch boundaries
description: Owner requirements for the OpsFix launch from FixHQ and ShopOS.
---
An already-signed-in Hub user must land inside OpsFix without a second sign-in. Hub launches stay in the ShopOS shell; any reachable full-page state needs a pinned “← FixHQ OS” return bar. The owner confirmed the Hub home and launch return destination is `https://thefixhq.co`, not `shop-os.replit.app`.

The owner confirmed the registered module key is `opsfix`. The issuer delivers a single-use token in `/hub-handoff#t=…`; OpsFix redeems it server-side with the `GEORGE_API_TOKEN` app secret. The failure link goes to `https://thefixhq.co/dashboard`; the pinned bar still points to the Hub root. The OpsFix Clerk account and normal membership checks remain authoritative for local access.

**Why:** The owner requires one login and a return path that does not rely on browser history.

**How to apply:** Keep handoff work scoped to launch, session, and shell. Do not flip `HUB_ONLY_AUTH` as part of handoff work; the separate flip protocol stands. Do not touch Playbook or Knowledge content. Stop for owner approval if a schema change is needed.

In an embedded launch, treat Clerk's active session and the app API's cookie-backed session as separate readiness checks. Bound the wait for both, and if Clerk needs to refresh its cookie, do not redeem the Hub token again or switch the app API to bearer auth. A framed test with a mock issuer is not a live Hub sign-in test.

Legacy OpsFix origins are cross-site inside the FixHQ Hub even if standalone works. A Hub-framed legacy handoff must reach the trusted shared app origin before redeeming its token; moving it after redemption loses the single-use credential and cannot fix the legacy cookie scope. Standalone legacy sign-in stays on its original origin.
