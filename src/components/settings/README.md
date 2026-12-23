# Settings

`views/Settings.tsx` is the tab shell — four `TabsTrigger`s and four one-line
panels. Everything else is here, one file per thing.

**This is the only destination for account and sync (COD-297).** There used to
be a `views/Account.tsx` as well, and between them they answered "who am I and
does my journal leave" twice: `CloudSyncCard` rendered on both, the local
profile was editable on both under two different nouns ("You" here, "Profile"
there), and sign-out was on one page while the passcode was on the other. The
page is retired; `?view=account` is a 301 in `lib/deepLink.ts`.

**`?view=settings&tab=<id>` opens a tab.** Read-only — clicking a tab does not
write it back, because `DeepLinkSync` already owns the query string. It exists
so a tab is linkable and, more importantly, so a gate can *reach* one: see the
tab-shell rule below.

| Change | File |
|---|---|
| A tab's name or order; the header tab pills | `../../views/Settings.tsx` |
| The Account tab's order (You, What to track, About you, Units, Workouts, Sync) | `AccountTab.tsx` |
| What to track: the six picks, Cycle and Recovery switches, the "Turn on X" line | `TrackCells.tsx` (the rule: `../../lib/trackChoices.ts` `isViewShown`) |
| The four sync facts in zone 1 of the Sync tab | `SyncStatusBar.tsx` |
| Theme, accent, text size, paper, Today cards, reset | `AppearanceTab.tsx` |
| Weather, food lookup | `ConnectionsCard.tsx` |
| The local model (Ollama) | `VoiceModelCard.tsx` |
| Cloud sync, the protection cards, advanced/self-host fold | `SyncTab.tsx` |
| Passcode / encryption at rest | `PasscodeCard.tsx` |
| PostgREST self-host fields | `SelfHostCard.tsx` |
| The record counts and coverage rows | `YourDataCard.tsx` |
| Any export or import — JSON, Markdown, CSV, `.ics`, checksum (handlers and the export lists) | `useBackup.ts` |
| How the backup rows look | `BackupCard.tsx` |
| The Apple Health import (stages, confirm, apply) | `useHealthImport.ts` |
| How the Apple Health rows look; what it reads | `AppleHealthCard.tsx`; `appleHealthReads.tsx` |
| Connected devices rows (Oura: not set up, Connect, Fetch now, Disconnect) | `HealthConnectCard.tsx` |
| The one write for a device fetch, and the fetch on open | `useHealthConnect.ts` (OAuth, tokens and fetching are `lib/import/`) |
| Demo data, erase, back to start screen | `DemoResetCard.tsx` |
| `Disclosure` (the advanced fold) | `shared.tsx` |
| Handing the browser a file; THE backup file (`downloadBackup`) | `download.ts` |
| About you / Units / Workouts (Rest after 11 reps) rows | `AccountPhone.tsx` |
| Share app and Send feedback, at the foot of every tab | `SettingsFoot.tsx` |
| Appearance rows | `AppearancePhone.tsx` |
| Every other Sync / Data card — passcode, weather & food, local model, encrypted sync, self-host, cloud folder & gist, Drive, protection, your data, tags, demo & reset, help links | its own file (rows only) |
| A row that opens a sheet of points | `../ui/infoCell.tsx` |
| How the rows look (switch size, group titles, action rows, desktop two columns) | `../../styles/phone-settings.css` |

**One drawing, every device.** `views/Settings.tsx` wraps the tabs in
`AsPhone`, so the rows are what a desktop sees too (#524); the desktop cards
were deleted in COD-571. `SettingsPhone.test.tsx` asserts the writes land in
the journal, and every destructive row asks first (COD-562).

## Rules this layout is holding up

**Every number about "how much data is there" comes from `dataSummary()` in
`lib/csv.ts`.** It used to come from two places: `YourDataCard`'s ancestor
counted four domains inline while a second card at the far end of the same tab
counted ten from `dataSummary`. Four repeated verbatim, and the fifth —
**Habits** — did not, because the tile filtered `!archived` and the pill did
not. Adding a count to this card means adding it to `dataSummary`, not to the
JSX.

**Every calendar export lives in `BackupCard`'s one `.ics` sheet.** The
events-and-birthdays file used to be a hero button while its three siblings
were folded below it, so "does this export to my calendar" had two answers.
One exception: the daily "Finish the day" reminder (`dailyReminderToICS`)
sits beside the reminder switch in `AccountPhone.tsx`, because it is the
answer to "the in-app reminder works only while Cadence is open" (Task 8).

**A tab is not free, and only one rendering gate can see past the first one
now.** `npm run a11y` visits `?view=settings&tab=feel|sync|data` directly, so
the passcode form, the cloud passphrase, every export button and the
erase-everything dialog are scanned at every theme and viewport for the first
time. `npm run space` still grades only the tab it opens on — COD-232 stays open
for that half, and any space number quoted for this view is the Account tab.

The original note, kept because its measurements are still the reason the tab
count is four:

**A tab is not free, and neither rendering gate could see that.** Both walk the
rendered DOM and a tab shell holds one panel at a time, so every space number
ever quoted for this view is the Profile tab — and axe has never scanned any
other panel (COD-232). Driven per tab with a throwaway probe, Settings was 2.7
screens of content over five tabs, three of them under half a screen: 378px,
467px and 504px of content in a 743px desktop viewport. `RemindersTab` is gone — its daily reminder is a Profile card, its
weather and food-lookup switches are `ConnectionsCard` on the Sync tab beside
the local model, which is where "what does this app talk to" was always
answered for cloud sync, self-host and Drive. Adding a fifth tab back needs a
per-tab measurement saying the content fills one.

**`download` is not in `shared.tsx`.** react-refresh only works on a file
whose exports are all components; a fourth non-component export there costs
hot reload on every card in this directory. eslint enforces it.
