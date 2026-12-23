# Today

| Change | File |
|---|---|
| Which card is on which tab (Day, Check-in, Tasks, Notes, Trends), the two columns | `../Today.tsx` `TodayFocused` |
| The tab row, its labels, which tab a phone drops or adds (`desktopOnly`, `phoneOnly`) | `../../components/shell/sections.ts` (`today` section) |
| A tab's view id and its `?view=today&tab=` form | `../../App.tsx`, `../../lib/deepLink.ts` |
| The day's header part: the date, where the day stands, the habit ring, the stepper, Next up | `TodayHeader.tsx` |
| The backup reminder row above the cards | `../../components/BackupNudge.tsx` |
| Which one Next up suggestion shows, and its words | `nextUp.ts` (a due backup is added by `TodayHeader`, from `components/useBackupNudge.ts`) |
| The day's tasks as checkbox rows, the task's inline edit form (one open at a time), Add task, Carry forward | `LogCard.tsx` |
| Mood, stress, energy, sleep and what shaped the day | `CheckInCard.tsx` (one scale: `ScaleRow`; the words of the scales and the usual sleep: `checkIn.ts`) |
| Finish the day: the button, the dialog (a desktop) or sheet (a phone), each question's drawing | `FinishDay.tsx` |
| Finish the day: which questions it asks, the 6 pm rule, the open event | `finishPlan.ts` (the `?finish=1` link: `../../lib/deepLink.ts`; the reminder's action: `../../components/ReminderBanner.tsx`) |
| The day's one line (the memory text and photo) and its gratitude line | `OneLineCard.tsx` |
| The classic layout's dateline (`DayMasthead`, `DayHeader`) and rapid-log card | `cards.tsx` |

## What this folder owns

Owns the cards of the Today page. Does not own the page wiring
(`../Today.tsx`), how a line is parsed (`CaptureBar`), a non-task row
(`EntryRow`) or the header bar itself (`PageHeader`). No card here holds day
state: each one takes `date` from the route cursor.

## The tabs

The focused layout is four header tabs on a desktop and four on a phone, so
no tab needs a scroll at a desktop window or at 390x844 (owner,
2026-12-22). Each tab is a view id; one component draws all of them, and the
day cursor is shared, so a tab switch keeps the date.

| Tab | View id | Holds |
|---|---|---|
| Day (Habits on a phone) | `today` | Habits, How are you? (a phone: Habits only, six tiles before "Show N more") |
| Check-in (phone only) | `today-checkin` | How are you? A desktop draws Day here, which holds it |
| Tasks (Log on a phone) | `today-tasks` | Today's log (`#today-log`), Today's plan |
| Notes | `today-notes` | One line, Fasting |
| Trends (desktop only) | `today-trends` | stat bar, trend charts, Month and archive. A phone draws Day here |

How a phone tab fits one screen, without hiding a field:

| Change | Where |
|---|---|
| No margin under the header, no Next up reason line (it stays the button's description) | `TodayHeader.tsx` |
| `gap-4` between cards, no box for an empty column | `../Today.tsx` `TwoColumns` |
| `gap-2` between the check-in rows | `CheckInCard.tsx` |
| A two-row textarea, `gap-3` under it | `OneLineCard.tsx` |
| Start fast beside its links, the fast question beside its answers | `../../components/FastingCard.tsx` |
| `mt-2` / `mt-3` around the log's second list and Add task | `LogCard.tsx` |

Measured with the demo journal: the four phone tabs end at 730, 775, 778
and 771px against the tab bar's top at 784. The backup reminder adds 68px
(52 plus a gap), so with it showing a phone tab can still scroll.

The classic layout (`settings.layout === 'classic'`) is one page. Its tab
row is hidden by the `focused` gate, and every tab address draws it.
