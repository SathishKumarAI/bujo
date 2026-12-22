import { lastSetFor, SPLITS } from '../../../lib/fitness'
import type { ProgramDay } from '../../../lib/programs'
import type { JournalData, Settings, Split, Workout } from '../../../lib/types'
import { activityForSplit } from '../../../domain/activities'
import { newSetRow, type SetRow } from '../../gym/setRow'
import { storedSets } from '../../gym/phone/strengthHelpers'

/*
 * Program → Strength translations for logging a program day ON the Program
 * page (phone). Out of the component file for fast refresh.
 */

/**
 * The day's prescription as set rows ready to tick: one row per prescribed
 * set, reps from a "12 reps" target, weight from the last time you did the
 * lift. A target that is not reps ("30 s", "Max effort") leaves reps empty.
 */
export function planRows(day: ProgramDay, data: JournalData): SetRow[] {
  return day.exercises.flatMap((e) => {
    const n = Math.max(1, Number.parseInt(e.sets, 10) || 1)
    const reps = /rep/i.test(e.qty) ? (/^(\d+)/.exec(e.qty.trim())?.[1] ?? '') : ''
    const prev = lastSetFor(data, e.name)
    const weight = prev && prev.weight > 0 ? String(prev.weight) : ''
    return Array.from({ length: n }, () => newSetRow({ exercise: e.name, weight, reps, kind: 'working' }))
  })
}

/** "Legs (quad)" → legs, "Full body" → full; anything unnamed is `other`. */
export function splitForFocus(focus: string): Split {
  const f = focus.toLowerCase()
  return SPLITS.find((s) => s.id !== 'other' && f.includes(s.label.toLowerCase()))?.id ?? 'other'
}

/**
 * What logging a program day stores, from the sets done: the strength
 * session (`addWorkout`) and each lift's actual (`useProgram.logDay`). ONE
 * source for the phone's Log and workout mode's Finish, so the two cannot
 * store different things. Null when no set has a number.
 *
 * `held` is the phone's big timer: seconds per timed exercise.
 */
export function programSession(
  s: { p: { name: string }; unit: string; week: number; cur: ProgramDay },
  ticked: SetRow[],
  o: { unit: string; settings: Pick<Settings, 'restByExercise' | 'restAfter11'>; date: string; held?: Record<string, number[]>; rpe?: string },
): { workout: Omit<Workout, 'id'>; results: { i: number; actual: string }[] } | null {
  const { sets, setRows } = storedSets(ticked, o.unit, o.settings)
  if (sets.length === 0) return null
  const split = splitForFocus(s.cur.focus)
  const rpe = Number(o.rpe) || undefined
  return {
    workout: { date: o.date, activity: activityForSplit(split), split, sets, setRows, notes: `${s.p.name} · ${s.unit} ${s.week}, day ${s.cur.day}`, ...(rpe ? { rpe } : {}) },
    // A timed row (a plank, the treadmill) has no reps or weight, so
    // `actualOf` says nothing; its held seconds, or its ticked count, does.
    // Without this a ticked "Finisher: Treadmill" never marked the day done.
    results: s.cur.exercises
      .map((e, i) => {
        const mine = ticked.filter((r) => r.exercise === e.name)
        const actual = actualOf(mine, o.unit) || o.held?.[e.name]?.map((x) => `${x} s`).join(', ') || (mine.length ? `${mine.length} ${mine.length === 1 ? 'set' : 'sets'}` : '')
        return { i, actual }
      })
      .filter((x) => x.actual),
  }
}

/** What was done, for the program's "actual" field: "60×8, 60×8" or "8, 8". */
export function actualOf(rows: SetRow[], unit: string): string {
  return rows
    .filter((r) => r.reps || r.weight)
    .map((r) => (r.weight ? `${r.weight}${unit}×${r.reps || '?'}` : r.reps))
    .join(', ')
}

/**
 * An edit to one set carries to the sets after it that still held the old
 * value — type 50 on set 1 and sets 2 and 3 follow, the way the next set is
 * usually the same weight. A set you already changed by hand keeps its value.
 */
export function followOn(old: SetRow[], edited: SetRow[]): SetRow[] {
  if (old.length !== edited.length) return edited
  const out = edited.map((r) => ({ ...r }))
  out.forEach((r, i) => {
    for (const f of ['weight', 'reps'] as const) {
      if (r[f] === old[i][f]) continue
      for (let k = i + 1; k < out.length; k++) {
        if (out[k][f] === old[i][f]) out[k] = { ...out[k], [f]: r[f] }
      }
    }
  })
  return out
}

/** One plate jump: 5 lb, or 2.5 kg. */
export const weightStep = (unit: string) => (unit === 'kg' ? 2.5 : 5)

/**
 * What to lift today, from last time. Hit every prescribed rep last time →
 * one plate jump up (double progression); fell short → the same weight
 * again. No history → nothing to suggest.
 */
export function suggestWeight(prev: { weight: number; reps: number } | null, targetReps: number, unit: string): number | null {
  if (!prev || !(prev.weight > 0)) return null
  return targetReps > 0 && prev.reps >= targetReps ? prev.weight + weightStep(unit) : prev.weight
}
