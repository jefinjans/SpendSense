# SpendSense Next · 1.2

An Android-first personal finance tracker for recording daily purchases, checking the monthly spending limit and reviewing spending patterns. The ledger lives in SQLite. SpendSense has no login, backend, analytics service or banking integration.

## Android preview downloads

- [SpendSense Next 1.2.0 ARM64 APK](https://github.com/jefinjans/SpendSense/releases/download/v1.2.0-next-preview/SpendSense-Next-1.2.0-arm64.apk) · [Source ZIP and checksums](https://github.com/jefinjans/SpendSense/releases/tag/v1.2.0-next-preview)
- [Original SpendSense 1.1.0 preview](https://github.com/jefinjans/SpendSense/releases/tag/v1.1.0-preview)

**Next is a separate app** and has not yet had an on-device smoke test. Keep the original installed and follow the CSV migration instructions below; source/APK packages do not include your existing ledger.

## What’s new

- **Scheduled expenses** can repeat monthly beginning with a payment this month. The next occurrence uses the same day or the last day of a shorter month. When the ledger opens, it catches up on missed months. Editing or deleting a recorded payment changes that entry alone. Stop the schedule in Settings and create a new one to change future payments.
- **Savings goals** are on Home below the recent transactions. Enter a target and update the total saved. This tracks progress independently of income and expenses.
- **Custom income and expense categories** can be added using the + beside the category chips on the transaction form. Reorder saves a separate order for each transaction type. Both lists also appear in transaction filters.
- **Analytics** compares each month to the previous calendar month. The current month can be incomplete.
- **Export CSV** includes every entry, including notes. The mobile share sheet lets you choose where to send it. CSV is plain text and does not include goals, schedules, preferences or budgets. CSV import preserves the currency, transactions and categories used by those transactions. Unused custom categories from the old app are not included in its CSV.
- **Optional mobile app lock** uses the phone's authentication prompt on launch and after backgrounding. It protects the interface. It does not encrypt SQLite. Device support and fallback options depend on the phone. Use test data until you verify unlocking on your device.

## Transfer from SpendSense 1.1

1. Keep the original SpendSense installed. In its Settings, select **Export CSV** and save the file somewhere you can browse on your phone.
2. Install the signed **SpendSense Next** APK. It uses Android package ID app.spendsense.next so it can coexist with the original.
3. In SpendSense Next open **Settings → Import SpendSense CSV**. Pick the file and check the transaction count and currency before tapping **Confirm import**.
4. Compare balances, recent transactions and notes with the original. Keep the original app and the CSV until you are satisfied.

An empty ledger adopts the export currency. Importing into an existing ledger requires matching currencies. Reimporting the same CSV skips matching transactions, while preserving repeated identical rows present in the export. The old export prepends an apostrophe to spreadsheet formulas. A literal leading apostrophe directly before a formula-like value is indistinguishable from that escaping in the old format.

Budgets, savings goals, recurring schedules, lock and display preferences need to be set up again. Imported historical payments do not start recurring schedules. Unused categories require re-creation.

## Screenshots

Captured from the running Expo Web app in Chromium at a 390 × 844 viewport with synthetic transactions. The Android date field uses a native picker. A fresh installation starts empty.

| Home | Transactions | Analytics |
| --- | --- | --- |
| ![Home](docs/screenshots/home.png) | ![Transactions](docs/screenshots/history.png) | ![Analytics](docs/screenshots/analytics.png) |
| Add transaction | Dark mode | Preferences |
| ![Form](docs/screenshots/form.png) | ![Dark home](docs/screenshots/dark.png) | ![Settings](docs/screenshots/settings.png) |

[Savings goal screenshot](docs/screenshots/goals.png)

## Start on Windows

Install [Node.js 24 LTS](https://nodejs.org/) and [Expo Go for Android, SDK 58](https://expo.dev/go?device=true&platform=android&sdkVersion=58). Extract the source ZIP into your Downloads directory. Open PowerShell in the extracted project folder containing package.json. Run all project commands from this folder.

~~~powershell
node --version
npm ci
npx expo start --go
~~~

Expo Go and a standalone installation have separate local databases. Installing an APK will not transfer the Expo Go ledger. The first install needs internet. npm ci uses package-lock.json to reproduce the dependency tree. Keep the terminal running, connect the Android phone and laptop to the same Wi-Fi, open Expo Go and scan the terminal QR code. Press Ctrl+C to stop the server. For later sessions just run the last command.

If PowerShell blocks npm.ps1, use npm.cmd and npx.cmd instead. If the QR code times out on campus Wi-Fi, try connecting both devices to a private network that permits devices to communicate. If Metro shows stale code, run npx expo start --go --clear. For dependency issues run npx expo install --check and inspect the reported packages before making changes.

Expo Go loads the development bundle from the laptop. The running app does its own calculations and storage locally. For independent offline launches, install a standalone build. With Android Studio, an Android SDK, the appropriate JDK and a USB debugging device configured, a local release-mode test build can be created with the following command. This native build path was not exercised here.

~~~powershell
npx expo run:android --variant release
~~~

## Features and rules

- **Home** shows the all-time balance, current calendar month income and expenses, current budget progress, plus five most recent entries. All recorded dates count toward the balance, including future dates.
- **Add transaction** accepts a positive amount, income or expense, category, description, date and optional notes. Amounts support up to ten whole digits and two decimal places.
- **Transactions** searches descriptions, notes and categories. Combine type, category and a month or exact date. Tap a row to edit or confirm deletion.
- **Monthly budget** sets a limit for the current month. Income does not refill the limit. The card turns red above the limit. Edit or remove it from Home. The next month starts without a limit.
- **Analytics** compares income and expenses, breaks expenses down by amount and percentage, and shows six months ending with the selected month. Percentages are independently rounded.
- **Settings** switches light and dark modes and INR, USD, EUR or GBP. Currency is one ledger-wide display choice. Changing it relabels amounts without converting them. Clearing data requires confirmation and includes preferences and budgets.

## Stack and architecture

Expo SDK 58, React Native 0.88.2, React 19.3, TypeScript 6, Expo Router tabs, Expo SQLite, React Native Chart Kit, React Native SVG, Expo vector icons and the community date picker. Exact resolved versions are in package-lock.json.

| Path | Responsibility |
| --- | --- |
| src/app/_layout.tsx | Mounts the store, four tabs and shared editor |
| src/app/ | Home, transaction history, analytics and settings |
| src/components/ | Shared controls, editor, platform-specific calendar and budget |
| src/hooks/store.tsx | Loads the ledger, coordinates writes and supplies a shared snapshot to screens |
| src/database/ledger.ts | Opens SQLite, migrates its schema and binds query parameters |
| src/services/finance.ts | Parses amounts, filters rows and computes totals, trends and percentages |
| src/constants/ and src/types/ | Categories, currency symbols and data definitions |
| tests/ | Node finance tests and optional Python browser test |

### Follow one save through the code

Start in src/components/Editor.tsx. The input is a string, just like input() in Python. parseAmount splits 12.50 into 12 rupees and 50 paise and returns the integer 1250. This avoids accumulating decimal floating-point errors. The Entry type describes the fields like a C struct. The database assigns an ID on insert.

The store waits for the SQL write to finish, then reads a new snapshot. React renders again when this state changes. Home and Analytics both calculate their results from that snapshot. There is no second balance stored in the database that could get out of sync. For a small personal ledger the full read keeps the code easy to inspect. Large histories would benefit from pagination and SQL aggregation.

### Database

The spendsense.db file uses PRAGMA user_version. The first launch creates schema version 1 in a transaction and migrates it to version 3. Existing version 1 installations retain their rows during the upgrade. Future migrations should upgrade each earlier version in order, preserving rows. Unsupported newer schemas trigger the storage error screen.

| Table | Columns and keys |
| --- | --- |
| transactions | id INTEGER primary key, kind, amount INTEGER, category, description, date YYYY-MM-DD, notes. Index on date and id |
| budgets | month YYYY-MM primary key, amount INTEGER |
| preferences | id fixed at 1, currency, dark as 0 or 1 |
| goals | id, name, target and saved amounts in integer minor units |
| rules | id, amount, category, description, notes, original day and next due date |
| category_lists | one ordered category list per transaction type |
| privacy | a single row when app lock is enabled, no PIN or biometric data |

The schedule update and insertions run in one SQLite transaction so an interrupted operation can roll back together. Calendar dates use local time to avoid shifting a purchase across midnight through UTC conversion. Parameters keep user-entered text separate from SQL. The database has no app-level encryption or recovery service. Use sample data while testing. Clearing storage or uninstalling may permanently erase records.

## Verification

~~~powershell
npm run typecheck
npm run lint
npm test
npx expo install --check
npx expo export --platform android
~~~

TypeScript, lint and 20 finance and SQLite tests passed during development. The export produces a JavaScript bundle, not an APK. No Android handset, emulator or iOS runtime was used.

The optional Playwright test uses a disposable Chromium profile on localhost. It passed on Expo Web, covering an empty ledger, invalid amount, both transaction types, editing, search, category filtering, deletion, a browser restart, budgets, category shares, month navigation, settings, creating and stopping a schedule, goals, custom categories, downloaded CSV contents and clearing data. Run the Expo server on port 8081 in one terminal. In a second terminal in the project folder run the following commands with Python installed.

~~~powershell
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install playwright
.\.venv\Scripts\python.exe -m playwright install chromium
.\.venv\Scripts\python.exe tests/browser.py
~~~

### Android verification checklist

Use a fresh test ledger. The original MVP was tested on Android through Expo Go. Repeat these checks for 1.1 and test the new native features.

1. Confirm the empty dashboard. Reject zero, negative, excessive precision, missing categories and blank descriptions. Cancel the native date picker.
2. Save ₹2,000 income and a ₹250 food expense today. Expect ₹1,750 balance. Set a ₹200 budget and check the ₹50 warning.
3. Edit food to ₹150. Check ₹50 remaining. Add ₹50 in Bills. Verify ₹1,800 balance, no warning at the exact limit and 75% Food, 25% Bills.
4. Move Bills to last month. Expect the same balance, ₹150 current spending and ₹50 remaining. Verify history by date, category, search and type. Delete Bills and check ₹1,850 balance.
5. Change theme, force-close, reopen and inspect data. Disable network access while running and add another transaction. Test a cold offline start separately with a standalone build.
6. Cancel a reset, verify the data remains, then confirm reset and reopen. Expect empty data, INR and light mode.

7. Add a category in Settings and a monthly payment with it. Restart twice and check for duplicates. Stop the schedule, then verify that the payment remains.
8. Save a goal and update it. Verify the ledger is unchanged. Export CSV to a private location. Test canceling and completing the device authentication prompt before relying on app lock.

## Future Android updates

Keep the standalone application ID app.spendsense.next, increment the version code and sign each release with the same private PKCS#12 keystore. Store the signing backup privately outside the source tree. The old 1.1 preview signing key does not apply to SpendSense Next.

Build with Expo prebuild and assembleRelease, keeping the source and private signing backup in separate directories. Re-sign the resulting APK with Android build-tools apksigner using the backup's spendsense-next alias. The Android preview workflow creates a test-only app with a distinct application ID. Use the workflow for previews and use your private key for installable updates of SpendSense Next.

## Roadmap

Encrypted backup and restore, more flexible schedules, automatic device testing and paginated transaction history.
