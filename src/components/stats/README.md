# `components/stats`

Panels that belong to the Stats page — the cluster's *record*. They live here
rather than in `views/Stats.tsx` because that file is already near the 500-line
ceiling, and each of these is one self-contained subject.

| Change | File |
|---|---|
| Weekday mood chart, weekday/weekend split, mood stability | `MoodAnalytics.tsx` |
| Days left in the month and the year, logged so far, pace | `PaceCard.tsx` (maths in `../../lib/pace.ts`) |
| Habit mood, consistency, streaks (were `HabitAnalytics.tsx`) | `../insights/habitsTab.tsx` |
| Year so far, month index, personal records (were `LifetimeCards.tsx`) | `../insights/recordsTab.tsx` |
| Which fold each sits in | `../../views/Stats.tsx` |

These arrived from Insights under BUJO-281; see
`docs/redesign/17-insights-ia.md` for why. Rules that keep them honest:

- **`PaceCard` is the exception to "returns null when empty"** — it is a
  calendar fact, so it is the same card on day one as on day three hundred, and
  an empty journal is exactly when "26 days left" is worth reading.
- **Each reads `useJournal()` itself** and returns `null` when it has no data,
  so the fold hosting it degrades to whatever else is in there rather than
  rendering an empty frame.
- **They do not add folds.** `MoodAnalytics` renders inside an existing
  section and `PaceCard` renders open.
- The habit deep-dives that were anchored to the top of the streak board
  (`HabitAnalytics`) went in the Habits review (2026-12-22): on a journal
  whose top habit was Coffee they scored a habit you limit. Habits now has one
  consistency score for all habits together (`lib/insightsHabits.ts`).
