# Pocketta web

The web version of Pocketta, published at https://architectahmedgaber-sys.github.io/Pocketta/ by `.github/workflows/pages.yml` whenever `web/` changes on `main`. It is plain HTML, CSS and JavaScript modules: no framework, no bundler, no `package.json`. GitHub Pages serves the files as they are.

For what the app is, the Android app, builds and releases, see the [root README](../README.md).

## What it does

The web app has the same money rules as the Android app (the numbers are checked against the same test vectors) and most of its screens. Main screens:

- **Today**: available money to month end and free money (no per-day number since 1.35), month so far, next payments, dollar and gold prices, savings goal, Friday "your week" card, quick add by typing a sentence (`koshary 60`).
- **Available balance, free money and reserves**: reserves set apart for what is coming, exceptional (one-off) expenses, "Try a decision", the run-out guess, Emergency mode, Plan ahead.
- **Everything I own**: wallets, gold and piggy bank in one number, with dollar and gold equivalents and how it changed.
- **Spending layers** (fixed, essential, optional), weekday spending and buying power.
- **Month** (categories, timeline, category/tag detail, report, search), **Commitments** (bills, installments, gam'eya, loans with a repayment schedule), **Income and salary**, **Month plan**, **Piggy bank**, **Goals**, **Currencies and gold**, **Tags**, **Categories** (with monthly limits).
- **Month-end card**: what to do with the leftover.
- **Miqrish** (optional AI assistant, bring your own Claude key), including receipt photos and a Friday summary.
- **Settings**: month start, language (English or Egyptian Arabic, right-to-left), theme (auto, light, dark), PIN lock, backup and restore, CSV export, cloud sync, privacy policy, "Start over".

## Local data storage

- All app data (transactions, wallets, bills, settings and so on) is one JSON object saved in the browser's **IndexedDB** (database `pocketta`, store `kv`). If IndexedDB fails, it falls back to `localStorage` (`pocketta-data`). The app asks the browser to keep the storage (`navigator.storage.persist`), but a browser can still clear it, and clearing site data erases everything.
- Other items in `localStorage`: `pocketta-ai` (Miqrish settings: the API key, remembered facts, the last chat, usage), `pocketta-sync` (cloud sync login and encryption key), `pocketta-safety-copy` (one copy of the data kept just before cloud data replaces it), and a few UI flags.
- The data is **not encrypted on the device**. The PIN lock only hides the screen; it does not encrypt the stored data (the PIN is kept as a salted SHA-256 hash). Anyone who can open your browser profile can read it.
- There is no server of ours and no account unless you turn on sync.

## Offline behavior

- `sw.js` is a service worker that caches the app files (HTML, CSS, JS, font, icons). Requests are network-first: when you are online you get the latest files, and the cache answers when you are offline. After the first visit the app opens and works offline.
- It registers only on `https://` pages (the code checks `location.protocol === 'https:'`), so it does not run on `http://localhost` or from a file.
- When a new version is found, a "new version is ready" card appears; tap Update.
- Online-only things: daily dollar/currency/gold prices (fetched from `https://raw.githubusercontent.com/architectahmedgaber-sys/pocketta/rates/rates.json`, at most every 6 hours, can be turned off; the last prices are kept), Miqrish (needs `api.anthropic.com`), and cloud sync (needs Supabase). Without a connection these show the last saved values or an error and the rest of the app is unaffected.
- Bump `CACHE` in `sw.js` when you release changes to `web/`.

## Backup and restore

- Settings > **Save backup** downloads (or opens the share sheet on a phone) `pocketta-backup-<date>.json`. **Restore** loads such a file and replaces the current data.
- The file is the same plain-JSON format the Android app writes with "Save a copy for the web app", so data can move in both directions. The Android phone's own `.db` backup cannot be restored on the web (the app says so).
- The file is **not encrypted**. It does not contain the Miqrish key or the sync login (checked by `tests/web/key-privacy.test.mjs`).
- Transactions can also be exported as CSV.
- Optional **cloud sync** (sign in with Google): the same backup is encrypted in the browser with AES-256-GCM using an app-generated key and stored in the Supabase project of the app. You keep the key once (copied or saved as a file), and each new device asks for it once. Conflicts are not merged: you choose this device or the cloud. The synced data leaves out device-only settings (theme, language, lock, cached prices and similar). Code: `js/sync.js`, `js/crypto.js`.

## Differences from Android

Verified in the code; this is not a promise of parity.

- Not on the web: home-screen widgets, Quick Settings tile, bank-SMS suggestions, receipt text reading on the add screen, the "How was this worked out?" screen (Available balance vs Everything I own), phone notifications and evening nudges, automatic backup to a file and backup reminders, fingerprint lock, in-app updates, and Quick AI entry (removed on the web because a key in a browser can be read by any script on the page).
- Web only: PIN lock instead of fingerprint, and installing to the home screen as a PWA (iPhone: Share > Add to Home Screen).
- Same idea, different storage: Android keeps the AI key encrypted with the Android Keystore; the web keeps it in `localStorage` as plain text, in this browser only.
- Voice input uses the browser's speech recognition where it exists; support and privacy depend on the browser (for example, Chrome may send the audio to Google's speech service).
- The version shown under Settings > About is stamped from `version.txt` when `pages.yml` publishes (the `VERSION` constant in `js/app.js` in the repo is a placeholder), so the published site shows the same version number as Android.

## Files

```
index.html, styles.css      App shell and styles (font: fonts/Cairo.woff2)
manifest.webmanifest        Home-screen install info and shortcuts
sw.js                       Service worker (offline cache)
privacy.html                Privacy policy, English and Arabic
js/app.js                   UI and screens
js/core.js, js/extras.js, js/plan.js
                            Money rules (budget, cycles, loans, gam'eya, reserves...), shared logic with Android
js/store.js                 Data, IndexedDB saving, backup export/import, price fetch
js/sync.js, js/crypto.js    Optional cloud sync and its encryption
js/ai.js, js/miqrish.js     Miqrish (optional AI assistant)
js/i18n.js, js/ar-dict.js   English and Arabic text
js/privacy.js               The privacy policy shown inside the app (generated from privacy.html)
```

## Tests

The tests for the web code are in `../tests/web/` and run with plain Node, no install:

```
for f in tests/web/*.test.mjs; do node "$f" || break; done
```

`.github/workflows/web-tests.yml` runs all of them on every push and pull request.
