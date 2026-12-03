# Pocketta

Your money for the month, on your phone only. Android app (Kotlin, Jetpack Compose, Room, Glance widgets, Material You).

## Phase 1
- **Available, reserved and free money**: available to month end = budget − spent − bills/installments still due; free = available − what you set apart. No number per day.
- **Income**: fixed salary added by itself every month, plus any other income (gam'eya payout, borrowed money also saved as a debt, side work...).
- **Quick add** in 3 taps, or type `koshary 60` and it guesses the category. From the app, the + widget, the Quick Settings tile or the app shortcut.
- **Categories and sub-categories** with optional monthly limits.
- **Wallets** (cash, bank, Vodafone Cash, cards) with balances and transfers.
- **Bills & subscriptions**: weekly, monthly, every 3/6 months, yearly or every N days. Quarterly and yearly ones are spread over the months.
- **Installments**: consumer finance (valU, Aman, Contact...), credit card, or your own types.
- **Gam'eya**: your share, your turn, your payout.
- **Loans**: money you lent or borrowed, partial payments, WhatsApp reminder.
- **Reminders** with a "Mark paid" button, and an alert when your free money is used up.
- **4 widgets**: Free money, Add expense, This month, Next up.
- **Fingerprint lock** and **backup/restore** to a file.
- Month start day is up to you. EGP by default, other currencies with your own rate.

## Web version
The same app for any browser lives in `web/` (plain HTML/CSS/JS, no build step) and is published at https://architectahmedgaber-sys.github.io/Pocketta/ by `.github/workflows/pages.yml` when `web/` changes on main. Data stays in the browser. See `web/README.md`.

## Build
The APK is built by GitHub Actions (`.github/workflows/build.yml`). Run the workflow by hand with a version number to publish a release.
The release key is stored encrypted (`signing/release.jks.enc`). CI unlocks it with the `KEYSTORE_PASSPHRASE` secret, so new versions install over old ones. (The key used for 1.0.0 is retired.)
`./gradlew :core:test` runs the budget math tests.

## Releasing
Open a pull request, merge it to `main`. If `version.txt` holds a version without a release yet, the build publishes it as a GitHub release (the in-app updater reads that). Raise `version.txt` in the PR to ship a new version; otherwise main only builds a test APK.

## 1.25.2 (bottom bar and Miqrish back in the middle)
- The bottom bar has five equal, symmetric tabs again: Today, Month, **Miqrish** (centre), Commitments, More. The gold + is gone from the bar; adding is the clear "+ Add" button on Today and Month (same add sheet as before).
- Quick AI entry now lives inside Miqrish (a Chat / AI quick entry switch at the top) and its card is gone from More. Its screen follows the app language; it still understands Arabic and English input.
- The bar hides while the keyboard is open.

## 1.25.1 (Quick AI entry, safer key + editable cards)
- More > Quick AI entry (Android): type a sentence in Egyptian Arabic ("كشري ٦٠ وسلفت باسم ٥٠٠"). Each proposed transaction is an editable card (type, amount, category, person, date, due date, note); delete a card or add a missing one; **Confirm all** saves the cards exactly as shown. Nothing is saved before that tap. A "needs review" answer shows its reason and lets you retype or open the manual add screen.
- One setup screen ("إعداد مساعد الذكاء الاصطناعي"): explanation, "get a key" button (console.anthropic.com), one field, **Test** (one tiny request; the key is saved only if it works). A saved key is shown masked (last 4 only) with Replace and Delete. Delete wipes the encrypted text and the Keystore key at once.
- The key: AES-GCM with a non-exportable key in Android Keystore; stored in `pocketta_quickai.xml`, which is excluded from backups and device transfer. Never in the database, backups, CSV, cloud sync, logs; the setup screen blocks screenshots and recents thumbnails while open. It is sent only to `https://api.anthropic.com` (redirects are not followed).
- Only the typed sentence and `today=YYYY-MM-DD` are sent (plus the fixed prompt). Model is always `claude-haiku-5-5`, checked in every answer. Month cost is in Settings (`INPUT_USD_PER_MILLION`, `OUTPUT_USD_PER_MILLION` in `core/.../QuickAi.kt`).
- The web app does not have Quick AI entry (removed from 1.25.0 web: a key in a browser is readable by any script on the page). It may come back later with a server-side proxy.
- Tests: `./gradlew :core:test` (`QuickAiTest`, `QuickAiKeyGuardTest`), `node tests/web/key-privacy.test.mjs`.

## 1.24.0 (v3)
- Category budgets alert at 80% and at 100% (once per level per month), "Budgets" card on Month.
- Month-end forecast card on Today (over / close / on track, and the day the money runs out).
- Fixed bills can record themselves on their due date.
- Savings goals can have a target date ("you need X a month").
- Monthly report screen, CSV export (Excel/Google Sheets), search with filters.
- Lock: choose how long the app stays open after you leave; optional "hide in recent apps".
