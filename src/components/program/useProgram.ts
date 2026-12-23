import { useState } from 'react'
import { useJournal } from '../../store'
import { todayISO } from '../../lib/date'
import { useStickyState } from '../../lib/useStickyState'
import { PROGRAM_PICK_KEY } from '../shell/training'
import {
  PROGRAMS, allDays, dayComplete as isDayComplete, dayStats, daysComplete, exerciseKey, resumeAt,
  type Program,
} from '../../lib/programs'

/**
 * One program, one cursor, one set of actions — everything a view needs to
 * render a program without re-deriving where you are.
 *
 * This was the top half of `ProgramTracker`, and it moved because the Program
 * view now spreads the same program across three zones (a map, a day list, a
 * session panel) instead of one card. Three siblings cannot share `useState`
 * held inside a fourth, and copying the derivations into the view is how the
 * pull-up data module went dead (see CLAUDE.md).
 */
export function useProgram(only?: string | readonly string[]) {
  const { data, setSettings } = useJournal()
  const ids = only === undefined ? null : typeof only === 'string' ? [only] : only
  const programs = ids ? PROGRAMS.filter((p) => ids.includes(p.id)) : PROGRAMS
  // Remembered when there is a choice (Program: Hypertrophy or Trainer); a
  // single pinned program has nothing to remember.
  const [pid, setPid] = useStickyState<string>(programs.length > 1 ? PROGRAM_PICK_KEY : null, programs[0].id, programs.map((p) => p.id))
  const p: Program = programs.find((x) => x.id === pid) ?? programs[0]
  const done = data.settings.programDone ?? []
  const actuals = data.settings.programActuals ?? {}
  const doneOn = data.settings.programDoneOn ?? {}
  /** Date the lifts newly ticked now, so a ticked lift can fill a linked Exercise habit. Old dates stay. */
  const datedNow = (keys: string[]) => {
    const next = { ...doneOn }
    for (const k of keys) if (!done.includes(k)) next[k] = todayISO()
    return next
  }

  // Open where you left off, not at week 1 day 1. Lazy initialisers, so this
  // reads stored progress once on mount and never fights you afterwards: it is
  // a starting point, not a controller. Re-deriving it on every render would
  // yank the grid out from under you the moment you ticked the last exercise of
  // the day you were looking at.
  const [week, setWeek] = useState(() => resumeAt(p, done).week)
  const [day, setDay] = useState(() => resumeAt(p, done).day)
  // The pick can change from OUTSIDE this hook: on a desktop the Body
  // training row writes the same sticky `program.pick`. Same rule as mount
  // and as `pickProgram`: a new program opens on its own next day. Adjusted
  // during render (not in an effect) so the old program's cursor never paints.
  const [seen, setSeen] = useState(p.id)
  if (seen !== p.id) {
    setSeen(p.id)
    const at = resumeAt(p, done)
    setWeek(at.week)
    setDay(at.day)
  }

  const curWeek = p.weeks.find((w) => w.week === week) ?? p.weeks[0]
  const cur = curWeek.days.find((x) => x.day === day) ?? curWeek.days[0]
  const key = (i: number) => exerciseKey(p.id, week, cur.day, i)

  const dayComplete = (w: number, dy: number) => isDayComplete(p, w, dy, done)
  const weekComplete = (w: number) =>
    (p.weeks.find((x) => x.week === w)?.days ?? []).every((d) => dayComplete(w, d.day))

  const days = allDays(p)
  const totalDays = days.length
  const doneCount = daysComplete(p, done)
  const stats = dayStats(p, week, cur.day)

  // Where the program itself says you are, as opposed to what you are looking
  // at. The two are the same on arrival and diverge the moment you browse.
  const resume = resumeAt(p, done)
  const browsing = resume.week !== week || resume.day !== day

  const curDone = cur.exercises.map((_, i) => done.includes(key(i)))
  const curDoneCount = curDone.filter(Boolean).length
  const allCurDone = cur.exercises.length > 0 && curDoneCount === cur.exercises.length

  /** A program's weeks are blocks when it labels them, plain weeks when it does not. */
  const unit = curWeek.label ? 'Block' : 'Week'

  function goTo(w: number, d: number) {
    setWeek(w)
    setDay(d)
  }

  /** Switching lands on that program's next day (the `seen` check above). */
  function pickProgram(id: string) {
    setPid(id)
  }

  function toggleEx(i: number) {
    const k = key(i)
    setSettings({ programDone: done.includes(k) ? done.filter((x) => x !== k) : [...done, k], programDoneOn: datedNow([k]) })
  }

  function toggleAll() {
    const keys = cur.exercises.map((_, i) => key(i))
    const all = keys.every((k) => done.includes(k))
    setSettings({ programDone: all ? done.filter((k) => !keys.includes(k)) : [...new Set([...done, ...keys])], programDoneOn: datedNow(keys) })
  }

  function setActual(i: number, val: string) {
    const next = { ...actuals }
    if (val.trim()) next[key(i)] = val
    else delete next[key(i)]
    setSettings({ programActuals: next })
  }

  /**
   * A day logged in one write: the lifts that got sets are ticked and their
   * actuals recorded. One `setSettings`, because `toggleEx` and `setActual`
   * each spread the `done`/`actuals` of THIS render — called in a loop, every
   * call but the last is overwritten.
   */
  function logDay(results: { i: number; actual: string }[]) {
    const keys = results.map((r) => key(r.i))
    const next = { ...actuals }
    for (const r of results) if (r.actual) next[key(r.i)] = r.actual
    setSettings({ programDone: [...new Set([...done, ...keys])], programActuals: next, programDoneOn: datedNow(keys) })
  }

  return {
    p, programs, pid, pickProgram,
    week, day, curWeek, cur, unit, goTo,
    days, totalDays, doneCount, stats,
    resume, browsing,
    done, actuals, curDone, curDoneCount, allCurDone,
    dayComplete, weekComplete,
    key, toggleEx, toggleAll, setActual, logDay,
  }
}

export type ProgramState = ReturnType<typeof useProgram>
