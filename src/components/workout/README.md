# `components/workout`

Pieces shared by the training pages: the phone's exercise card, and workout
mode (redesign prompt 8.4), one set at a time with the rest started for you.

## Change to file

| Change | File |
|---|---|
| The phone exercise card (counter, name, Edit, Watch, Timer) | `ExerciseCard.tsx` |
| Workout mode: the set, the exercise list, the end screen, Undo, wake lock | `WorkoutMode.tsx` |
| The rest countdown inside workout mode (Skip rest, Add 30 seconds) | `WorkoutRest.tsx` |
| The plan from a Program day or Strength rows, next exercise, rest rule and its sentence | `plan.ts` |
| What a set STORES | not here: Program `views/Program.tsx` and `program/phone/programLog.ts` `programSession`; Strength `views/Gym.tsx` and `gym/setRow.ts` `fillSet` |
| The countdown clock itself | `program/useCountdown.ts` (shared with `program/RestTimer.tsx`) |

## Rules

- Workout mode never writes the journal. It calls the page's `onSet`,
  `onUndo`, `onFinish` and `onExit`, and the page writes through the path its
  own buttons use. `WorkoutMode.test.tsx` asserts a set logged in the mode is
  stored exactly as the page stores it.
- The rest comes from `lib/rest.ts` `restFor`: 12 or more reps rest 30
  seconds, 8 to 11 rest 2 minutes, fewer rest 3 minutes, exactly 11 is
  Settings' choice, and a rest saved for the exercise wins.
- Program: the set that finishes a lift ticks it (`programDone`); Finish and
  Leave both save the session. Strength: sets go into the page's rows; Finish
  saves, Leave keeps them in Log a set until Finish session.
