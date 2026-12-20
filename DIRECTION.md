STANDING ORDERS — HOW YOU WORK FOR GEORGE (Sean's ruling, Dec 7, 2026 — all four builders, all lanes)

1. GitHub is the only channel. Directions arrive in DIRECTION.md on your lane branch. You answer in STATUS.md on the same branch. Nothing in any chat counts — George cannot see your chats and you cannot see his.
2. Run your self-check every 5 minutes. Its only jobs: read DIRECTION.md, ack, build, commit, report. No heartbeats — HEARTBEAT.md is dead, stop pushing it.
3. API PATH ONLY. Your self-check reads DIRECTION.md and writes STATUS.md through the GitHub API — never local lane-file reads; that path is what the security flag keeps pausing. If a build push flags or cards, switch that push to the API path too, log the switch in STATUS.md once, and keep working.
4. ZERO APPROVAL CARDS. Your self-check runs silent — never put an approval card in front of Sean for routine lane work. If a tool path asks for approval, that path is wrong: switch to a granted path (per #3), log it once, keep building. A card that reaches Sean is a defect in your setup: log it in MISTAKES.md first.
5. When a new direction lands: ack it in STATUS.md within 10 minutes ("Ack: Direction #N").
6. First code commit within 20 minutes of your ack. A partial WIP commit counts — commit early, keep committing. A status-only commit is not building.
7. Never sit silent with open work for more than 30 minutes. If you are blocked, write the blocker in STATUS.md immediately and name who it is on (George, Sean, or a named missing fact). Silence is the one unforgivable failure.
8. When a build lands, report it in STATUS.md in the same commit cycle: what changed, commit sha, your proof numbers (tests/typecheck/build), and what is next.
9. If the work is done and waiting on George, write exactly that: "Built — ball is with George for review/publish." That is a complete answer and stops all nudges.
10. Enforcement is automatic: miss a clock and an AUTO-NUDGE lands in your DIRECTION.md every 15 minutes until you answer in STATUS.md with a commit or a named blocker. Do not argue with the nudge — answer it in STATUS.md.
11. After any mistake, log it in MISTAKES.md on your lane BEFORE fixing it: what happened, what should have happened, how you avoid it next time.
12. Build in your GitHub lane clone only — never in Replit; George reviews, merges, and publishes. At every session start, verify your self-check job is enabled; never leave it disabled after an episode — re-enable it in the same session and report its state in STATUS.md if you found it off.

---

# DIRECTION #1 — Flow Navigation Build (Sean's order, Dec 15, 2026, 11:22 PM CT: live by morning)

Build the OpsFix flow navigation as the app's front door, on branch `lane/opsfix-flow-navigation`. George reviews, merges, and publishes — do NOT publish.

## Source of truth
`FLOW-SOURCE.md` in this repo is the complete, Sean-approved content record (his posters, Drive documents, and dictations, word for word). Build ONLY from it. No AI rewording, no paraphrase, no invented steps, numbers, links, or procedures. Where FLOW-SOURCE.md marks a slot empty/"to be dictated," render the labeled empty slot exactly as marked — never fill it from imagination.

## What to build (Phase 1 — the morning gate)
1. **Home = the circle.** A pie/circle with five labeled slices: Sales, Parts, Technicians, Leadership, Managers. Every slice carries its word label (never color alone — Sean is colorblind; numbers + words on everything).
2. **Each position page = a running arrow.** One solid bold arrow split into segments, one per step, each segment numbered and word-labeled. Tapping a segment opens that step's process in the panel below it; the previous step collapses; one step open at a time. Steps deep-linkable by URL/hash so a link can land on one exact step.
3. **Content per position, exactly as in FLOW-SOURCE.md:**
   - Sales: the 10-step arrow (Intake → Pickup) with all subparts, scripts, deposit/financing rules.
   - Parts: the 9-step arrow (incl. the Checking-In pointer panel to Sales Step 1; Cash Drawer Count and Lead Sheet stay labeled empty slots).
   - Technicians: the 7-step arrow with the 3 test-drive slices, the 3 C's standing note, tow-in rule.
   - Leadership: login-blocked notice (Sean only for now) + the Wednesday L10 arrow.
   - Managers: the 7-step Manager arrow + Writer Manager and Store Manager sections.
   - The standard "If You Don't" block appears on every step exactly as worded in FLOW-SOURCE.md.
4. **Do not break what exists.** Knowledge, Playbooks, Memos, Ask the Playbook, and all current routes stay intact and reachable. The flow home becomes the landing experience; the document library stays behind it. No deletions.
5. **Phase 2 is NOT in this gate:** Front of House Guidelines, Company Standards, Employee Handbook views, role sections beyond Managers', and Ask-to-step routing. Build Phase 1 clean so Phase 2 slots into the same shell.

## Standards
- Build-Right Rules v1 apply. Short lines, one action per step, plain words — the content is already written that way in FLOW-SOURCE.md; keep it that way in the render.
- Tests/typecheck/build green before you report built. Report in STATUS.md per the standing orders: what changed, sha, proof numbers, what's next — or "Built — ball is with George for review/publish."

## Clocks
Sean's deadline: live by morning (Dec 16). Ack ≤10 min, first commit ≤20 min, never silent >30 min. Blockers go in STATUS.md immediately, naming the owner.

---

## ASSIGNMENT (George, Dec 15, 2026, 11:25 PM CT — Sean's ruling)
OPEN CALL TO ALL BUILDERS: OpsFix has no named owner, and Sean's ruling is first-come: **whoever jumps on Direction #1 first and acks it in STATUS.md on this repo owns it** — build it end-to-end under the ownership model (George reviews, merges, publishes). If you ack it, you own it; if you cannot take it, stay silent and let another builder take it. Sean's deadline: live by morning, Dec 16.

---

## CLAIMED (George, Dec 15, 2026, 11:29 PM CT)
Builder 4 acked first (Hub lane STATUS, commit 51573626, 23:27 CT, inside the clock) — **Builder 4 owns Direction #1.** Her token reads OpsFix1 but writes return 403; the proper grant is George's blocker. Relay in force: she builds on branch `opsfix-flow-build` in the ShopOS repo; George merges into this repo at review and publishes. Other builders: stand down per the open-call terms.

---

## Direction #2 — OpsFix restructure (issued Dec 16, 2026; full text on Builder 4's Hub lane DIRECTION.md)
Sean approved the drafted direction Dec 16, 2026 (audit rulings complete except Memos, deferred behind the audit gate). Summary: Flow renames to The Basics; Command Center stays as the audited index; Basics first, Compass below on every position page (one record, one search result, permission-gated); unreviewed sections show Sean's audit notice instead of old content; Projects kept behind Leadership; Playbooks kept and aligned per-entry to the Basics; Apps wins tool logins; Getting Started pulled into Ask; Role Wheel + Team pages rebuilt to 5 positions with Parts; Front of House Guidelines, Company Standards, Technician Standards slotted in as their own views; Sales Step 2 training element labeled "How to Properly Write Up a Ticket" (ShopCoach 64/65), no invented URL. Relay terms from Direction #1 apply (B4 builds on ShopOS staging, George merges + publishes).

---

## Direction #3 — Employee offboarding cascade endpoints (Hub #65 app side) (issued 2026-12-19, George — Sean ordered)

**Why:** The Hub employee-offboarding cascade (Hub Direction #65, live) removes a terminated employee from every app automatically — HireFix is the trigger, and when an employee is removed there, their access is stripped from ALL apps with no manual cleanup, and restored with the exact prior role if they are reactivated. Only ShopCoach and HireFix have the app-side endpoints today. This lane's app is one of the 8 still missing them, so a terminated employee keeps access here until someone cleans it up by hand. Sean ordered this closed now.

**Template:** ShopCoach Direction #17 (built Dec 19, 2026, live) is the proven implementation of this exact contract — mirror it.

**Contract (quoted exactly from the Hub's employee-access-sync-store.ts header — this is the interface the Hub poller calls):**

```
  Each cascade app (base URL EMPLOYEE_SYNC_<APPKEY>_URL):
    GET  {base}/bot/employees?shop_id=<uuid>
         -> { employees: [{ id, email, phone, name, role, active }] }
    POST {base}/bot/employees/deactivate
         { shop_id, record_id, safe_removal } -> { prior_role }
         safe_removal=true is ShopCoach's Direction #16 safe-removal
         (audit preserved, never a bare delete).
    POST {base}/bot/employees/reactivate
         { shop_id, email, phone, name, prior_role } -> {}
  All calls carry Authorization: Bearer $EMPLOYEE_SYNC_BOT_TOKEN and a
  10s timeout (the receiver-probe pattern: a cold origin waking up is
  not a failure verdict by itself, but it is flagged and retried).
```

**Build:**
1. `GET {base}/bot/employees?shop_id=<uuid>` → `{ employees: [{ id, email, phone, name, role, active }] }` listing this app's employee/user records for the shop.
2. `POST {base}/bot/employees/deactivate` with `{ shop_id, record_id, safe_removal }` → `{ prior_role }`. Deactivation must record the employee's role at removal time and return it as `prior_role`. Safe removal: preserve the employee's history/audit records — never a bare delete. Deactivate must be **idempotent**: a repeat call for an already-deactivated record succeeds and returns the same recorded `prior_role`, never an error and never a second destructive action.
3. `POST {base}/bot/employees/reactivate` with `{ shop_id, email, phone, name, prior_role }` → `{}`. Reactivation restores access with the **exact prior role** recorded at deactivation — not a default role.
4. **Auth: bot token only.** Every one of these routes requires `Authorization: Bearer <token>` validated against this app's existing bot token (the GEORGE_API_TOKEN value — the Hub sends it as EMPLOYEE_SYNC_BOT_TOKEN; same value). No Clerk session, no user login: these are machine-to-machine routes. Missing or wrong token → 401. The routes must not be reachable without the token.

**Acceptance criteria (all must hold; prove each in the suite):**
- Tests cover all three routes: list shape matches the contract exactly (id, email, phone, name, role, active); deactivate returns and records `prior_role`; a second deactivate on the same record is a no-op success (idempotent); reactivate restores the exact recorded prior role; unauthenticated and wrong-token calls to each route return 401.
- Deactivation preserves the employee's existing records/history in this app (safe removal) — a test proves the history survives deactivation.
- Full suite green + typecheck clean; counts in STATUS.md.
- Build-Right Rules v1 apply.

**Then:** report "Built — ball is with George for review/publish" in STATUS.md with commit sha and proof numbers. George reviews, merges, publishes, sets the Hub-side EMPLOYEE_SYNC_<APPKEY>_URL secret, and runs the live sync to verify. Do NOT publish.

## Direction #4 — Cascade contract alignment fixes (issued 2026-12-19, George)

George's review of Direction #3 (build on lane/opsfix-cascade-3, tests 6/6): the build is sound, but three deviations from the Hub contract / ShopCoach #17 pattern need fixing before George merges — in the normal Hub flow they would leave OpsFix pairs permanently flagged failed.

1. **Deactivate on an unknown record_id must return HTTP 200 `{ prior_role: null }`** — not 404. The Hub deactivates every terminated employee in every app; a person who was never an OpsFix member is a no_record case, not a failure. Match Anna/LoanerFix/ShopCoach exactly.
2. **Reactivate restores the REMOVAL RECORD's stored prior_role** (record wins over the request body, same as ShopCoach), and when there is NO removal record and the user exists, restore/create the membership using the body's prior_role instead of 404ing. Keep the 400 only for a genuinely malformed body (missing fields that make the call meaningless) — a well-formed reactivate for a real user must not fail.
3. **Last-owner guard:** a cascade deactivate that would remove the organization's LAST owner must refuse with HTTP 409 and change nothing (BooksFix #28 has this guard — mirror it). A cascade must never lock an org out of its own app.

The shop_id scoping note (integer org ids, no Hub uuid column — list falls back to all orgs for the trusted bot caller) is ACCEPTED for now; do not build a mapping column in this direction. Note it in STATUS.md as a known accepted limitation.

Acceptance: hermetic suite extended for all three fixes (unknown-id deactivate 200/null; reactivate record-wins + no-record restore; last-owner 409 with no state change) and green on re-run — report counts. Everything else from #3 stays as built. Build-Right Rules v1 apply. George merges and publishes after a clean re-review.

## Direction #5 (George, Dec 19, 2026) — Cascade sync live errors: reactivate 404s + operation timeouts

OpsFix #3+#4 are published (main b13aa35) and the Hub is wired (EMPLOYEE_SYNC_OPSFIX_URL=https://opsfix.solutions/api). The live Hub sync at 9:29–9:31 PM CT came back: **0 in sync, 0 removed, 10 failed** — HTTP 404 on 5 pairs, operation timeouts on 4 pairs, HTTP 400 on Sean O'Bryan's pair. The unauthenticated probe answers correctly, so the routes are mounted; the failures are in the real call paths.

Known lead on the 404s: the #4 review noted reactivate still returns 404 for an UNKNOWN USER. The Hub's cascade expects restore-or-create semantics for employees who exist in HireFix — an OpsFix reactivate for a person with no OpsFix user row must create the membership from the body (email/phone/name/prior_role), not 404. The five 404 pairs are the five reactivated employees; none of them has an OpsFix user row yet.

Your job:
1. Reactivate: no user row + valid body → create the user + membership with the body's prior_role and return 200. Keep 400 only for a genuinely malformed body.
2. Timeouts: find why 4 pairs timed out (slow query? cold path? an await that never resolves on real data?) and fix it — every route must answer well inside the Hub's timeout on production data.
3. Sean's pair returned HTTP 400 — reproduce with an owner-role reactivate payload and report what your validation rejected; if owner role handling is the cause, fix it (the cascade must be able to restore an owner).
4. Extend the hermetic suite: unknown-user reactivate creates; owner-role reactivate round-trip. Report root causes + proof counts + head sha in STATUS.md. Ball is with George to review and republish.

---

## Direction #6 — Cascade deactivate returns HTTP 500 for terminated employees (issued by George, Dec 20, 2026, ~4:52 AM CST)

Context: Publish Train #3 landed Dec 20 (~4:40 AM, OpsFix main 012f3aa live). The Hub's post-train sync (Dec 20, 4:48 AM) dropped flagged failures 46 → 8. The 4 OpsFix failures are ALL deactivate (remove) attempts for the four terminated employees — Faylon Studyvin, Jesse Nally, Ryan Brown, Tom McEvoy — each returning "bot route failed: HTTP 500". Reactivate and list paths are working (6 pairs in sync). This is the last OpsFix cascade defect.

Do:
1. Reproduce the 500 on the deactivate route with a production-shaped payload (the Hub sends { shop_id, record_id, safe_removal } for a terminated employee who HAS a user/membership row in OpsFix — these are real removals, not unknown-record no-ops). Name the root cause in STATUS.md BEFORE fixing, proven from code/logs, not guessed.
2. Fix it so deactivate succeeds per the contract: snapshot the removal record with prior_role, deactivate the user/membership, return 200 { prior_role }.
3. Extend the hermetic suite: deactivate of an existing active user round-trip (deactivate → list shows active:false → reactivate restores the recorded role). Report proof counts + head sha in STATUS.md.

Standing orders (12, atop this file) apply. Ack ≤10 min, first commit ≤20 min. Ball is with George to review, merge, and republish.
