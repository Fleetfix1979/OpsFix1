---
name: api-spec codegen typechecks all libs
description: Why a type error in an unrelated lib can block OpenAPI codegen, and how to unblock it.
---

# `@workspace/api-spec run codegen` runs a full-monorepo typecheck

After generating the zod + client code from `openapi.yaml`, the codegen script
runs `tsc --build` over the whole monorepo (`typecheck:libs`). That means a type
error in ANY library package — including scaffolded integration templates you
never imported — will fail codegen even though the generation itself succeeded.

**How to apply:** if codegen fails at the typecheck step, read the reported file
(it is often NOT your code) and fix the type error there, then re-run codegen.
Scaffolded integration template code can ship with latent `strict`-mode type
errors (e.g. accessing `response.data[0]` where `data` is possibly undefined —
fix with optional chaining `response.data?.[0]`).
