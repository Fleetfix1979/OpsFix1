---
name: Company audit bot access
description: User-requested account scope for the bot auditing the existing company.
---

The audit bot must use a separate username/password account without an email address, with administrator access to the user's existing company only. Do not give it platform-wide authority or place it in a new empty company.

**Why:** The user explicitly requested “No email address just username” and company-only access so the bot can audit the company and recommend simplifications for the user to bring back here.

**How to apply:** Preserve these boundaries when provisioning or repairing bot access. Authentication by itself does not establish the intended company membership. Keep production and development identities separate, and never restore bot privileges after an owner later removes or demotes the account.
