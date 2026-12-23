import { notify } from '../../lib/notify'
import { setLines } from '../../lib/pullups'
import type { Workout } from '../../lib/types'
import type { ProgramState } from '../program/useProgram'

/**
 * LOG A STARTING FROM ZERO DAY: the one save path for the phone's Log day
 * (`ProgramDay`) and Pull-ups' workout mode, so both store the same thing.
 *
 * Writes the day to the program (ticks + "what you did", one `logDay`) and a
 * pull-up session for History. Only the assessment's number is a pull-up set;
 * the rest are notes, so the rep totals stay pull-ups. Then moves on to the
 * next day. Returns false, and says so, when nothing was done.
 *
 * `counts[i]`: sets done of exercise `i` this visit. `did(i)`: what you did,
 * as text ('' for nothing).
 */
export function logPullupDay(
  s: ProgramState,
  addWorkout: (w: Omit<Workout, 'id'>) => void,
  date: string,
  counts: number[],
  did: (i: number) => string,
): boolean {
  const setsOf = (i: number) => Math.max(1, Number.parseInt(s.cur.exercises[i].sets, 10) || 1)
  const started = s.cur.exercises.map((_, i) => i).filter((i) => (counts[i] ?? 0) > 0 || did(i).trim())
  if (started.length === 0) { notify.info('Nothing ticked yet', 'Tick what you did, then log.'); return false }
  const results = started.map((i) => ({ i, actual: did(i).trim() || `${Math.min(counts[i] ?? 0, setsOf(i))}/${setsOf(i)} sets` }))
  s.logDay(results)
  const at = s.days.findIndex((d) => d.week === s.week && d.day === s.cur.day)
  // EVERY logged day is a session in History, with what you did line by
  // line — the timer's "8 rounds of 20 s" included (owner, 2026-11-13:
  // "saving them into the history").
  const assess = s.cur.exercises.findIndex((e) => /assessment/i.test(e.name))
  const max = assess >= 0 ? Number.parseInt(did(assess), 10) : NaN
  addWorkout({
    date, activity: 'pullups', sets: max > 0 ? setLines([max]) : [],
    notes: [`${s.p.short}, day ${at + 1} of ${s.days.length}, ${s.cur.focus}`, ...results.map((r) => `${s.cur.exercises[r.i].name}: ${r.actual}`)].join('\n'),
  })
  const next = s.days[at + 1]
  notify.success(`Day ${at + 1} logged`, next ? `Next up: day ${at + 2} of ${s.days.length}, ${next.focus}` : 'That was the last day of the program.')
  if (next) s.goTo(next.week, next.day)
  return true
}
