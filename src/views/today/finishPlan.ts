import { habitSkippedOn, habitValueOn } from '../../lib/stats'
import { habitsDueOn } from '../../lib/schedule'
import { todayISO } from '../../lib/date'
import type { Habit, JournalData } from '../../lib/types'
import { SCALES, type Scale } from './checkIn'
import { isViewShown } from '../../lib/trackChoices'

/**
 * FINISH THE DAY · which questions to ask, and when the button shows.
 *
 * Owns: the plan (only what is still blank, in the order of the update
 * document, Task 6) and the open request. Does NOT own the drawing
 * (`FinishDay.tsx`) or any write (the store's own helpers, called there).
 *
 * The flow's own Skip is not "Skip this day": it writes nothing, not even
 * `habitSkips`, because skipping a question costs nothing (update, Task 6).
 *
 * The plan is taken ONCE, when the flow opens. A question you answer does not
 * remove the next one, and a question you skip does not come back.
 *
 * Asked habits: due on the day, not yet marked, and a thing you DO
 * (`check`, `count`, `timer`). Not asked:
 * - a habit you avoid and a `limit`: it settles by itself (a kept day is
 *   kept without an answer, see `limitKeptOn`)
 * - a `rating`: a 1 to 5 answer, not Done or Skip
 * - a habit skipped for the day ("Skip this day" on its tile): it is not due
 *   (`habitSkippedOn`, the same rule as `dayHabitSummary`)
 *
 * "Not yet marked" is a value of 0. `habitValueOn` reads a linked habit's
 * stamp too (`lib/habitLink.ts`), so a workout that stamped Exercise is not
 * asked again, and a count at 3 of 8 was marked, so it is not blank.
 *
 * Settings › What to track (`isViewShown`): the habit steps are asked only
 * while Habits is on, the scales and sleep only while Mood is on (the
 * Check-in). The line is Today's Notes, which is always on. No step left
 * means no button and no flow (`FinishDay.tsx`).
 */
export type FinishStep =
  | { kind: 'habit'; habit: Habit }
  | { kind: 'scales'; keys: Scale[] }
  | { kind: 'sleep' }
  | { kind: 'line' }

const ASKED_TYPES = new Set(['check', 'count', 'timer'])

export function finishHabits(data: JournalData, date: string): Habit[] {
  return habitsDueOn(data, date, { includeArchived: data.settings.trackerShowArchived })
    .filter((h) => !h.avoid && ASKED_TYPES.has(h.type ?? 'check') && !habitSkippedOn(data, h, date) && habitValueOn(data, h, date) === 0)
}

export function finishSteps(data: JournalData, date: string): FinishStep[] {
  const habitsOn = isViewShown('insights-habits', data.settings)
  const moodOn = isViewShown('today-checkin', data.settings)
  const metric = data.metrics.find((m) => m.date === date)
  const keys = moodOn ? SCALES.map((s) => s.key).filter((k) => metric?.[k] == null) : []
  const line = data.memories.find((m) => m.date === date)?.text?.trim()
  return [
    ...(habitsOn ? finishHabits(data, date) : []).map((habit) => ({ kind: 'habit' as const, habit })),
    ...(keys.length ? [{ kind: 'scales' as const, keys }] : []),
    ...(moodOn && metric?.sleep == null ? [{ kind: 'sleep' as const }] : []),
    ...(line ? [] : [{ kind: 'line' as const }]),
  ]
}

/** The hour the button shows on today, local time. */
export const FINISH_HOUR = 18

/** From 6 pm on today; any time on a past day; never on a future day. */
export function finishShows(date: string, now: Date): boolean {
  const today = todayISO()
  return date < today || (date === today && now.getHours() >= FINISH_HOUR)
}

// One event, so the button, the reminder and a deep link open the same flow
// whether or not Today is already on screen.
const OPEN = 'bujo:finish-day'
export const openFinishDay = () => window.dispatchEvent(new Event(OPEN))
export function onOpenFinishDay(cb: () => void): () => void {
  window.addEventListener(OPEN, cb)
  return () => window.removeEventListener(OPEN, cb)
}
