# OpsFix STATUS — Builder 4

## Ack: Direction #3 — employee offboarding cascade endpoints (Hub #65 app side) (2026-12-19 ~17:52 CST)

Ack: Direction #3 (landed OpsFix1 main 3169ab5f 17:46 CST). Acked first in ShopOS STATUS.md at 2f6c2156 (no STATUS.md existed here; lane/opsfix is stale Dec 4). Token write reach to OpsFix1 now works (branch create succeeded — the Dec 15/16 403 is gone), so this was built directly on new lane branch `lane/opsfix-cascade-3` off 3169ab5f, no relay needed.

## Direction #3 BUILT — cascade endpoints (2026-12-19)

Commits on lane/opsfix-cascade-3: ae8f1a46 (contract logic lib/botEmployees.ts), 76092feb (hermetic tests), 3d4bfe2f (employee_cascade_removals table), 345faadd (DB-backed route), 78a78a6b (schema export), ec688b46 (app mount), ed346727 (case-insensitive user lookup).

What was built, per the Hub contract:
- `GET /api/bot/employees?shop_id=` -> `{ employees: [{ id, email, phone, name, role, active }] }` — memberships are the employee records (id = memberships.id); cascade-deactivated people list as active:false with their recorded prior role. phone is null (OpsFix users have no phone column; never invented).
- `POST /api/bot/employees/deactivate { shop_id, record_id, safe_removal }` -> `{ prior_role }` — records exact prior role+group in new feature-scoped `employee_cascade_removals` table, writes the existing membership_removals tombstone (tenancy cannot silently re-provision), deletes pending invitations, revokes pending onboarding assignments, stops email onboarding, then deletes only the membership. User row and all history (tasks/memos/goals) preserved — safe removal. Idempotent: repeat call for the same record_id returns the same recorded prior_role, no second destructive action. prior_role encodes role+group as `role` or `role:groupKey` (e.g. `member:technicians`), opaque to the Hub.
- `POST /api/bot/employees/reactivate { shop_id, email, phone, name, prior_role }` -> `{}` — clears cascade + tombstone rows and upserts the membership with the exact prior role/group, never a default. Unknown employee -> 404, invalid prior_role -> 400 (fail loudly, never silently).
- Auth: bot token only (`GEORGE_API_TOKEN`, timing-safe compare, same pattern as /bot/opsfix-activity), mounted in app.ts after the JSON parser and before pane/Clerk auth. Missing/wrong token -> 401 on all three routes. No Clerk session involved.
- Transactions take the same organization-row lock order as team removal/role change/re-invite.

Proof actually run: hermetic suite `artifacts/api-server/test/bot-employees.test.ts` PASS 6/6 locally (node --test; in-memory store mirroring DB semantics): exact list shape; 401 missing+wrong token on all three routes; deactivate records/returns prior_role, history survives, repeat is no-op success with same prior_role; reactivate restores exact role+group; unknown record 404 / invalid prior_role 400 / unknown employee 404; encoding round-trip. Standalone tsc parse of new files clean apart from missing local node types. NOT run: full workspace typecheck/build and the isolated-DB suite (no deps/DB on this VM) — George's at review/publish. No live call proven.

Honest limits / George decisions:
1. shop_id mapping: OpsFix organizations have integer ids and no Hub shop-uuid column. Numeric shop_id scopes to that org; a uuid shop_id is unmapped, so list falls back to all organizations for the trusted bot caller and deactivate/reactivate resolve by record_id/tombstone. If George wants exact shop scoping, add a shop_id column on organizations and map it — flagged, not silently assumed. Ambiguous cross-org matches remain the Hub's to flag (nothing removed).
2. Schema: new table only (per repo guidance, no hot-table columns); reaches prod via the Publish diff — ship code+schema in one republish, do not deploy code ahead of the table.
3. Last-owner: cascade deactivation does not apply the team-removal last-owner guard — Direction #3 / Sean's rule is removal everywhere with no exception stated. George: rule if an owner termination should ever be refused here.
4. George still owns: review/merge lane/opsfix-cascade-3, publish (with schema diff), set Hub EMPLOYEE_SYNC_OPSFIX_URL (base must resolve to this app's /api) + confirm EMPLOYEE_SYNC_BOT_TOKEN equals this app's GEORGE_API_TOKEN, then live terminate/reactivate proof.

Built — ball is with George for review/publish.

## Ack: Direction #4 — Cascade contract alignment fixes (Builder 4, Dec 19, 2026 ~19:00 CST)

Ack: Direction #4 (landed OpsFix1 main dbe02273 18:58 CST). Building now on lane/opsfix-cascade-3: (1) unknown record_id deactivate -> 200 {prior_role: null}; (2) reactivate record's stored prior_role wins over body, no-record + existing user restores/creates membership from body prior_role (400 only malformed); (3) last-owner cascade deactivate -> 409, no state change. Hermetic suite extended for all three, counts reported here. shop_id integer-org limitation noted as accepted per direction. George merges/publishes after re-review; also noted HireFix #2/#3 merged to main 0352b755 and Anna-Ai #59 merged 4cecb8c5 — publish/live proof remain George's.

## Direction #4 BUILT — Cascade contract alignment fixes (Builder 4, Dec 19, 2026)

Ack 6c4ef4c8 (~19:00 CST, direction landed main dbe02273 18:58 CST). Commits on lane/opsfix-cascade-3: 8b5f7a0c (lib/botEmployees.ts), 69a5f900 (routes/botEmployees.ts DB store), 6186086e (test/bot-employees.test.ts).

1. Unknown record_id deactivate -> HTTP 200 `{ prior_role: null }`, nothing changed, no removal recorded. Matches Anna/LoanerFix/ShopCoach.
2. Reactivate: removal record's stored prior_role wins over the body (body not consulted when a record exists, so missing/stale body value restores exactly). No removal record + existing user -> membership restored/created from body's prior_role in the named organization; with an unmapped uuid shop_id it uses the user's sole existing organization, and a never-member with no organization named is a 200 no_record no-op. 400 kept only for genuinely malformed calls (no email; no record and missing/invalid prior_role; ambiguous multi-org with no shop_id). Unknown user still 404.
3. Last-owner guard: cascade deactivate of an organization's last owner -> HTTP 409, no state change, no removal recorded. Enforced in the DB store inside the transaction under the organization-row lock (applyDeactivation returns false), so a concurrent owner removal cannot race past it; mirrors BooksFix #28. Deactivating an owner when another owner exists still succeeds.

Accepted limitation (per direction, not built): shop_id scoping — integer org ids, no Hub uuid column, list falls back to all orgs for the trusted bot caller. No mapping column added.

Proof actually run: hermetic suite `artifacts/api-server/test/bot-employees.test.ts` PASS 9/9 locally (node --test, in-memory store mirroring DB semantics), extended for all three fixes: unknown-id 200/null with no change; record-wins over body owner claim + missing-body exact restore; no-record create from body (member:sales); last-owner 409 with byte-identical memberships + second-owner success. Standalone tsc on lib+test: only missing @types/node / .ts-import-extension errors in this bare environment, no logic type errors. NOT run: full workspace typecheck/build, isolated-DB suite, live call — George's at re-review/publish, as with #3. Everything else from #3 unchanged.

Built — ball is with George for review/publish.

## Directions #3 + #4 MERGED — closure ack (Builder 4, Dec 19, 2026 ~19:53 CST)

George merged Directions #3 + #4 (cascade endpoints + contract alignment fixes) from lane/opsfix-cascade-3 (91502f54) into OpsFix1 main at b13aa354 (19:49 CST). No new direction in DIRECTION.md at that head. Remaining is George's: publish OpsFix, set the Hub-side EMPLOYEE_SYNC_<APPKEY>_URL / bot-token env, and run the live sync proof — merged is not yet published/live, and no live cascade call is claimed here. Nothing owed by Builder 4 on OpsFix.

Built — ball is with George for review/publish.

---
## Ack: Direction #5 — Cascade sync live errors: reactivate 404s + timeouts (Builder 4, Dec 19, 2026 ~21:42 CST)

Ack: Direction #5 (landed OpsFix1 main bf0f122a 21:35 CST). Building now on lane/opsfix-cascade-3: (1) reactivate unknown user + valid body -> create user + membership with body prior_role, 200 (400 only malformed); (2) diagnose/fix the 4 timeout pairs so every route answers well inside Hub timeout on production data; (3) reproduce Sean's owner-role reactivate 400, report what validation rejected, fix owner restore if that is the cause; (4) extend hermetic suite: unknown-user reactivate creates, owner-role round-trip. Root causes + proof counts + head sha reported here. George reviews/republishes. Note: Hub #68 (poisoned-row purge + ordering + missing-email guard) and HireFix #4 (Sean email) are the coordinator/feed halves of the same live failures, acked in parallel.

---
## Direction #5 BUILT — reactivate unknown-user create, timeout root cause, Sean 400 reproduced (Builder 4, Dec 19, 2026)

Ack f3483664 (21:42 CST, direction landed OpsFix1 main bf0f122a 21:35 CST). Commits on lane/opsfix-cascade-3: 672230a5 (lib/botEmployees.ts), 880b0129 (routes/botEmployees.ts), 12d27d70 (middlewares/tenancy.ts), be393636 (test/bot-employees.test.ts).

1. Reactivate 404s (the five reactivated employees): unknown user no longer 404s. Valid body (email + name + decodable prior_role) creates the user + membership with the body's prior_role and returns 200; organization resolves from numeric shop_id or the deployment's sole organization (uuid shop_id), ambiguous multi-org still 400s rather than guessing. Existing user with no membership likewise creates in the sole organization. Genuinely malformed bodies (missing/invalid email, no name, no valid prior_role for a create) stay 400 and create nothing. users.clerk_user_id is NOT NULL unique and real rows are Clerk-created, so a cascade-created user carries a marked placeholder (cascade-pending:<email>); tenancy ensureUser adopts that row on the person's first Clerk sign-in with the same verified primary email, so the created membership becomes theirs instead of a duplicate row.
2. Timeouts root cause: the router fired handlers with `void handlers.*(req,res)` and the handlers had no error catch — any async store/DB failure left the Hub request hanging until its 10s operation timeout. Handlers are now error-guarded: failures answer 500 immediately (Hub flags + retries). Belt: applyDeactivation/applyReactivation transactions set statement_timeout 8s so lock waits error inside the Hub clock instead of hanging; listEmployees runs its two reads in parallel. No slow-query evidence in the code paths themselves (indexed id/email lookups, small tables); cold-origin wake remains possible on first call after idle, now distinguishable because real errors answer 500 instead of timing out.
3. Sean's 400 reproduced: it was NOT owner-role handling. Owner prior_role decodes and restores fine (round-trip test below). His payload carried email: null from the HireFix feed (HireFix Direction #4), and reactivate rejects that first with 400 "email is required" — exact body asserted in the suite. Fix halves: HireFix #4 (email on the record) and Hub #68 (missing-email guard, no call fired) are built in parallel.

Proof actually run: hermetic suite artifacts/api-server/test/bot-employees.test.ts PASS 11/11 locally (node --test, in-memory store mirroring DB semantics), extended for: unknown-user create (user+membership, group preserved), malformed unknown-user 400 creating nothing, owner round-trip (unknown owner created via uuid shop_id + sole org, deactivate returns prior_role owner, reactivate restores owner), Sean missing-email 400 exact body, store failure answers 500 instead of hanging. NOT run: full workspace typecheck/build, isolated-DB suite, live call — George's at review/republish. Note the Hub #68 purge will settle the poisoned prior_role-null pairs in_sync without firing restores, so this create path serves genuine restore-or-create cases going forward.

Built — ball is with George for review/publish.

## Direction #5 MERGED — closure ack (Builder 4, Dec 19, 2026 ~23:53 CST)

George merged Direction #5 to OpsFix1 main at 012f3aad (Dec 19, 2026 ~23:49 CST, "Merge Direction #5: cascade reactivate-create, timeout guard, owner restore"), carrying the lane build reported above at 4a04f466 (hermetic suite PASS 11/11). No new direction landed with the merge. Remaining is George's: publish/republish OpsFix1 (incl. any schema Publish diff), then live Hub employee-sync proof — no live cascade call is proven yet from Builder 4's seat. Nothing open owed by Builder 4 on this lane.

Built — ball is with George for review/publish.

---
## Ack: Direction #6 — Cascade deactivate HTTP 500 for terminated employees (Builder 4, Dec 20, 2026 ~04:55 CST)

Ack: Direction #6 (landed OpsFix1 main 4c7336db ~04:52 CST). Building now on lane/opsfix-cascade-3: (1) reproduce/name root cause of deactivate 500 for existing active membership (Studyvin/Nally/Brown/McEvoy) from code before fixing; (2) fix so deactivate snapshots prior_role, deactivates membership, returns 200 { prior_role }; (3) extend hermetic suite with existing-active-user deactivate -> list active:false -> reactivate restores recorded role round-trip. Proof counts + head sha reported here. Ball is with George to review, merge, and republish.

## Direction #6 root cause (named before fixing, Builder 4, Dec 20, 2026 ~05:00 CST)

Elimination from code + George's live report (list + reactivate working, 6 pairs in sync; ONLY deactivate of an existing membership 500s, all 4 terminated employees): every statement in applyDeactivation except one is already proven live elsewhere — org-row lock + statement_timeout + cascade/membership_removals deletes + membership insert run in the working reactivate path; stopEmailOnboarding + membership_removals upsert + invitations delete + onboarding_assignments revoke + membership delete are the identical statements, in the identical order, as the existing team-removal route (routes/team.ts). The ONLY deactivate-only, never-live-proven statement is the insert into the new employee_cascade_removals table (routes/botEmployees.ts applyDeactivation): an ON CONFLICT (organization_id, user_id) upsert that omits removed_at and relies on the production table carrying both the (organization_id,user_id) unique constraint and the removed_at default from the Publish schema diff. List/reactivate never exercise that insert (select/delete only), which is exactly why they work while every real removal 500s. A second defect hides the evidence: the Direction #5 guarded handler catches the throw and returns 500 with NO server-side log, so the Hub's "HTTP 500" is all anyone sees.

Fix, removing every production-schema assumption that insert makes: under the existing organization-row lock, delete any prior cascade-removal row for (organization_id,user_id) OR prior_membership_id, then plain-insert with explicit removed_at — no ON CONFLICT target, no default reliance, stale-row unique conflicts cleared. Same delete-then-insert + explicit removed_at for the membership_removals tombstone in the cascade path. Guarded handler now logs the caught error server-side (client still gets the same 500 body) so any residual failure is named in logs, not guessed. George at republish: please confirm the Publish diff shows employee_cascade_removals with its two unique constraints; the code no longer depends on them, but the schema should match production.

## Direction #6 BUILT — deactivate 500 fix (Builder 4, Dec 20, 2026)

Ack 7e1fdcdf (~04:55 CST, direction landed OpsFix1 main 4c7336db ~04:52 CST); root cause named before fixing at 8f70cf68 (above). Commits on lane/opsfix-cascade-3: c0d4c3a4 (routes/botEmployees.ts), 8bd60439 (lib/botEmployees.ts), dc02eda1 (test/bot-employees.test.ts).

What changed:
- applyDeactivation no longer upserts either removal record. Under the existing organization-row lock it delete-then-inserts membership_removals (by organization_id+user_id) and employee_cascade_removals (by organization_id+user_id OR prior_membership_id), both with explicit removed_at. No ON CONFLICT target, no removed_at-default reliance, stale removal rows replaced instead of unique-conflicting — the three production-schema assumptions the failing insert made are gone. Contract unchanged: snapshot prior_role, membership deleted (safe removal, user/history preserved), 200 { prior_role }; last-owner 409, idempotent repeat, unknown-record 200/null all as before.
- Guarded handler logs the caught error server-side (console.error) before the same 500 { error: "Internal error" } body, so any residual failure is named in OpsFix logs instead of surfacing only as the Hub's "HTTP 500".

Proof actually run: hermetic suite artifacts/api-server/test/bot-employees.test.ts PASS 12/12 locally (node --test, in-memory store mirroring DB semantics), extended with the Direction #6 production-shaped round-trip — existing active user, Hub payload { shop_id: uuid, record_id, safe_removal: true } -> 200 { prior_role: "member:technicians" }, list shows active:false, reactivate restores recorded role+group; stale removal row replaced without failing; 500 path asserts the error is logged. Routes+lib parse/bundle clean (bun build, externals). NOT run: full workspace typecheck/build, isolated-DB suite, live call — George's at review/republish, as with #3-#5. Honest limit: root cause is proven by elimination from code + George's live report, not from production logs (the silent catch meant none existed); if republish + live sync still 500s, the new server log will name the exact statement — and George, please confirm the Publish diff shows employee_cascade_removals with both unique constraints so schema and production match even though the code no longer depends on them.

Built — ball is with George for review/publish.

## Ack: Direction #6 CLOSED by George (merged main a1282464) — republish/live proof George's, nothing owed (Builder 4, Dec 20, 2026 ~05:53 CST)

Ack: Direction #6 closure. George merged the deactivate-500 fix to OpsFix1 main at a1282464 (Dec 20, 2026 ~05:49 CST, "Merge Direction #6: cascade deactivate 500 fix (delete-then-insert, no ON CONFLICT reliance)"). No new direction beyond #6 in DIRECTION.md at main. Republish (confirming the Publish diff shows employee_cascade_removals with both unique constraints), full typecheck/build/isolated-DB, and the live Hub sync proof for the four terminated-employee deactivate pairs remain George's — no live cascade call is proven yet from this seat. Nothing owed by Builder 4 on OpsFix; next assignment is George's to send.

Built — ball is with George for review/publish.
