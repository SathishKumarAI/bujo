import type { JournalData } from './types'
import { todayISO } from './date'
import { activeDays } from './stats'

/**
 * INSIGHTS, RECORDS: the month index.
 *
 * Owns: which months Browse by month lists, and the days logged in each.
 * Does NOT own what counts as a logged day (`activeDays` in `stats.ts`,
 * shared with the pace card so the two never disagree).
 */

/**
 * Every month with something in it, newest first, up to and including this
 * month, with the days logged in it so far.
 *
 * The list used to be built from entry, plan and metric dates as they were,
 * so a task dated next month, or next month's plan, put January 2027 at the
 * top while the date was December 2026. A day after `today` is scheduled,
 * not logged, so it never counts and its month never appears (the same rule
 * as `loggedWeek` and `pace`). A month with a plan and no logged day still
 * appears, at 0 days, because the plan is there to open.
 */
export function monthsLogged(data: JournalData, today = todayISO()): { ym: string; days: number }[] {
  const now = today.slice(0, 7)
  const days = new Map<string, number>()
  for (const d of activeDays(data)) {
    if (d > today) continue
    days.set(d.slice(0, 7), (days.get(d.slice(0, 7)) ?? 0) + 1)
  }
  for (const m of data.monthly) if (m.ym <= now && !days.has(m.ym)) days.set(m.ym, 0)
  return [...days].map(([ym, n]) => ({ ym, days: n })).sort((a, b) => (a.ym < b.ym ? 1 : -1))
}
