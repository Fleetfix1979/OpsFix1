# OpsFix Hub pane sign-in — diagnosis (Dec 4, 2026)

**Status: root cause identified from production evidence. Fix NOT built —
the production source is not in this repo (see MISTAKES.md, 2026-12-04).
Do not publish anything from this snapshot over production.**

## Symptom (Sean's acceptance sweep, Dec 4, 2026, his Chrome, Hub at fixmyshop.pro)

Clicking the OpsFix tile fails with:

> "OpsFix couldn't finish signing in. Retry sign-in from FixHQ OS."

No data ever loads. The Hub audit trail shows the handoff was minted AND
redeemed successfully twice (initial tap + one retry), so the failure is
inside OpsFix after the redeem.

## The production flow (reconstructed from the live bundle + Hub source)

1. The Hub mints a token and loads `https://opsfix.solutions/hub-handoff#t=<token>`
   in the pane (Hub `handoff-url.ts` appends `/hub-handoff` and the `#t=` fragment;
   module catalog launch URL is `https://opsfix.solutions`).
2. A bootstrap in the OpsFix SPA checks: framed (`window.self !== window.top`),
   origin ∈ {opsfix.solutions, opsfix.replit.app}, path == `/hub-handoff`,
   hash carries `t`, **and `document.referrer` origin === `https://thefixhq.co`**.
   Only if ALL hold does it `location.replace()` the pane to the satellite
   origin `https://opsfix.thefixhq.co/hub-handoff#t=...` — a same-site escape
   hatch so Clerk's cookies are first-party relative to the Hub.
3. The `/hub-handoff` page POSTs `/api/hub-handoff/redeem {token}` → the
   server validates the token with the Hub (this is the redeem the Hub audit
   records) and returns a **Clerk sign-in ticket**.
4. The client runs `signIn.create({strategy:"ticket", ticket})`, then
   `setActive({session})`, then verifies `clerk.session.id` matches the
   created session, then re-checks the session via a same-origin fetch.
   Any failure in this chain — other than the one specific 403
   "No current OpsFix membership matches your verified email." — renders
   error kind `"session"` → the exact message Sean saw.

## Root cause

Two stacked defects, both in production-only code:

1. **The satellite escape hatch is keyed to the wrong Hub domain.** The Hub
   serves at BOTH `fixmyshop.pro` and `thefixhq.co` with no redirect
   (verified by curl, Dec 4, 2026). Sean uses `fixmyshop.pro`. From there,
   the pane's referrer origin is `https://fixmyshop.pro`, the bootstrap's
   `thefixhq.co` check fails, and the redirect to the same-site satellite
   origin never fires.
2. **What remains is the Clerk-ticket-in-a-cross-site-iframe pattern
   (ShopCoach's Mode C).** The ticket sign-in runs on `opsfix.solutions`
   inside a pane parented by `fixmyshop.pro` — cross-site. Clerk's session
   cookie cannot stick in that iframe, the post-sign-in session
   verification fails, and the page renders the "session" error. This is
   why the server-side redeem succeeds (Hub audit ✓) while the user never
   lands signed in.

Corollary (unverified — needs a browser run to confirm): from
`thefixhq.co` the redirect would fire and the flow would likely complete.
Sean does not use that domain; it does not change the verdict.

## The fix (apply once the production source is in this repo)

Replace the Clerk-ticket pane flow with the proven ShopCoach/HireFix
server-side pane session (HUB-PANE-CHECKS.md checks 1–3):

- On redeem, the server creates a pane session: random 32-byte token, only
  its SHA-256 hash stored server-side, expiry enforced on read.
- Cookie: `SameSite=None; Secure; Partitioned`, Path=/, **no `__Host-`
  prefix** (ShopCoach Direction #4 — the prefix broke the pane round-trip).
- The pane session is authoritative for identity whenever present; any
  Clerk identity riding along must not override or kill it (ShopCoach
  Direction #8).
- Every layer that can render a signed-out surface (outer gates, Show-style
  conditionals, home redirects) must honor the pane session, not just
  Clerk (ShopCoach Directions #7/#9 — enumerate them all).
- Keep the membership check (verified email → OpsFix membership) at redeem
  time; it already works.
- Regression tests: redeem → pane cookie → /me returns the technician with
  a conflicting/ghost Clerk identity present; each signed-out gate layer
  renders the app for a pane-session user.

## What George needs to do

1. **Reconcile the source first.** Get the current OpsFix production
   workspace code pushed to GitHub (Fleetfix1979/OpsFix1) — from the
   Replit workspace's Git panel/Shell, NOT a workspace Agent session.
   Verify the pushed tree contains `POST /api/hub-handoff/redeem`, the
   `/hub-handoff` page, and `/api/feedback`.
2. Then the pane-session fix gets built on `lane/opsfix` against that
   tree, tested, reviewed, and published the normal lane way.
3. **Acceptance is Sean's real Hub tile click in his Chrome at
   fixmyshop.pro** — landing signed in with OpsFix content rendered. An
   API-level proof does not count (HUB-PANE-CHECKS.md check #6).

## Evidence index

- Live bundle `https://opsfix.solutions/assets/index-CSxvZn7X.js` (929,138
  bytes, fetched Dec 4, 2026): the bootstrap redirect (`bY` function), the
  redeem client (`POST /api/hub-handoff/redeem`), the ticket sign-in chain,
  and the three error kinds (`membership` / `session` / `expired`).
- Live probes (Dec 4, 2026): `POST /api/hub-handoff/redeem` with a bogus
  token → HTTP 400 `{"error":"Handoff rejected"}` on both
  opsfix.solutions and opsfix.thefixhq.co (receiver live, validating);
  `https://opsfix.thefixhq.co/` → 200; `https://fixmyshop.pro/` and
  `https://thefixhq.co/` → both 200, no redirect.
- Hub source (Fleetfix1979/ShopOS): `module-catalog.ts` (opsfix launch URL),
  `handoff-url.ts` (path + fragment construction), `handoff.ts`
  (redeemed_at written when the app redeems — matches the audit trail).
- This repo: zero matches for the handoff receiver — no redeem route, no
  `/hub-handoff` page, no `/api/feedback`; last push 2026-09-06.
