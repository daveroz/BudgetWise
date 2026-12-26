# Budgetwise

A year's money, month by month, on the phone: the Finance Book workbook as an app, in Nova's shapes and motion and
its own colours (black, ecru, one burnt sienna accent and a muted colour for each kind of money; the car's lights in its motion, and beside them each screen putting itself together a piece at a
time: titles wiping in, figures coming into focus as they count, rows arriving one after another, and
figures that change rolling from the old amount to the new). English and Spanish, following the phone.

**Colours, 60 / 30 / 10.** Muted and earthy, each taken from the owner's own palette. The ground is dark (60%): the page
black, its cards and buttons a step or two up from it, in a warm black. Ecru is its opposite in lightness (30%, with the
open section's money colour), for words and figures only: no card, bar or button is filled with it. The tab bar is the
charts' black, and a switch's chosen cell a warm grey (`#4A463E`). Burnt sienna is the accent (10% at most): the chosen cell of a strip, the one filled button;
its lighter step, clay, draws lines and words on black (how far the pay period has run, whatever runs short). It is
never a kind of money.

A section's total is lit by one sweep of light from the top right, fading to near black behind the words: the same
shape for every kind of money, only its colours change. `tools/glow.py` draws it from the scales (`assets/glow/`).

Each kind of money has one family, in the charts and on its section's total: sand for income, navy for expenses and the
money to spend from, olive for savings, chestnut for debt, stone for funds. Each line, account or fund is a step of its
family; with more of them than the family has colours, they take colours in between (`FAMILY` in `js/app.js`). Charts
stay on the black. All twelve scales, 100 to 900, are at the top of `css/app.css`; a number is close to one lightness in
every one, so families can be swapped step for step.

**Install:** [Budgetwise.apk](https://github.com/daveroz/Budgetwise/releases/download/latest/Budgetwise.apk), the
newest build, signed with the same key every time, so each one installs over the last.

Until December 2026 the app was called Monthwise. Inside it keeps that name where a change would lose something: its
package (`app.monthwise`), so it installs over Monthwise as an update; what it keeps on the phone; and the backups' own
mark, so older backup files still restore. A Monthwise folder in Google Drive is found and renamed Budgetwise on the
next backup.

| Page | What it holds | From the workbook |
|---|---|---|
| **Planner** | One planner a year, as many years as you like (a strip of years at the top, **+** for a new one, empty or a copy of another). The year's budget capacity in twelve columns, each one its month's whole income, filled by expenses, savings and debt (in the style of a car's velocity bar: lit at its foot and dark toward its value with a thin line there, one light fixed to the axis so the same height looks the same in every month, a rust zone above 100% with no line drawn there, an axis ticked every 10% with no figures, so the chosen month's share above its column is the one number on the plot); under it, how much of the chosen month's income is assigned and what is left over. Then income, expenses, savings and debt one at a time, picked in a strip as on Balance: the group's total and its share of the income, a bar with a part for each line, and every line with its square the colour of its part (a saving also shows what it has put away from January up to the chosen month, that month included, in place of "Changes by month"); tap one to change it: the twelve months three across (two on phones under 360 px), each box with its month and weeks inside it, and above them one amount that **=** puts in every month and **−** / **+** take away from or add to every month, with an undo; every month's amount at one size, small enough for the longest to show whole. | *Planner* and *Planner 2027* |
| **Spending** | Three pay periods: the one running now, the one before it (its bills still count in what is free until they are ticked off, as a water bill paid after its month ends), and the next one (for a payday that comes early, as December's does, while this period's bills and budgets are still open): what is free to use until payday and how far through the period today is; each tracked expense's budget as a tile, with what is left; the bills to tick off once paid. **Add expense** floats at the bottom. | *Expense Control* |
| **Balance** | What is free to use until payday (what you have to spend, less the budgets left and the bills not yet paid; tap it for the sum, and for the switch that counts the next pay period too when its pay comes early, until its payday; while it does, the card shows on that period's Spending page as well); accounts; savings pots and their December estimates; funds; the salary over the years. An account, a pot or a fund takes an amount away or adds it, with an undo. | *Balance Tracker* |
| **Settings** | One backups card (Google Drive and backup files); a payday section with the next payday beside its title, moved off a weekend as set, with the day of the month (tapped on a grid of 1–31) and the weekend rule as rows. (The debt capacity share is set where it is shown, under Planner › Debt.) | |

## The workbook's formulas, as the app works them out

All of it is in [`js/model.js`](js/model.js), tested in [`tests/model.test.js`](tests/model.test.js).

- **Pay periods.** "January" is the money paid on 25 January, spent until the February payday. A payday on a
  Saturday or Sunday moves to the Friday before (Settings: or the Monday after, or not at all).
- **Weeks.** A month's weeks are the Sundays from its payday to the next, both counted:
  `NETWORKDAYS.INTL(payday, next payday, "1111110")`. 2026 has 5, 4, 4, 5, 4, 4, 5, 4, 4, 5, 4, 5.
- **Lines.** Each line is one of three kinds:
  - *Amount*: a figure per month, or a sum as in a spreadsheet (`1200000+350000`,
    `ROUNDUP(480000+(95000*1.19),-3)`), kept as typed and shown worked out;
  - *Weekly*: so much each time × times a week × the month's weeks, rounded up to the thousand if asked
    (`=ROUNDUP((B3*3)*B5,-3)`);
  - *Same as*: another line's amounts (an allowance, spent as it comes in).
- **Totals.** Income, expenses, savings and debt, each as a share of income; left over = income − (expenses +
  savings + debt); debt capacity = (salary − expenses) × 35% (Settings), and its share of the salary.
- **Budgets.** A tracked expense's budget is the planner's amount for that month, unless you set your own for the
  period. Left = budget − what was spent. One change from the workbook: an envelope
  spent past its budget counts as nothing left, rather than taking its overspend out of the others.
- **Balance.** What you have = spending accounts + savings accounts − card debt (investments such as term deposits
  are kept apart). Set aside = savings + what is left in the budgets + bills not ticked off (the last pay period's, this one's, and the next one's while it is switched on). The last period's budgets close with it; its bills stay owed until ticked. A bill paid every few months holds, between payments, every month's share since the last payment. Free = what you have − set aside.
- **Savings pots.** By December = saved + what it counts on (an account, a fund, the latest salary, an amount) +
  the planner's savings line for the paydays still ahead this year.
- **Salaries.** In date order; an estimate is the one before it plus a rise (15%).

## Bringing in the workbook

Your figures never go into this repository. To start the app with them, turn the workbook into a backup file on
your computer and restore it in the app (Settings, **Restore from a file**):

```sh
pip install openpyxl
python3 tools/import_workbook.py Finance_Book.xlsx budgetwise-backup.json
node tests/check_import.js budgetwise-backup.json     # every figure against the workbook's own
```

The importer reads both planner sheets, Expense Control (tracked expenses, budgets you changed, what was spent) and
Balance Tracker (accounts, pots, funds, salaries, bills already paid). `check_import.js` works out every figure the
app shows and compares it with what the workbook saved: 983 of them for Finance Book.

## Google Drive backups

Like a chat app: connect a Google account once (Settings, **Connect Google Drive**), pick how often (daily, weekly,
monthly) and whether only on Wi-Fi, and a copy of everything goes to a **Budgetwise** folder in that Drive, replacing
the last one (Drive keeps earlier versions for 30 days: right-click, *Manage versions*). It runs on its own, with the
app closed. On a new phone, install the app, connect the same account, and it offers the backup before anything
replaces it. Android's own phone backup keeps a copy too.

Everything sits in one **Backups** card: when the last backup went sits beside the section's title, quietly (the
round button at the head of the page backs up now); in the card, its size or what went wrong, then three rows: **Automatic backups** (how often and on which network, in one dialog), **Save
a backup file**, and **Restore** (from Google Drive or from a file). Who is signed in, and **Disconnect**, sit under the
card. Until Drive is connected, **Connect Google Drive** leads the card; in a browser, it holds the file rows only.

Every page also has a round back-up button at the top right (on the Planner, beside the +): it backs up to Drive at
once, shows a tick when the copy has landed, and says why if it failed. Until Drive is connected it opens Settings; in a
browser it saves a backup file.

The app asks for `drive.file` only: it sees the files it made, nothing else in the Drive.

**One-time setup in Google Cloud.** Google only lets an app into Drive once it knows the app. This takes ten
minutes, once, and the same project serves the trip planner too:

1. Go to [console.cloud.google.com](https://console.cloud.google.com), sign in, and create a project (for example
   "My apps").
2. *APIs & Services → Library*: find **Google Drive API** and press **Enable**.
3. *Google Auth Platform* (or *OAuth consent screen*): **Get started**; app name "Budgetwise" (one set up as
   "Monthwise" works as it is), your email as support and contact; audience **External**. Under *Data access*,
   **Add or remove scopes** and add `https://www.googleapis.com/auth/drive.file`. Under *Audience*, press **Publish
   app** (it goes straight to *In production*: `drive.file` needs no review by Google). Left in *Testing*, only test
   users can connect and Google asks again every week.
4. *Clients* (or *Credentials → Create credentials → OAuth client ID*): type **Android**.
   - Budgetwise: package name `app.monthwise` (from its first name, Monthwise)
   - Trip planner: another Android client, package name `app.tripplanner`

   Both apps are signed with the same key, so both take the same SHA-1:
   `91:9B:91:9C:A5:92:C2:3E:43:61:96:1D:FE:1B:06:EE:3E:AA:04:28`. (Google still wants a client per package name.)

   No client secret or file to download: Google recognises the app by its package and signing key. If the setup is
   missing, the app's Settings say so and show the package name and SHA-1 to type in. Each build's summary on the
   Actions tab shows the SHA-1 too.

## Building

GitHub Actions builds the APK on every push ([`.github/workflows/build.yml`](.github/workflows/build.yml)): it runs
the tests, signs the APK and, on `main`, publishes it to the *latest* release. One repository secret signs it:

- **SIGNING_KEYSTORE_BASE64**: the very same secret as the trip planner's
  ([daveroz/Finance_App](https://github.com/daveroz/Finance_App)): the keystore's password, a colon, then the
  keystore in base64, on one line. One key signs both apps; the build reads the key's name from the keystore, so
  nothing else needs setting. The keystore is kept outside the repository, never in it. Add it under *Settings →
  Secrets and variables → Actions → New repository secret*.

Without it, builds are signed with a throwaway key: they install, but not over a signed one, and Google Drive won't
know them.

One more secret unlocks Futura 100, the app's typeface: a licensed font, so it is never readable in the repository.
`.github/futura100.tar.enc` holds its four Latin cuts (Text Book, Text Medium, Bold, and Medium for figures) locked
with AES-256, and **FUTURA100_KEY** (one short line) is the key the build uses to unlock them into the APK. The build
checks each font comes out whole. Without the key the APK shows Jost, as the web app does.

## Working on it

```sh
python3 -m http.server 8080      # the web app at http://localhost:8080 (backups to a file; Drive is in the APK)
npm test                         # the formulas and the translations
python3 tools/app_icon.py budget res android/app/src/main/res     # the app icon, from Nova's family
```

- `js/model.js`: the arithmetic; `js/store.js`: what is kept, and backups; `js/app.js`: the pages;
  `js/i18n.js`: English and Spanish; `js/motion.js`, `js/morph.js`: Nova's motion and patching.
- `android/`: the app around the page (a WebView serving the bundled files), with the Drive backups in
  `DriveBackup.java` and the schedule in `BackupJob.java`.
- `vendor/nova/icons/icons.js`: Nova 2's line icons, from [Nova_Visuals](https://github.com/daveroz/Nova_Visuals).
- Fonts: Futura 100 (TypeTogether, licensed: in the repository only locked, unlocked into the APK by its key, see above;
  `fonts/futura100-*` is ignored); Jost (SIL Open Font License, `fonts/JOST-OFL.txt`) where Futura 100 is missing.
