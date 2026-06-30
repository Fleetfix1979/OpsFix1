---
name: Per-company knowledge files
description: How to add a new company's operating-system content to the "how we do it at each company" series without collisions.
---

Each company in the "how we do it at each company" series gets its OWN `attached_assets/Pasted-*.txt` Q&A source file. Every section title in that file MUST be prefixed with the company name, e.g. `Category: <Company> - <Section>` ("O'Bryan Auto Repair - Sales Strategy").

**Why:** genShopFaq -> applyShopFaq upserts AND prunes knowledge_articles/chunks by `(organization_id, source='FAQ', title)`. Title is the only namespace boundary. Two companies with an identical bare section name ("Sales Strategy") would overwrite/prune each other.

**How to apply:**
- File must contain >=3 `Answer:` markers or genShopFaq silently SKIPS it (then prune deletes it from DB if it was there). Keep every company file parseable on every regen.
- All desired company files must coexist at regen time; pruning removes any FAQ title not in the regenerated set.
- Workflow: edit/add file -> `node artifacts/api-server/scripts/genShopFaq.mjs` -> restart `artifacts/api-server: API Server` workflow -> verify in DB.

## General rule: namespace every FAQ series
The same prune-by-title hazard applies to ANY recurring FAQ series, not just companies. Give each series a stable title prefix so future imports can't collide or auto-prune each other. Examples in use: company files use `<Company> - <Section>`; supplier parts catalogs use `Parts Catalog - <Section>`. Renaming a title orphans the old one, but the next regen+restart auto-prunes it (prune removes FAQ titles not in the regenerated set), so renames are safe.
