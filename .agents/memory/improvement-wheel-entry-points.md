---
name: Continuous Improvement wheel entry points
description: Where the 8-segment improvement wheel dialog opens from and how it is scoped
---

The Continuous Improvement wheel (RoleWheelDialog + ImprovementWheel) opens from TWO places, both passing a shared `subject: WheelSubject` ({groupKey, centerTitle, centerSubtitle?, role?}):
- Command Center (dashboard.tsx): the 4-wedge role-GROUP wheel. Clicking a wedge opens the dialog group-scoped (no specific role). It does NOT navigate to /team/:group anymore.
- Roles page (roles.tsx): clicking a role card opens it role-scoped (subject.role set).

**Why:** The user's mental model is the Command Center wheel is the primary entry; an earlier build wired the dialog only to the Roles page, which the user reported as "not opening." The dialog must stay dual-mode.

**How to apply:** When `subject.role` is absent (group mode), KPIs aggregate across the group's roles and "Reports to" is hidden. Each segment carries a `route` (in improvementWheel.ts) so the detail panel's "Open section" link deep-links into that module.
