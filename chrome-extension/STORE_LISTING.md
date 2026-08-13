# Chrome Web Store listing — copy-paste content

Use this text when filling in the Chrome Web Store listing form. Each section
below matches a field in the Developer Dashboard.

## Product name
OpsFix - Ask the Playbook

## Summary (max 132 characters)
A floating OpsFix button on every website. Ask the shop playbook a question without leaving the page you're on.

## Description
OpsFix - Ask the Playbook puts your shop's knowledge one click away, on any
website.

After a one-time setup (paste your OpsFix web address in the extension
settings), a small "Ask the Playbook" button floats in the corner of every
page. Click it, type a question — "How do I request time off?", "What are the
3Cs?" — and your answer opens in a compact OpsFix window, already signed in
with your normal OpsFix login.

Features:
- Floating, draggable "Ask the Playbook" button on every page
- In-page question box with quick-suggestion chips
- Answers open in a reusable popup window — no extra tabs piling up
- Uses your existing OpsFix sign-in; the extension never sees or stores your
  password
- Only one setting: your OpsFix web address

This extension is intended for teams that use OpsFix. It does nothing useful
without an OpsFix account.

## Category
Productivity → Tools

## Language
English

## Icons and screenshots
- Store icon: use `icons/icon-128.png` (128×128, already in this folder).
- Screenshots (required, 1280×800 or 640×400): take 2–3 screenshots of
  1. the floating button on a normal webpage,
  2. the open question panel with a question typed in,
  3. the popup answer window.
  Any screenshot tool works; resize/crop to 1280×800.

## Privacy tab answers
**Single purpose description:**
Lets the user ask their company's OpsFix playbook assistant a question from
any webpage via a floating button that opens the OpsFix web app in a popup
window.

**Permission justifications:**
- `storage`: Saves the user's OpsFix web address and the on-screen position of
  the floating button so they persist across browsing sessions and devices.
- Content script on all sites (`<all_urls>`): The floating "Ask the Playbook"
  button must be available on every page the employee is working on; that is
  the entire purpose of the extension. The script only injects the button UI
  and sends the typed question to the extension — it does not read or modify
  page content.

**Remote code:** No, this extension does not use remote code. (It opens the
OpsFix website in a popup window, which is normal web navigation, not remote
code execution inside the extension.)

**Data usage disclosures:** Be accurate here — the extension does handle
user-entered content. When someone types a question into the floating panel,
the extension sends that question to the OpsFix web address the user
configured (it is placed in the URL of the popup window that opens the OpsFix
app, e.g. `https://<your-opsfix-domain>/ask?q=...`). That counts as
collecting/transmitting user data under Chrome Web Store rules:

- Check **"Personal communications"** (the questions users type and send to
  their company's OpsFix service). Mark it as used for **app functionality**
  only.
- Also check **"Website content"** if the form asks about user-provided text
  broadly — questions are text the user authors in the extension's panel.
- The extension does NOT collect browsing history, page content from visited
  sites, location, financial, health, or authentication data — leave those
  unchecked. The stored OpsFix web address and button position stay in Chrome
  sync storage and are not sent anywhere by the extension.
- Certify the three data-use statements (no sale of data, no use unrelated to
  the extension's single purpose, no creditworthiness use) — all true here,
  since questions go only to the user's own configured OpsFix service for
  answering.

## Privacy policy URL
The store requires a privacy policy URL because the extension requests host
access. Point it at your OpsFix site's privacy page (e.g.
`https://<your-opsfix-domain>/privacy`). If you don't have one yet, publish a
short page stating: "The OpsFix - Ask the Playbook extension stores your
OpsFix web address and the floating button's position in Chrome sync storage.
Questions you type into the extension's panel are sent only to the OpsFix web
address you configured (in the URL of the answer window) so the OpsFix
assistant can answer them; they are handled under your company's OpsFix
privacy terms. The extension sends no data to any other party and does not
read the content of the pages you visit."

## Visibility
Recommended: **Unlisted** — anyone with the link can install it (share the
link with the team), but it doesn't appear in store search. Auto-updates work
exactly the same as for public extensions.
