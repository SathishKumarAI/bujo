import type { JournalData } from './types'
import type { ViewId } from '../components/shell/viewChrome'
import { labelOf, modeOf } from '../domain/activities'
import { PROGRAMS } from './programs'
import { prettyDay } from './date'

/**
 * WHAT "push" FINDS in the Search or add panel: a program day by that name,
 * then past sessions, then journal lines, newest first.
 *
 * Owns matching and ordering only; the panel (`components/CommandPalette.tsx`)
 * draws the rows and navigates. A hit names the view it opens and, for a dated
 * thing, the day, so the row can go straight there.
 */
export interface Hit {
  id: string
  label: string
  hint: string
  view: ViewId
  day?: string
}

/** Below two characters every line matches, which is noise, not search. */
export const MIN_QUERY = 2

function workoutView(activity: string): ViewId {
  if (activity === 'pickleball') return 'pickleball'
  if (activity === 'pullups') return 'pullups'
  return modeOf(activity) === 'strength' ? 'gym' : 'fitness'
}

export function searchJournal(data: JournalData, query: string, limit = 8): Hit[] {
  const q = query.trim().toLowerCase()
  if (q.length < MIN_QUERY) return []
  const has = (...xs: (string | undefined)[]) => xs.some((x) => x?.toLowerCase().includes(q))
  const hits: Hit[] = []

  // One row per program day name, from its first week: "Push, day 1" is the
  // plan; the same name in week 9 is the same plan again.
  for (const p of PROGRAMS) {
    const day = p.weeks[0]?.days.find((d) => has(d.focus))
    if (day) hits.push({ id: `prog-${p.id}-${day.day}`, label: `${day.focus}, day ${day.day}`, hint: `Open ${p.short}`, view: 'program' })
  }

  // A session NAMED for the query ("Push day") outranks one that only holds a
  // matching exercise (a home workout with push-ups in it); newest first in each.
  const named = (w: JournalData['workouts'][number]) => has(labelOf(w.activity), w.subActivity, w.split) ? 0 : 1
  const sessions = data.workouts
    .filter((w) => has(labelOf(w.activity), w.subActivity, w.split, w.notes, ...(w.setRows ?? []).map((s) => s.exercise)))
    .sort((a, b) => named(a) - named(b) || b.date.localeCompare(a.date))
  for (const w of sessions) {
    const sets = w.setRows?.length
    const size = sets ? `${sets} sets` : w.durationMin ? `${w.durationMin} min` : null
    hits.push({ id: `w-${w.id}`, label: [labelOf(w.activity), size].filter(Boolean).join(', '), hint: prettyDay(w.date), view: workoutView(w.activity), day: w.date })
  }

  const lines = data.entries.filter((e) => has(e.text)).sort((a, b) => b.date.localeCompare(a.date))
  for (const e of lines) hits.push({ id: `e-${e.id}`, label: e.text, hint: prettyDay(e.date), view: 'today', day: e.date })

  return hits.slice(0, limit)
}
