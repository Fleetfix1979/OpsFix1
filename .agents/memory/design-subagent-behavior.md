---
name: Design subagent behavior & gotchas
description: Non-obvious behaviors when delegating frontend work to the DESIGN subagent
---

# DESIGN subagent behavior

- The DESIGN subagent can finish EARLY with an "abbreviated effort", leaving routes
  wired to placeholder/stub components instead of real pages. Always verify the
  output (screenshot each route, grep for stub markers) and relaunch with an
  explicit, page-by-page task if it stopped short. Do not assume completion from a
  success status.

- It tends to place a Google Fonts `@import url(...)` partway down `index.css`
  (after the tailwind imports / theme blocks). PostCSS then warns "@import must
  precede all other statements" and the font silently fails to load. Fix: move the
  font `@import` to the very FIRST line of `index.css`, before `@import "tailwindcss"`.

**Why:** both cost a debugging round-trip on the Business OS build.
**How to apply:** after any DESIGN subagent run, screenshot the real routes and
check `index.css` import ordering before considering the work done.
