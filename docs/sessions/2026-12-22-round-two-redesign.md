# Round two redesign, 2026-12-22

The cadence handoff (`docs/cadence-redesign.zip`, its `START-HERE.md`), phase 1
and phase 2, in one day. v1.0.0 marks the app before phase 2; v2.0.0 is phase 2.

## What shipped

| PR | What |
|---|---|
| #605 to #607 | Phase 1: corrected messages, Undo after every change and a backup card, one Search or add box |
| #608 | `cadence` theme; section colors in all 8 themes (`styles/sections.css`) |
| #609 | Solid section-color main button, soft second buttons |
| #610, #611 | Top bar (`SectionBar`) and colored `PageHeader`; the side rail deleted |
| #612 | Body: one Train tab and the training row; Challenges in Plan |
| #613, #614 | `PageHeaderSlot` (status and action in the header); titles; 44px chips and folds |
| #615 to #621 | Today; Plan; Program, Pull-ups, Home workout; Strength, Cardio, Pickleball, Coaching; Mind pages; Insights tabs and Settings; Nutrition, Recovery, Cycle |
| #622 to #624 | Workout mode; sort old tasks and the weekly review; History and Guides |
| #625 | Cycle: log any day; a forgotten day no longer splits a period |

## How it was built

| Step | How |
|---|---|
| Shared parts first | theme, button, shell and header slot by hand, so pages had one way to do each thing |
| Pages | seven agents in their own worktrees, grouped so no two touched the same files; each pushed a branch, no PR |
| Review | every branch replayed onto one stack (only its own commits), the whole tree gated locally, then stacked PRs |
| CI fixes | collected from the top PR, fixed in the branch that owned each, the chain restacked |
| Merge | bottom up, each branch rebased onto `main` before its squash; `main` diffed against the tested tree at the end: empty |

## What CI caught that local gates could not

| Failure | Cause |
|---|---|
| Habit tiles, `label-content-name-mismatch` | an `aria-label` replaced the visible words |
| Receipt scan, "ringed row MISSING" | Today's new task row dropped `data-just-captured` |
| "Conditioning" clipped at 1024 | Figtree is wider; a day number shared the tile's line |
| Mindset header clipped on a phone | the header status was `flex-1` beside two wide buttons |
| Cycle hints clipped at 1024 | the wider column (no rail) split Cycle into two columns |
| "598/150" clipped on a phone | Figtree's figures in a 90px tile |
