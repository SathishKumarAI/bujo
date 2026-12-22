import { dayDiff } from '../../lib/date'
import { migrationCounts, overdueBucketOf } from '../../lib/bullets'
import type { Entry } from '../../lib/types'

/**
 * THE OVERDUE PILE, AS DECISIONS (round two, Plan: Week).
 *
 * OWNS: turning open tasks dated before today into rows a person decides on,
 * and the age groups those rows sit in.
 * DOES NOT OWN: what a decision does to the journal (`OverdueCard`).
 *
 * Copies of one task are ONE row. Measured on the demo: 28 overdue tasks were
 * 13 different tasks, because a missed repeat piles up a copy a day ("Take
 * vitamins" nine times). A row keeps every copy's id, so a decision closes the
 * whole pile and not one ninth of it.
 */
export interface OverdueRow {
  key: string
  text: string
  /** Every copy, oldest first. The last one is the newest. */
  ids: string[]
  oldest: string
  important: boolean
  /** Times the newest copy's thread was moved forward before ("Moved 3 times"). */
  moved: number
}

export type AgeKey = 'ancient' | 'stale' | 'week' | 'recent'

/** Oldest first: the tasks that have waited longest are the ones to decide on. */
export const AGE_GROUPS: { key: AgeKey; label: string }[] = [
  { key: 'ancient', label: 'Over a month old' },
  { key: 'stale', label: '1 to 4 weeks old' },
  { key: 'week', label: '3 to 7 days old' },
  { key: 'recent', label: '1 or 2 days old' },
]

export function overdueRows(entries: Entry[], today: string, sortBy: 'date' | 'priority'): OverdueRow[] {
  const moved = new Map(migrationCounts(entries).map((m) => [m.current.id, m.count]))
  const rows = new Map<string, OverdueRow>()
  const open = entries
    .filter((e) => e.type === 'task' && e.status === 'open' && e.date && e.date < today)
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
  for (const e of open) {
    const key = e.text.trim().toLowerCase()
    const row = rows.get(key)
    if (row) {
      row.ids.push(e.id)
      row.important ||= e.important
      row.moved = Math.max(row.moved, moved.get(e.id) ?? 0)
    } else {
      rows.set(key, { key, text: e.text, ids: [e.id], oldest: e.date, important: e.important, moved: moved.get(e.id) ?? 0 })
    }
  }
  const list = [...rows.values()]
  return sortBy === 'priority'
    ? list.sort((a, b) => Number(b.important) - Number(a.important) || (a.oldest < b.oldest ? -1 : 1))
    : list
}

/** Rows cut into the age groups, oldest group first, empty groups left out. */
export function groupByAge(rows: OverdueRow[], today: string) {
  return AGE_GROUPS
    .map((g) => ({ ...g, rows: rows.filter((r) => overdueBucketOf(dayDiff(r.oldest, today)) === g.key) }))
    .filter((g) => g.rows.length > 0)
}
