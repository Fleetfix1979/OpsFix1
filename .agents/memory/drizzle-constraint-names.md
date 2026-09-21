---
name: Drizzle constraint names
description: PostgreSQL identifier truncation can make Drizzle schema push misread an existing constraint as missing.
---

Keep explicit Drizzle constraint names below PostgreSQL's 63-byte identifier limit when generated names would be longer.

**Why:** PostgreSQL truncates long names, while Drizzle can continue comparing against the untruncated generated name. A valid existing unique constraint then appears missing and schema push may offer to truncate a populated table before recreating it.

**How to apply:** For multi-column constraints with long table and column names, assign a stable short name in the schema and verify schema push does not produce a data-loss prompt.