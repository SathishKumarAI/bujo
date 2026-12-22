import { fullLabelOf } from '../domain/activities'
import { splitMeta } from './fitness'
import { repsOf } from './pullups'
import { addDays } from './date'
import type { JournalData, PickleballSession, Workout } from './types'

/**
 * ONE TRAINING HISTORY, the data (round two redesign, 8.6).
 *
 * Owns: which kind a stored session is, its one-line summary, and the
 * newest-first list the History page draws. Reads the journal only; every
 * edit goes through the page that owns the record's editor
 * (`views/History.tsx` mounts those editors, it does not write its own).
 *
 * A kind is decided the way each page already decides it, so a session shows
 * under the same name here as on its page:
 *
 * | Kind | Rule | Same as |
 * |---|---|---|
 * | pullups | `activity === 'pullups'` | `views/Pullups.tsx` |
 * | home | `activity === 'homeWorkout'` | `views/HomeWorkout.tsx` |
 * | strength | has a `split` | `components/gym/Review.tsx` |
 * | cardio | every other workout | Cardio's record (`sessionsInMode`) |
 * | pickleball | `data.pickleball` | `views/Pickleball.tsx` |
 *
 * A "played 45 minutes" pickleball logged from Cardio is a `Workout` and so
 * reads as cardio here, as it does on Cardio: the two records are different
 * on purpose (`sections.ts`).
 */
export const KINDS = [
  { id: 'cardio', label: 'Cardio and sport' },
  { id: 'strength', label: 'Strength' },
  { id: 'pullups', label: 'Pull-ups' },
  { id: 'home', label: 'Home workout' },
  { id: 'pickleball', label: 'Pickleball' },
] as const
export type Kind = (typeof KINDS)[number]['id']

/** The When menu. `null` days is all time. */
export const WHEN = [
  { id: '30', label: 'Last 30 days', days: 30 },
  { id: '90', label: 'Last 90 days', days: 90 },
  { id: '365', label: 'Last year', days: 365 },
  { id: 'all', label: 'All time', days: null },
] as const
export type When = (typeof WHEN)[number]['id']

export type HistoryRow =
  | { kind: Exclude<Kind, 'pickleball'>; id: string; date: string; title: string; detail: string; workout: Workout }
  | { kind: 'pickleball'; id: string; date: string; title: string; detail: string; session: PickleballSession }

export function kindOf(w: Workout): Exclude<Kind, 'pickleball'> {
  if (w.activity === 'pullups') return 'pullups'
  if (w.activity === 'homeWorkout') return 'home'
  if (w.split) return 'strength'
  return 'cardio'
}

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`

function workoutRow(w: Workout): HistoryRow {
  const kind = kindOf(w)
  const min = w.durationMin != null ? `${w.durationMin} min` : ''
  if (kind === 'pullups') return { kind, id: w.id, date: w.date, workout: w, title: 'Pull-ups', detail: `${repsOf(w.sets)} reps` }
  if (kind === 'home') {
    return { kind, id: w.id, date: w.date, workout: w, title: 'Home workout', detail: [plural(w.sets.length, 'exercise'), min].filter(Boolean).join(', ') }
  }
  if (kind === 'strength') {
    const working = (w.setRows ?? []).filter((r) => r.exercise?.trim() && r.kind !== 'warmup').length
    return { kind, id: w.id, date: w.date, workout: w, title: splitMeta(w.split).label, detail: plural(working || w.sets.length, 'set') }
  }
  return { kind, id: w.id, date: w.date, workout: w, title: fullLabelOf(w.activity, w.subActivity), detail: min || 'Cardio' }
}

function pickleRow(p: PickleballSession): HistoryRow {
  const score = p.gamesWon || p.gamesLost ? `Won ${p.gamesWon}, lost ${p.gamesLost}` : 'No score'
  return { kind: 'pickleball', id: p.id, date: p.date, session: p, title: 'Pickleball', detail: score }
}

/**
 * Every training session, newest first, narrowed by kind and window.
 *
 * `today` is passed in so the window is testable. A session dated after today
 * (a typo, or a clock change) stays in every window rather than vanishing.
 */
export function trainingHistory(data: JournalData, kind: Kind | 'all', when: When, today: string): HistoryRow[] {
  const days = WHEN.find((w) => w.id === when)?.days ?? null
  const from = days == null ? '' : addDays(today, -(days - 1))
  const rows = [...(data.workouts ?? []).map(workoutRow), ...(data.pickleball ?? []).map(pickleRow)]
  return rows
    .filter((r) => (kind === 'all' || r.kind === kind) && r.date >= from)
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
}
