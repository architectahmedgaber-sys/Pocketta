# Pocketta

Pocketta is a personal money app: a monthly budget that shows your available and free money for the month, with bills, installments, gam'eya (savings circles), loans, gold and currency prices, and an optional AI assistant called Miqrish.

It is built for personal use by one person and friends. It is not a bank app: it never connects to a bank, and you enter your own numbers.

There are two apps in this repository:

| | Android app | Web app |
|---|---|---|
| Where | `app/` + `core/` (Kotlin, Jetpack Compose, Room, Glance widgets) | `web/` (plain HTML, CSS and JavaScript, no build step) |
| Get it | APK from the [releases page](https://github.com/architectahmedgaber-sys/Pocketta/releases) (`pocketta-<version>.apk`) | https://architectahmedgaber-sys.github.io/Pocketta/ |
| Data | On the phone, in a Room (SQLite) database | In the browser, in IndexedDB |

The apps share the same money rules and the same backup format, but they are **not identical**. See [Android and web differences](#android-and-web-differences) and `web/README.md`.

Both apps are available in English and Egyptian Arabic (the language is a setting; Arabic switches the layout to right-to-left).

## What the app does

Where a feature is Android-only, it says so. Everything else exists in both apps.

- **Today**: your available money to month end (budget minus what is spent and what is still due this month) and your free money (available minus what you set apart). Since 1.35 there is no per-day spending number. Also shows the month so far, the next payments due, dollar and gold prices, a savings goal, and a Friday "your week" card.
- **Available balance** and **Everything I own**: two different totals. Available balance is the current month's spendable money. Everything I own adds up all wallets, gold, piggy bank and so on in one number (with dollar and gold equivalents). On Android, tapping Available balance opens a "How was this worked out?" screen that lists the steps and compares the two numbers. The web app does not have that screen.
- **Free money, reserves and exceptional spending** (1.34, shown everywhere since 1.35): reserves are amounts you set apart for something coming (optionally tied to a category and a date); free money is available balance minus reserves. An expense can be marked exceptional (a one-off) so it still counts against your balance but is left out of your usual daily pace. "Try a decision" shows what a purchase would do to this month, and the run-out guess shows when money lasts to at your usual pace.
- **Spending layers and buying power** (1.34): the month split into fixed, essential and optional spending, which days of the week you spend on, and your buying power in dollars and gold.
- **Month**: spending by category, month-by-month timeline, category/tag detail pages, a monthly report, and search with filters. Categories and sub-categories can have monthly limits (alerts at 80% and 100%).
- **Quick add**: add an expense or income in a few taps, or type a sentence such as `koshary 60` and the app guesses the category. Expenses can be tagged (a wedding, a trip). Android also has an add widget, a Quick Settings tile and an app shortcut.
- **Commitments**: bills and subscriptions (weekly, monthly, every N days, quarterly, yearly; quarterly and yearly ones are spread over the months), installments, gam'eya (your share, your turn, your payout), and loans lent or borrowed with partial payments and a WhatsApp reminder link.
- **Income and salary**: a monthly salary that is recorded by itself on its day, planned raises from a given month, other income, money set aside for savings.
- **Month plan**: a spreadsheet-like view of each month (income, installments, living costs, what is left).
- **Piggy bank, goals, gold**: savings tracking, goals with target dates, gold buy/sell tracking.
- **Wallets and currencies**: cash, bank, mobile wallets and cards, with transfers; other currencies with your own rate or daily online rates.
- **Month-end card**: at month end, choose what happens to the leftover (piggy bank or next month), with an optional "always do this".
- **Lock**: fingerprint lock on Android; PIN lock on the web.
- **Alerts**: category limit and over-budget cards in both apps. Phone notifications (bills and installments due with a "Mark paid" button, limit alerts, backup reminder, evening nudges) are Android only; the web app has no notifications.
- **Miqrish (optional AI assistant)**: see below.
- **Android only**: 17 home-screen widgets, bank-SMS expense suggestions (off by default; the message is read on the phone), receipt-photo reading on the add screen (text is read on the phone), voice input.

### Miqrish, the optional AI assistant

Miqrish is off until you paste your own Claude (Anthropic) API key. There is no Pocketta server in between: requests go from your device straight to `https://api.anthropic.com`. It can answer questions about your numbers, propose transactions as editable cards (nothing is saved until you confirm), mark bills and installments paid, and remember short facts about you. It also writes a short Friday summary of your week (a switch in Miqrish settings turns it off).

What is sent to Anthropic when you use it, on both apps:

- the messages you type;
- the results of the questions it asks about your data (for example this month's summary, spending per category, your latest transactions with notes, tag totals, bills/installments/gam'eya/loans with names and amounts, and the facts it remembered about you);
- a receipt photo, if you attach one (resized to a JPEG, sent for that message, not kept);
- the Friday summary request: last-7-day spending, the 7 days before, the biggest category, and flexible money left.

Android also has a "quick AI entry" mode (a sentence in, editable cards out) inside Miqrish. The key is stored encrypted on the phone (Android Keystore) and is excluded from backups and cloud sync; on the web it is kept in the browser's `localStorage` and is not part of backups or sync either. See `web/privacy.html` for the privacy policy.

## Backups and sync

**Backups (no account needed)**

- Android, full backup: Settings > Save a copy writes the whole database to a `.db` file. Automatic backup (daily or weekly) keeps one file you choose, for example in Google Drive, up to date, and a reminder appears if there is no recent backup. Restore accepts both the `.db` and the web `.json` file.
- Android to web and back: Settings > "Save a copy for the web app" writes a `.json` file in the shared format (`app`: `pocketta`). The web app's Restore reads it, and the web app's Save backup writes the same format.
- Web: Settings > Save backup downloads (or shares) `pocketta-backup-<date>.json`; Restore loads it.
- CSV export of transactions (opens in Excel and Google Sheets) on both apps.
- The assistant key, the sync login and device-only settings (lock, theme and similar) are not in the shared backup file.
- Android also declares `allowBackup`, so Android's own system backup may include the app database depending on your phone's settings. The AI key and sync login files are excluded from it.

**Optional cloud sync**

- Off until you sign in with Google. Signing in keeps one backup copy per account in a Supabase database and keeps your devices in step.
- The copy is encrypted on your device (AES-256-GCM) before it is uploaded. The app generates an encryption key and shows it once; you keep it (copied or saved as a file) and a new device asks for it once. If you lose it, the cloud copy cannot be recovered. Your data on your devices is not affected.
- Conflicts are not merged: when two different copies meet you choose the device copy or the cloud copy. The previous cloud copy is kept once as a safety copy. Settings has a button to delete the cloud copy.
- Not synced: device-only settings (theme, language, lock, cached prices and similar).
- Code: `app/.../data/CloudSync.kt` and `E2ee.kt` (Android), `web/js/sync.js` and `crypto.js` (web).

## Project structure

```
core/              Pure Kotlin (no Android): budget and cycle math, recurrence, plans for
                   installments and gam'eya, quick-text parser, Miqrish prompt and rules, tests
app/               Android app (Compose UI, Room database, widgets, workers, cloud sync)
web/               Web app (index.html, styles.css, js/*.js, sw.js, manifest, privacy.html, README.md)
tests/web/         Node tests for the web app (see Tests)
scripts/rates.py   Fetches currency and gold prices for the daily rates job
signing/           Encrypted release signing key (release.jks.enc)
version.txt        Version that the next merge to main publishes
.github/workflows/ build.yml, pages.yml, rates.yml, web-tests.yml
```

## Build and run

**Android**

- Needs JDK 17 and the Android SDK (compileSdk 35, minSdk 29). Gradle 8.11.1 comes with the wrapper.
- Debug build: `./gradlew assembleDebug` (installs as `app.pocketta.debug`, next to a release install).
- Core unit tests: `./gradlew :core:test`.
- Release builds are normally made by GitHub Actions, not locally. The release key is stored encrypted in `signing/release.jks.enc`; CI unlocks it with the `KEYSTORE_PASSPHRASE` Actions secret, so new versions install over old ones.

**Web**

- No build step and no dependencies. Serve the folder with any static server and open it, for example: `cd web && python3 -m http.server 8080`, then http://localhost:8080/.
- The service worker (offline support) only registers over HTTPS, so offline behavior is tested on the published site.

## GitHub Actions

| Workflow | When | What |
|---|---|---|
| `build.yml` (Build APK) | push to `main` (not for changes that only touch `web/` or `pages.yml`), tags `v*`, manual | Runs `:core:test`, builds the signed release APK, and publishes a GitHub release when `version.txt` names a version that has no release yet. Manual run with a version number forces a release; without one it makes a test build. It does not run on pull requests. |
| `web-tests.yml` (Web tests) | every push, every pull request, manual | Runs every `tests/web/*.test.mjs` with Node 22. Any failing test fails the workflow. |
| `pages.yml` (Publish web app) | push to `main` that changes `web/**` or `version.txt`, manual | Stamps the version from `version.txt` into the web app and publishes `web/` to GitHub Pages. |
| `rates.yml` (Daily rates) | daily 05:30 UTC, manual | Runs `scripts/rates.py` and publishes `rates.json` to the `rates` branch. Both apps read it for dollar, other-currency and gold prices. |

## Releasing

Open a pull request and merge it to `main`. If `version.txt` holds a version without a release yet, `build.yml` publishes it as a GitHub release (the Android in-app updater reads the latest release). Raise `version.txt` in the PR to ship a new version; otherwise main only builds a test APK. A merge that changes `web/` also publishes the web app. When web files change, bump `CACHE` in `web/sw.js` so installed copies update.

## Tests

- **Android core** (`core/src/test/kotlin/...`): budget, cycles, recurrence, loans, spending, month end, "how was this worked out" bridge, Miqrish and Quick AI rules, the v2/v3 numeric vectors, and a guard test that the AI key is never referenced from backup or sync code. Run: `./gradlew :core:test`. Run in CI by `build.yml` on pushes to `main`.
- **Web** (`tests/web/*.test.mjs`, plain Node, no install): `v2-vectors`, `extras` (v3 vectors), `v130`, `v134`, `wealth-gold` (money math from `web/js/core.js` and `extras.js`), `ai-prompt` (the Miqrish prompt on the web equals the Kotlin one), `ai-session` (Miqrish chat with a faked Claude), `key-privacy` (the AI key is never in the backup or sync payload). Run all: `for f in tests/web/*.test.mjs; do node "$f" || break; done`. Run in CI by `web-tests.yml`.
- There are no UI or end-to-end tests, and no automated check that the Android and web apps stay in step beyond the vectors and prompt test above.

## Android and web differences

Checked against the code, not promised as permanent:

- Android only: widgets, Quick Settings tile, bank-SMS suggestions, receipt text reading on the add screen, the "How was this worked out?" screen, fingerprint lock, automatic file backup, phone notifications and nudges, in-app update, quick AI entry.
- Web only: PIN lock (instead of fingerprint), install to home screen as a PWA.
- Both: Miqrish chat with receipt photos, Friday summary, cloud sync, JSON backup, CSV export, voice input (on the web it depends on the browser's speech support).

See `web/README.md` for the web app in detail and `web/privacy.html` for the privacy policy.
