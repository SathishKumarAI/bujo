# Today

| Change | File |
|---|---|
| Which card is on which tab (Day, Tasks, Notes, Trends), the two columns | `../Today.tsx` `TodayFocused` |
| The tab row, its labels, which tab a phone drops | `../../components/shell/sections.ts` (`today` section) |
| A tab's view id and its `?view=today&tab=` form | `../../App.tsx`, `../../lib/deepLink.ts` |
| The day's header part: the date, where the day stands, the habit ring, the stepper, Next up | `TodayHeader.tsx` |
| Which one Next up suggestion shows, and its words | `nextUp.ts` |
| The day's tasks as checkbox rows, the task's inline edit form (one open at a time), Add task, Carry forward | `LogCard.tsx` |
| Mood, stress, energy, sleep and what shaped the day | `CheckInCard.tsx` |
| The day's one line (the memory text and photo) and its gratitude line | `OneLineCard.tsx` |
| The classic layout's dateline (`DayMasthead`, `DayHeader`) and rapid-log card | `cards.tsx` |

## What this folder owns

Owns the cards of the Today page. Does not own the page wiring
(`../Today.tsx`), how a line is parsed (`CaptureBar`), a non-task row
(`EntryRow`) or the header bar itself (`PageHeader`). No card here holds day
state: each one takes `date` from the route cursor.

## The tabs

The focused layout is four header tabs, so no tab needs a scroll at a
desktop window (owner, 2026-12-22). Each tab is a view id; one component
draws all four, and the day cursor is shared, so a tab switch keeps the date.

| Tab | View id | Holds |
|---|---|---|
| Day | `today` | Habits, How are you? |
| Tasks (Log on a phone) | `today-tasks` | Today's log (`#today-log`), Today's plan |
| Notes | `today-notes` | One line, Fasting |
| Trends (desktop only) | `today-trends` | stat bar, trend charts, Month and archive |

The classic layout (`settings.layout === 'classic'`) is one page. Its tab
row is hidden by the `focused` gate, and every tab address draws it.
