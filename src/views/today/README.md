# Today

| Change | File |
|---|---|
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
