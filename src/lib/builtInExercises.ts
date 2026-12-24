// Every exercise name the app ships, by source, in the order a person meets
// them. OWNS: that list, for the snapshot tests of `exerciseInfo.ts` and
// `exerciseMuscles.ts`. DOES NOT OWN: any exercise data. Add a new built-in
// source here and both snapshots list it.
import { PROGRAMS } from './programs'
import { HOME_EXERCISES } from './homeExercises'
import { PULLUP_PROGRESSIONS } from './pullups'
import { EXERCISE_LIBRARY } from './fitness'
import { COACH_SESSIONS, movesOf } from './coachSessions'

/** A program row as the moves it holds: "Warm-up: X" is X, "Superset: A + B" is A and B. */
function moves(row: string): string[] {
  const s = row.replace(/^(Warm-up|Finisher):\s*/, '')
  return s.startsWith('Superset:') ? s.slice('Superset:'.length).split(' + ').map((x) => x.trim()) : [s]
}

export function builtInExerciseSources(): { source: string; names: string[] }[] {
  const out = PROGRAMS.map((p) => {
    const names = new Set<string>()
    for (const w of p.weeks) for (const d of w.days) for (const x of d.exercises) for (const m of moves(x.name)) names.add(m)
    return { source: `Program: ${p.name}`, names: [...names] }
  })
  out.push({ source: 'Home workout movements (lib/homeExerciseData.ts)', names: HOME_EXERCISES.map((x) => x.name) })
  out.push({ source: 'Pull-up progressions (lib/pullups.ts)', names: PULLUP_PROGRESSIONS.map((x) => x.name) })
  out.push({ source: 'Gym exercise library (lib/fitness.ts)', names: [...EXERCISE_LIBRARY] })
  out.push({ source: 'Coach sessions (lib/coachSessions.ts)', names: [...new Set(COACH_SESSIONS.flatMap(movesOf).map((m) => m.name))] })
  return out
}
