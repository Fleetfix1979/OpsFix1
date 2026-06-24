---
name: Public object serving needs ACL gating
description: How to serve uploaded object-storage files (e.g. logos) to unauthenticated browser <img> tags without exposing the whole private bucket.
---

# Serving uploaded objects publicly

To show an uploaded file via a plain `<img src>` (no auth header/cookie), its
GET serving route must be mounted BEFORE the auth middleware. But mounting a
generic `/storage/objects/*` route before auth that streams anything from
`PRIVATE_OBJECT_DIR` is a tenant-isolation hole — any object path becomes world
-readable.

**Rule:** an unauthenticated object-serving route must gate every read by ACL —
call `canAccessObjectEntity({ objectFile, requestedPermission: READ })` and 404
when it returns false. Objects are readable only after their ACL is explicitly
stamped `visibility: "public"` (with an `owner`). Stamp that ACL at *commit*
time (when the user saves the object as their logo via the company PUT), not at
upload-URL issuance — the object does not exist yet when the presigned PUT URL
is minted.

**Why:** code review (architect) failed the first pass for exactly this: the
serving route streamed any private object with no ownership/ACL check.

**How to apply:** keep two routers — a truly-public `/storage/public-objects/*`
(serves only `PUBLIC_OBJECT_SEARCH_PATHS`) and an ACL-gated
`/storage/objects/*`. The POST request-url endpoint stays behind auth. Internal
logo paths are stored as `/api/storage/objects/<id>`; strip the `/api/storage`
prefix to get the `/objects/<id>` path the storage service expects. External
auto-grabbed logo URLs are absolute and bypass all of this (browser loads them
directly).
