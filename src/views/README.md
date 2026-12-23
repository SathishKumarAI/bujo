# Views

One file per page. A view composes and decides; its cards live under
`../components/<page>/` and its arithmetic under `../lib/`.

| Change | File |
|---|---|
| Today, both layouts (focused and classic) | `Today.tsx` (cards in `today/`) |
| Plan, week: day tiles, Coming up, the .ics import | `Plan.tsx` (parts in `../components/plan/`) |
| Plan, month: the calendar and its status line | `Monthly.tsx` |
| Plan, challenges: today's rules, the day calendar, So far | `Challenges.tsx` |
| Goals: every active goal in one roll-up | `Goals.tsx` |
| Collections: lists that do not belong to a day | `Collections.tsx` |
| The old Trackers address (a redirect: the habit grid is on Today) | `Trackers.tsx` |
| Strength: log sets quickly | `Gym.tsx` (parts in `../components/gym/`) |
| Program: the 12-week hypertrophy block and the trainer plan | `Program.tsx` |
| Cardio (view `fitness`): log a session, the week against its target | `Fitness.tsx` |
| Pickleball: log games, today's drill, the record | `Pickleball.tsx` |
| Coaching: the 12-week pickleball program and its manual | `Coaching.tsx` |
| Pull-ups: the training manual and a pull-up session | `Pullups.tsx` |
| Home workout: the 83-movement library and a home session | `HomeWorkout.tsx` |
| One training history for every sport | `History.tsx` |
| Nutrition: the day's intake | `Nutrition.tsx` |
| Cycle: the three-zone cycle page | `Cycle.tsx` (parts in `../components/cycle/`) |
| Recovery: the streak hub, local only | `NoFap.tsx` (parts in `../components/recovery/`) |
| Focus: the work timer | `Focus.tsx` |
| Mindset: practice one idea today | `Mindset.tsx` |
| Reading: the page number and the next book | `Reading.tsx` |
| Insights: six tabs of what your data means | `Insights.tsx` |
| Guides: every guide and library on one shelf | `Guides.tsx` |
| Guide: the page a stuck user opens (text in `../lib/guide.ts`) | `Help.tsx` |
| Settings: the tab shell (panels in `../components/settings/`) | `Settings.tsx` |
| The first-run choice: your own cloud folder, this device only, or the demo | `Welcome.tsx` |
| The design-system sample page (`?view=kitchen-sink`) | `KitchenSink.tsx` |
| Which view an id loads, lazily | `../App.tsx` |

## What this folder owns

Owns page composition and the cross-card state of each page. Does not own
journal state (`../store.tsx`), the shell and its navigation
(`../components/shell/`) or any shared primitive (`../components/page/`,
`../components/ui/`).
