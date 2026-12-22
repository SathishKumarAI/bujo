import type { LoggedSet } from './plan'

/**
 * WORKOUT MODE, KEPT ACROSS A CLOSED APP: which exercise, which set, the
 * numbers typed and when the rest ends, under `bujo.ui.workout`.
 *
 * UI state, not journal data: it never syncs, ⌘Z never steps through it, and
 * it is the same family as every other `bujo.ui.*` key (`lib/useStickyState`).
 * One workout at a time, so one key. A page offers "Resume workout" only for
 * its own `page` and only on the `day` it was written; Finish and Leave clear it.
 *
 * DOES NOT hold what is stored: each set the mode logged was already written
 * through the page's own path (`WorkoutMode`'s rule), and a page whose sets
 * live in local React state (Strength's rows, Home workout's list) keeps them
 * in `extra` so it can put them back before reopening the mode.
 */
export const WORKOUT_KEY = 'bujo.ui.workout'

export type WorkoutPage = 'program' | 'gym' | 'pullups' | 'homeworkout'

export interface SavedWorkout {
  page: WorkoutPage
  /** `todayISO()` when written. */
  day: string
  /** The plan's names; a page whose plan has changed since does not resume. */
  names: string[]
  start: number[]
  log: (LoggedSet & { id: number })[]
  at: number
  edits: Record<number, { weight?: string; reps?: string }>
  /** `end` is epoch milliseconds, so a rest keeps counting while the app is shut. */
  rest: { key: number; end: number; seconds: number; why: string; next: string; exercise: string } | null
  /** The page's own state to restore first (rows, items, the day to log). */
  extra?: unknown
}

/** The saved workout for this page, from today, else null. Never throws. */
export function readWorkout(page: WorkoutPage, today: string, names?: string[]): SavedWorkout | null {
  try {
    const w = JSON.parse(localStorage.getItem(WORKOUT_KEY) ?? 'null') as SavedWorkout | null
    if (!w || w.page !== page || w.day !== today || !Array.isArray(w.log) || !Array.isArray(w.start)) return null
    if (names && names.join('\n') !== w.names.join('\n')) return null
    return w
  } catch { return null }
}

export function writeWorkout(w: SavedWorkout): void {
  try { localStorage.setItem(WORKOUT_KEY, JSON.stringify(w)) } catch { /* private mode: no resume */ }
}

export function clearWorkout(): void {
  try { localStorage.removeItem(WORKOUT_KEY) } catch { /* nothing to clear */ }
}

/** A rest's deadline, `seconds` from now. Called from Set done's tap handler. */
export const restEnd = (seconds: number) => Date.now() + seconds * 1000
