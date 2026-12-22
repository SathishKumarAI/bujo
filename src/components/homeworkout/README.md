# Home workout

| Change | File |
|---|---|
| Choose a routine on a desktop: one large tile per routine | `RoutineTiles.tsx` |
| Today's session on a desktop: the list a routine or an Add filled | `SessionCard.tsx` |
| Today's session on a phone: routine cards, exercise cards, the dock | `SessionPhone.tsx` |
| Correcting a session you already logged | `SessionEditor.tsx` |
| The movements you have outgrown, and the next one in each chain | `ProgressionNudge.tsx` |
| The guide panels in bar order, and the sticky key of the open one | `panels.ts` (`HW_PANELS`, `HW_PANEL_KEY`) |
| Which review panel is on screen, behind one bar | `Review.tsx` |
| The catalogue and its three facets (through `filterExercises`) | `ExerciseLibrary.tsx` |
| The manual's chapters as bodies: families, programming, equipment, sources | `Manual.tsx` |
| What the view imports from this folder | `index.ts` |

## What this folder owns

Owns the zone pieces of the Home Workout page. Does not own journal state or
the session list two pieces touch: the view (`../../views/HomeWorkout.tsx`)
owns both. `Manual.tsx` no longer navigates: the review zone has one bar,
in `Review.tsx`.
