---
name: George bot activity scope
description: The owner's authorization for bot access to deployment-wide Assistant activity.
---

The owner approved reusing the Hub exchange bearer as inbound authentication for one endpoint that returns a deployment-wide monthly aggregate, without exposing individual staff, questions, or organizations. The calendar is America/Chicago; only logged Assistant questions count, not direct Knowledge searches.

**Why:** The owner described this as their own deployment and explicitly requested a count across all organizations, not a company-scoped report.

**How to apply:** Keep the authorization specific to this aggregate. Do not use it as approval to add other bot routes, expose raw question logs, or bypass normal OpsFix tenancy.
