# Plan components

| Change | File |
|---|---|
| Group copies of an overdue task, age groups, what one decision writes | `overdue.ts` |
| The overdue checkbox list and its bulk actions | `OverdueCard.tsx` |
| Sort old tasks one at a time: the choices, progress, Undo, done state | `SortOldTasks.tsx` |
| Open the sort flow from another page | `overdue.ts` `requestSort` |
| The once-only "keep one of each" offer for a task open on days in a row | `TidyRepeatsOffer.tsx`, `../../lib/repeatedTasks.ts` |
| Recurring tasks and the calendar import row | `RepeatsCard.tsx` |
| The phone drawing of the Week | `PlanPhone.tsx` |
| The desktop Week page and its layout | `../../views/Plan.tsx` |

A move moves the NEWEST copy of a task and marks the older ones moved,
threaded to the first, as the tidy step does (`decideRow`, COD-715). Only a
drop the person chose writes "dropped".
Both `OverdueCard` and `SortOldTasks` call it, so they cannot disagree.
A single move onto a day that already holds the same open task writes no copy
(`migrateIn` in `store.tsx`).
