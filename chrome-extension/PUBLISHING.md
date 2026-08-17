# Publishing the extension to the Chrome Web Store

Publishing once to the Chrome Web Store means Chrome auto-updates the
extension for everyone. Nobody ever reinstalls it by hand again.

## One-time setup (owner, ~15 minutes + review wait)

1. **Register as a Chrome Web Store developer** ($5, one time)
   - Sign in to a Google account you control (use the shop's Google account,
     not a personal one, so the listing isn't tied to one person).
   - Go to https://chrome.google.com/webstore/devconsole
   - Accept the developer agreement and pay the one-time $5 registration fee.

2. **Upload the extension**
   - In the Developer Dashboard, click **"+ New item"**.
   - Upload `OpsFix-Ask-the-Playbook-extension.zip` (the zip in the project
     root — see "Making a new release" below for how it's built).

3. **Fill in the listing**
   - Copy the text from `STORE_LISTING.md` into the matching fields
     (name, summary, description, category, privacy answers, permission
     justifications).
   - Upload the 128×128 icon and 2–3 screenshots (instructions in
     `STORE_LISTING.md`).
   - Under **Distribution → Visibility**, choose **Unlisted** (recommended:
     installable via link, invisible in search).

4. **Submit for review**
   - Click **Submit for review**. First review typically takes 1–3 business
     days (extensions with broad host access can take a bit longer).
   - When approved, you get a store link like
     `https://chromewebstore.google.com/detail/<extension-id>`.

5. **Put the install link in the app**
   - Set the `VITE_EXTENSION_STORE_URL` environment variable to your store
     link (e.g. `https://chromewebstore.google.com/detail/<extension-id>`)
     and republish the app. The "Get the browser extension" card on the Ask
     the Playbook page then shows an **Add to Chrome** link, so every new
     hire finds it themselves. Until it's set, the card shows a placeholder.

6. **Roll the team over**
   - Send everyone the store link. They click **Add to Chrome**, then remove
     the old hand-installed copy: `chrome://extensions` → find the old
     "OpsFix - Ask the Playbook" entry with a "Load unpacked"/CRX badge →
     **Remove**.
   - Each person re-enters the OpsFix web address once in the new copy's
     settings (it opens automatically on install).
   - From now on Chrome updates the extension automatically within a few
     hours of every release — nothing else to do.

## Making a new release (every time the extension changes)

1. Edit the files in `chrome-extension/`.
2. Bump `"version"` in `chrome-extension/manifest.json`. The store rejects
   uploads whose version isn't higher than the current one. Use simple
   `MAJOR.MINOR.PATCH`:
   - bug fix → `1.1.0` → `1.1.1`
   - new feature → `1.1.0` → `1.2.0`
3. Rebuild the zip from the project root:

   ```sh
   cd chrome-extension && zip -r ../OpsFix-Ask-the-Playbook-extension.zip \
     manifest.json background.js content.js options.html options.js icons \
     -x '*.md' && cd ..
   ```

   (Only ship runtime files — never include the `.md` docs or another zip.)
4. In the Developer Dashboard, open the item → **Package** → **Upload new
   package**, upload the zip, then **Submit for review**.
5. After approval, Chrome pushes the update to everyone automatically
   (usually within a few hours; users can force it via `chrome://extensions`
   → Developer mode → **Update**).

## Current version

`manifest.json` is at **1.1.0** (bumped for the first Web Store submission).
