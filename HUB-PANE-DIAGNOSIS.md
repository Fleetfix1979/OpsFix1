# OpsFix Hub pane sign-in — diagnosis (Dec 4, 2026)

**Status: root cause CONFIRMED against the production source (now on
`main` @ 0f1e8a9) and the pane-session fix is built on `lane/opsfix`.
See the verification addendum at the end of this file. Acceptance is still
Sean's real Hub tile click in his Chrome at fixmyshop.pro — nothing here
counts as done until that passes.**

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

## Verification addendum — against the real production source (Dec 4, 2026)

The production workspace code reached GitHub (`main` @ 0f1e8a9) and the
diagnosis above was re-checked line by line against it.

**Confirmed exactly as diagnosed:**
- The escape hatch is `artifacts/operating-system/src/lib/hubPaneLaunch.ts`
  (`getHubPaneLaunchTarget`, called from `src/main.tsx` before first
  render): framed + legacy origin + `/hub-handoff` path + hash `t` +
  `document.referrer` origin === `https://thefixhq.co`, else no redirect.
- The `/hub-handoff` page (`src/pages/hub-handoff.tsx`) runs the Clerk
  ticket chain (`signIn.create({strategy:"ticket"})` → `setActive` →
  session-id match → framed `/api/me` re-check); any failure renders error
  kind `"session"` → the exact message Sean saw.
- The server redeem (`artifacts/api-server/src/routes/hubHandoff.ts`)
  validates the token with the Hub, resolves the Clerk user by verified
  primary email, and checks shared-lane membership — the Hub audit's
  successful redeems match this code.

**Corrections / refinements to the original diagnosis:**
1. **Extending the escape hatch to fixmyshop.pro could never work.**
   `opsfix.thefixhq.co` is same-site only with a thefixhq.co top-level
   page; from fixmyshop.pro it is still cross-site, so no satellite origin
   can make Clerk's cookies first-party for Sean's domain. The hatch is
   left untouched (it serves thefixhq.co Hub users); the server-side pane
   session is the only correct mechanism for fixmyshop.pro.
2. **Identity unit:** OpsFix has no "technician" (that is ShopCoach
   vocabulary). `/api/me` returns the local user + organization +
   membership role, resolved by `requireAuthAndOrg`
   (`artifacts/api-server/src/middlewares/tenancy.ts`) — that middleware
   is the single identity chokepoint the pane session now feeds.
3. **Signed-out layers found in the real code** (HUB-PANE-CHECKS #2
   enumeration): the three Clerk `<Show>` gates in `src/App.tsx`
   (HomeRoute, ProtectedRoutes, AskEmbedRoute); the handoff page itself;
   the platform-email lane (`src/hooks/use-platform-email.ts` gates its
   queries on Clerk, and `routes/platformEmail.ts` resolves the admin
   from Clerk alone). All now honor the pane session. Inventoried and
   intentionally left: `AppLayout`'s `useUser` (display only, has
   fallbacks) and `NativeFeedback`'s `useUser` gate (a feedback widget
   keyed to a Clerk profile; pane users simply don't get the widget —
   it never blocked the app).
4. **Check #4 (double-boot handoff): NOT present.** The handoff page is a
   route inside the single SPA boot and leaves via a client-side wouter
   redirect — the app boots once. No change made.
5. **Check #5 (retry-on-404): present in milder form.** The shared
   QueryClient retried EVERY error once (`retry: 1`), including 401/404.
   Now 4xx answers are never retried; other errors keep the single retry.
6. **Check #1 (production config):** the fix depends on no feature flag.
   The pane session is issued on every successful redeem and honored
   whenever the cookie is present, in the exact production shape.

**The fix as built (lane/opsfix):** new `hub_pane_sessions` table (SHA-256
hash only, expiry enforced on read); on redeem the server sets the
`opsfix_pane` cookie (HttpOnly, Secure, SameSite=None, Partitioned,
Path=/, no `__Host-` prefix) and `requireAuthAndOrg` treats it as the
authoritative identity whenever present — a conflicting Clerk identity no
longer overrides or kills it, and the redeem's different-user guard no
longer rejects when a valid pane session already exists for the browser.
The framed handoff page verifies `/api/me` (pane cookie) BEFORE the Clerk
ticket dance and falls back to the ticket flow untouched; top-level and
new-tab behavior is exactly as before. Sign-out revokes the pane session
(`POST /api/hub-handoff/revoke` + the layout's Log out button).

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
