# MISTAKES.md — OpsFix lane log

Standing rule (Sean, Dec 2, 2026): after any mistake, log it BEFORE fixing it —
(1) what happened, (2) what should have been done instead, (3) how to avoid it next time.
Check this log before starting a new task. Never repeat a logged mistake.

---

## 2026-12-04 — The Hub handoff receiver was built in the Replit workspace and never pushed to GitHub; this repo is ~3 months stale and is NOT the production source

1. **What happened:** The entire Hub handoff receiver — the server route
   `POST /api/hub-handoff/redeem`, the Clerk ticket creation, the membership
   check, the SPA `/hub-handoff` page, and the satellite-domain bootstrap
   redirect — exists only in the production deployment (and its Replit
   workspace). None of it is in this repo. Neither is `/api/feedback`, which
   the live client also calls. This repo's last push is 2026-09-06. When the
   OpsFix pane sign-in failed in Sean's acceptance sweep (Dec 4, 2026), the
   fix could not be built on the lane because the code that is broken is not
   here. Full evidence: `HUB-PANE-DIAGNOSIS.md` on this branch.
2. **What should have been done instead:** Every build that reached
   production should have been committed and pushed to this repo the same
   day, so the repo is always the production source of truth — the same
   rule the other lanes run under (build in the lane clone, publish from
   the lane). Workspace-only builds should never have been published.
3. **How to avoid it next time:** No production publish from code that is
   not committed here first. Before any future OpsFix fix, verify the repo
   matches production (does the live bundle's route set exist in the
   tree?). If it doesn't, reconcile the workspace → GitHub FIRST; a fix
   built on a stale snapshot would regress production when published.
