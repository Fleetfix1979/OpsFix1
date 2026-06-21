---
name: Continuous Improvement wheel entry points
description: Where the improvement wheel dialog opens from and how it is scoped/drilled
---

The Continuous Improvement wheel dialog must stay DUAL-MODE: it opens from the Command Center group wheel (team/group-scoped) AND from individual role cards (role-scoped). From inside a group view, the Role Library segment lets you drill into one role.

**Why:** The user's primary mental model is the Command Center wheel, not the Roles page. An early build wired the dialog to only one entry point and scoped it to a single role; the user reported it as "not opening" and, separately, that role rows "did nothing" because they were not interactive. Both entry points and the drill-in are intentional, not redundant.

**How to apply:** Keep a base subject plus an optional in-dialog drill override (group → specific role). In group mode (no specific role), KPIs aggregate across the group's roles and "Reports to" is hidden. Every pillar must remain a real link into its module section — the wheel is a launcher, so non-interactive rows are a bug.
