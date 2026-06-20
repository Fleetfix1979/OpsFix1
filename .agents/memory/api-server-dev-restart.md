---
name: api-server dev needs manual restart
description: The api-server dev workflow builds once and runs — it does not watch files.
---

The `artifacts/api-server` dev workflow runs `build && start` (esbuild bundle, then node). There is **no file watcher**, so editing backend source does NOT hot-reload.

**Why:** After changing route/lib code, the running server keeps serving the stale bundle; curl/e2e will test old behavior and you'll chase phantom failures.

**How to apply:** After any edit under `artifacts/api-server/src`, restart the `artifacts/api-server: API Server` workflow before testing. The web (Vite) artifact DOES hot-reload, so frontend edits don't need a restart.
