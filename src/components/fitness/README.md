# Fitness

| Change | File |
|---|---|
| The four rows of the review bar and the line each says | `panels.ts` (`FITNESS_PANELS`) |
| Which review row is on screen, the drill-down filter, the cards per row | `Review.tsx` |
| How one aggregate is drawn: weekly load, cadence, mix, weekday, bests, milestones, training load | `Cards.tsx` |
| The last three sessions as cards, the inline editor, the weekly target | `History.tsx` |
| Cardio's "where you stand" cards beside the log on a desktop | `Standing.tsx` |
| Any number any of them shows | `../../lib/fitnessReview.ts` |

## What this folder owns

Owns the drawing of the Fitness page's review and standing cards. Does not
own the page wiring (`../../views/Fitness.tsx`, `../../views/History.tsx`) or the arithmetic
(`../../lib/fitnessReview.ts`).
