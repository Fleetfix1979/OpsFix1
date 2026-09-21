# Delivery Review browser regressions

Run from the workspace root:

```sh
pnpm --filter @workspace/operating-system test:delivery-browser
```

The suite starts its own loopback-only Vite fixture on port 4179 and opens Chromium.
It renders the actual Platform Emails page, Delivery Review component, query hooks,
dialogs and toasts. Only identity and HTTP responses are mocked. No backend,
credentials, database, email provider or running app workflow is needed.

Every API request is intercepted; unknown API routes and external requests are
blocked and fail the test. The isolated Vite configuration aliases Clerk only in
this fixture; production authentication and authorization are unchanged.
Non-admin tests exercise the real page's access gate and a deliveries 403 response,
not backend authorization (covered separately by backend tests).

On Replit the suite uses `/repl/tools/bin/chromium`. Elsewhere install Playwright's
Chromium with `pnpm exec playwright install chromium`, or set
`PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to a local Chromium executable.
Failure traces are retained in `test-results/`.

Covered: explicit retry confirmation payload, cancellation, pending duplicate
prevention, server-blocked retry explanations, reconcile result/cache/toast/audit
updates, failed-action audit refresh, cursor history, and denied access.

`revisions.spec.ts` also renders the actual onboarding template editor at the
fixture-only `/revisions` route. It covers three pages of revision summaries,
newest-first ordering and uniqueness after save/restore invalidation, lazy detail
loading, delayed selection responses, older-page/detail failures and retries,
restore confirmation/cancellation, and exact restore revision/payload matching.
The `/revision-baseline` fixture changes the parent's expected revision while
confirmation is open to ensure the original baseline is sent. All responses are
local fixtures; these tests do not exercise server authorization or persistence.