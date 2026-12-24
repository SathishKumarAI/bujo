# `components/workout`

Pieces shared by the training pages: the phone's exercise card, and workout
mode (redesign prompt 8.4), one set at a time with the rest started for you.
Workout mode is on Program, Strength, Pull-ups and Home workout.

## Change to file

| Change | File |
|---|---|
| The phone exercise card (counter, name, Edit, Watch, Timer, How to do it) | `ExerciseCard.tsx` |
| The How to do it card (Task 13): workout mode, the program lists, the home library | `HowTo.tsx`; its lines `lib/howTo.ts` |
| Workout mode: the set, the exercise list, the end screen, Undo, wake lock, the manual rest clock | `WorkoutMode.tsx` |
| The rest countdown inside workout mode (Skip rest, Add 30 seconds) | `WorkoutRest.tsx` |
| The plan from a Program day or Strength rows, next exercise, rest rule and its sentence | `plan.ts` |
| Resume after the app closes: what is kept under `bujo.ui.workout`, today only | `resume.ts` |
| What a set STORES | not here: Program `views/Program.tsx` and `program/phone/programLog.ts` `programSession`; Strength `views/Gym.tsx` and `gym/setRow.ts` `fillSet`; Pull-ups `views/Pullups.tsx` and `pullups/logDay.ts` `logPullupDay`; Home workout `views/HomeWorkout.tsx` `logSession` |
| The countdown clock itself | `program/useCountdown.ts` (shared with `program/RestTimer.tsx`) |

## Rules

- How to do it shows approved lines only (`lib/howTo.ts`). In workout mode
  it is open on the first set of an exercise never logged, one line after
  that, and sits below Set done on a desktop and above the sticky Set done
  bar on a phone, so it never covers the button. The safety line shows
  until the first set of each workout. Swap works on Home workout only
  (`onSwap`); other pages show the easier and harder names without it.

- Workout mode never writes the journal's records. It calls the page's
  `onSet`, `onUndo`, `onFinish` and `onExit`, and the page writes through the
  path its own buttons use. `WorkoutMode.test.tsx` (Program, Strength) and
  `WorkoutMode.more.test.tsx` (Pull-ups, Home workout) assert a workout
  logged in the mode is stored exactly as the page stores it.
- The one write the mode makes itself: Add 30 seconds saves the longer rest
  in `settings.restByExercise`, exactly as Strength's `RestTimer` +30s does.
- The rest comes from `lib/rest.ts` `restFor`: 12 or more reps rest 30
  seconds, 8 to 11 rest 2 minutes, fewer rest 3 minutes, exactly 11 is
  Settings' choice, and a rest saved for the exercise wins.
- `noRest`: the plan prescribes no rest (Pull-ups' Starting From Zero). The
  mode says so and offers a clock you start by hand (`RestClock`, counting
  up) instead of a countdown.
- `input` on an exercise: unset is weight and reps; `reps` is reps only (the
  pull-up assessment); `none` is one tap per set, for a page that stores the
  plan and not per-set numbers (Home workout).
- Program: the set that finishes a lift ticks it (`programDone`); Finish and
  Leave both save the session. Strength: sets go into the page's rows; Finish
  saves, Leave keeps them in Log a set until Finish session. Pull-ups: nothing
  is written until Finish or Leave, which log the day. Home workout: Finish
  logs the exercises that got a set (all of them when none did); Leave keeps
  the session on the page.
- Resume: every change is written to `bujo.ui.workout` (UI state, never
  synced). A page offers Resume workout only for its own workout from today;
  Program and Pull-ups also need the day's exercises unchanged. Finish and
  Leave clear it. Strength and Home workout keep their local session in
  `extra` and put it back first. A
  running rest keeps its deadline; the manual clock does not survive a reload.
