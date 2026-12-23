import { lastSetFor } from '../../lib/fitness'
import { plain } from '../../lib/plain'
import { restFor, restFromReps } from '../../lib/rest'
import type { ProgramDay } from '../../lib/programs'
import type { JournalData, Settings } from '../../lib/types'
import type { SetRow } from '../gym/setRow'

/**
 * WORKOUT MODE'S ARITHMETIC (redesign prompt 8.4): what the exercises are, how
 * many sets each is done, which one is next, and how long to rest.
 *
 * OWNS: the plan shape both pages hand to `WorkoutMode`, and the pure rules.
 * DOES NOT OWN: what a set stores. Program writes through `useProgram` and
 * `programLog.programSession`; Strength writes through its own `rows` and
 * `finish()`. Workout mode only calls them, so a session logged here is the
 * session the page would have logged.
 */

/** One exercise as workout mode shows it. */
export interface WorkoutExercise {
  name: string
  /** Sets the plan asks for. */
  sets: number
  /** Sets already done when the mode opened. */
  done: number
  /** "10 to 12 reps", when the plan says; drawn as "aim for …". */
  aim?: string
  /** Where pounds and reps start: last session's numbers, else the plan's. */
  weight: string
  reps: string
  /** What is typed for a set: unset, the mode's weight and reps; `reps` only;
   *  `none`, the set is one tap (a bodyweight page that stores no numbers). */
  input?: 'reps' | 'none'
}

/** One set logged in this visit. `token` is the page's handle to undo it. */
export interface LoggedSet { i: number; weight: string; reps: string; token?: unknown }

/** Strength routines store names, not set counts; three working sets is the usual plan. */
export const STRENGTH_SETS = 3

/** Sets done per exercise: what was done before, plus this visit's. */
export const countsOf = (exs: WorkoutExercise[], log: LoggedSet[]) =>
  exs.map((e, i) => e.done + log.filter((l) => l.i === i).length)

/** The first exercise with sets left, looking forward from `from` and wrapping. -1 when all are done. */
export function nextOpen(exs: WorkoutExercise[], counts: number[], from = 0): number {
  for (let k = 0; k < exs.length; k++) {
    const i = (from + k) % exs.length
    if (counts[i] < exs[i].sets) return i
  }
  return -1
}

/** Pounds (or kilograms) times reps, over the sets that have both. */
export const liftedOf = (log: LoggedSet[]) =>
  log.reduce((a, l) => a + (Number(l.weight) || 0) * (Number(l.reps) || 0), 0)

/** "30 seconds", "2 minutes", "2 minutes 30 seconds". */
export function restWords(sec: number): string {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  const mins = m ? `${m} ${m === 1 ? 'minute' : 'minutes'}` : ''
  const secs = s ? `${s} ${s === 1 ? 'second' : 'seconds'}` : ''
  return [mins, secs].filter(Boolean).join(' ') || '0 seconds'
}

/**
 * The rest after a set, by `lib/rest.ts` (the program's rule: 12 or more reps
 * rest 30 seconds, 8 to 11 rest 2 minutes, fewer rest 3; exactly 11 is
 * Settings' "Rest after 11 reps"), and the sentence that says why.
 */
export function restAfter(exercise: string, reps: string, settings?: Pick<Settings, 'restByExercise' | 'restAfter11'>): { seconds: number; why: string } {
  const seconds = restFor({ exercise, reps, kind: 'working' }, settings)
  const n = Number(reps) || 0
  const byRule = n > 0 && restFromReps(n, settings?.restAfter11) === seconds
  return {
    seconds,
    why: byRule
      ? `You did ${n} ${n === 1 ? 'rep' : 'reps'}, so rest ${restWords(seconds)}`
      : `Rest ${restWords(seconds)} after ${exercise}`,
  }
}

/** Program's day as a plan. `done[i]` is the stored tick (`programDone`). */
export function programPlan(day: ProgramDay, data: JournalData, done: boolean[]): WorkoutExercise[] {
  return day.exercises.map((e, i) => {
    const sets = Math.max(1, Number.parseInt(e.sets, 10) || 1)
    const prev = lastSetFor(data, e.name)
    const planReps = /rep/i.test(e.qty) ? (/^(\d+)/.exec(e.qty.trim())?.[1] ?? '') : ''
    return {
      name: e.name,
      sets,
      done: done[i] ? sets : 0,
      aim: plain(e.qty),
      weight: prev && prev.weight > 0 ? String(prev.weight) : '',
      reps: prev ? String(prev.reps) : planReps,
    }
  })
}

/** Strength's open session as a plan: one exercise per name, in the order loaded. */
export function strengthPlan(rows: SetRow[], data: JournalData): WorkoutExercise[] {
  const names = [...new Set(rows.map((r) => r.exercise.trim()).filter(Boolean))]
  return names.map((name) => {
    const mine = rows.filter((r) => r.exercise.trim() === name)
    const prev = lastSetFor(data, name)
    return {
      name,
      sets: Math.max(STRENGTH_SETS, mine.length),
      done: mine.filter((r) => r.weight.trim() && r.reps.trim()).length,
      weight: prev && prev.weight > 0 ? String(prev.weight) : '',
      reps: prev ? String(prev.reps) : '',
    }
  })
}
