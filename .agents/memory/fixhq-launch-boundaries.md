---
name: FixHQ launch boundaries
description: Owner requirements for the OpsFix launch from FixHQ and ShopOS.
---
An already-signed-in Hub user must land inside OpsFix without a second sign-in. Hub launches stay in the ShopOS shell; any reachable full-page state needs a pinned “← FixHQ OS” return bar. The owner confirmed the Hub home and launch return destination is `https://thefixhq.co`, not `shop-os.replit.app`.

**Why:** The owner requires one login and a return path that does not rely on browser history.

**How to apply:** Keep handoff work scoped to launch, session, and shell. Do not flip `HUB_ONLY_AUTH` as part of handoff work; the separate flip protocol stands. Do not touch Playbook or Knowledge content. Stop for owner approval if a schema change is needed.
