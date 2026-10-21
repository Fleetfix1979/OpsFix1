---
name: Native feedback identity boundary
description: Staff feedback must use the existing OpsFix session, never a separate Replit account or authorization.
---

Staff must never need a Replit account, separate sign-in, or Replit profile authorization to submit OpsFix feedback. Use the existing OpsFix identity automatically and keep company feedback visible only to that company's owners/admins.

**Why:** The owner reported that the old feedback control sent staff to Replit sign-in/authorization and submissions were not getting through.

**How to apply:** Keep this boundary for every feedback entry point, including the extension's Ask the Playbook view and onboarding instructions. Do not restore the platform feedback integration as a fallback.

The legacy feedback control is injected into published HTML by Publishing's engagement setting, independently of app source.

**Why:** Removing app references does not turn off platform injection. Hiding its control also does not prove the external script has stopped being injected.

**How to apply:** Disable Enable feedback widget in Publishing → Engagement tools and republish for permanent removal. Treat defensive app suppression and confirmed platform disablement as distinct states; do not claim the latter without verification.
