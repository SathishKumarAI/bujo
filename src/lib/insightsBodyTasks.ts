import type { JournalData } from './types'
import { labelOf } from '../domain/activities'
import { SPLITS } from './fitness'
import { addDays, fromISODay, MONTHS } from './date'

/**
 * INSIGHTS · TRAINING AND TASKS, the arithmetic behind the two short tabs
 * (sub-screen review, "Insights pages").
 *
 * OWNS: names and dates in words, the ranked list of what you train (small
 * kinds folded into "Other"), the weekly minutes and their best week, the
 * three-part task split, and trimming a trend's empty lead.
 * DOES NOT OWN: what the cards draw (`components/insights/BodyTasks.tsx`) or
 * which tab holds them (`lib/insightsFilter.ts`).
 *
 * Pure on purpose: every rule the brief states as a number ("three sessions
 * or fewer", "starts at the first week with data") is a test here.
 */

/** "Nov 3": a short date in words, never "11-03". */
export function shortDate(iso: string): string {
  const d = fromISODay(iso)
  return `${MONTHS[d.getMonth()].slice(0, 3)} ${d.getDate()}`
}

/**
 * The name a person reads for a workout kind: a split ("Full body"), an
 * activity ("Home workout"), or, for a key neither knows, the key in words
 * ("homeWorkout" to "Home workout") rather than the code.
 */
export function kindName(key: string): string {
  const split = SPLITS.find((s) => s.id === key)
  if (split) return split.label
  const label = labelOf(key)
  if (label !== key) return label
  const words = key.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').trim().toLowerCase()
  return words.charAt(0).toUpperCase() + words.slice(1)
}

/**
 * Ranked kinds, most sessions first, every kind with `small` sessions or
 * fewer folded into one "Other" row at the end (twelve colors on a ring
 * became this). A lone small kind keeps its own name: an "Other" of one
 * hides a name and saves no row.
 */
export function rankKinds(splits: { split: string; count: number }[], small = 3): { name: string; count: number }[] {
  const named = splits.map((s) => ({ name: kindName(s.split), count: s.count }))
  // Two keys can share a name ("other" the split and "other" the activity).
  const merged = new Map<string, number>()
  for (const s of named) merged.set(s.name, (merged.get(s.name) ?? 0) + s.count)
  const rows = [...merged].map(([name, count]) => ({ name, count }))
  const big = rows.filter((r) => r.count > small && r.name !== 'Other')
  const rest = rows.filter((r) => !big.includes(r))
  big.sort((a, b) => b.count - a.count)
  if (rest.length === 1) return [...big, rest[0]]
  const other = rest.reduce((n, r) => n + r.count, 0)
  return other > 0 ? [...big, { name: 'Other', count: other }] : big
}

/**
 * Training minutes in seven-day windows ending today, oldest first. Counts
 * workouts AND pickleball, the same rows `weeklyActiveMinutes` counts, so the
 * last window is the number the weekly target is judged against.
 */
export function minutesByWeek(data: JournalData, today: string, weeks = 8): { start: string; end: string; minutes: number }[] {
  const sessions = [...data.workouts, ...(data.pickleball ?? [])]
  const out: { start: string; end: string; minutes: number }[] = []
  for (let w = weeks - 1; w >= 0; w--) {
    const end = addDays(today, -w * 7)
    const start = addDays(end, -6)
    const minutes = sessions.filter((s) => s.date >= start && s.date <= end).reduce((n, s) => n + (s.durationMin ?? 0), 0)
    out.push({ start, end, minutes })
  }
  return out
}

/**
 * The indices of the best week. More than one on a tie, because a tie is not
 * a winner and the chart must not pick one by position. Empty when nothing
 * was logged at all.
 */
export function bestWeeks(values: (number | null)[]): number[] {
  const max = Math.max(0, ...values.map((v) => v ?? 0))
  if (max === 0) return []
  return values.flatMap((v, i) => (v === max ? [i] : []))
}

/** A trend from its first week with data: no row of empty points before it. */
export function fromFirstData<T>(rows: T[], has: (r: T) => boolean): T[] {
  const i = rows.findIndex(has)
  return i < 0 ? [] : rows.slice(i)
}

/**
 * Where the tasks stand, in three parts. Started counts as open (it is not
 * done and not moved); dropped is outside all three and returned on its own
 * so the card can say it rather than hide it.
 */
export function taskParts(data: JournalData): { done: number; open: number; moved: number; dropped: number; total: number } {
  const p = { done: 0, open: 0, moved: 0, dropped: 0 }
  for (const e of data.entries) {
    if (e.type !== 'task') continue
    if (e.status === 'done') p.done++
    else if (e.status === 'migrated') p.moved++
    else if (e.status === 'dropped') p.dropped++
    else p.open++
  }
  return { ...p, total: p.done + p.open + p.moved }
}

const SMALL: Record<number, string> = { 2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six', 7: 'seven', 8: 'eight', 9: 'nine', 10: 'ten' }

/** One plain sentence for the share done. */
export function doneSentence(done: number, total: number): string {
  if (total === 0 || done === 0) return 'None of them are done yet.'
  if (done === total) return 'All of them are done.'
  if (done * 2 >= total) return 'More than half of them are done.'
  const n = Math.round(total / done)
  return `About one task in ${SMALL[n] ?? n} gets done.`
}

/** "Up 8%", "Down 12%", "Same": a change in words, or null with no base. */
export function changeWord(now: number, before: number): { word: 'Up' | 'Down' | 'Same'; pct: number } | null {
  if (before <= 0) return null
  const pct = Math.round(((now - before) / before) * 100)
  return { word: pct > 0 ? 'Up' : pct < 0 ? 'Down' : 'Same', pct: Math.abs(pct) }
}

/** This calendar week's closed share and the week before's, from `taskCompletionByWeek`. */
export function closedShare(weeks: { pct: number | null }[]): { now: number | null; prev: number | null } {
  const [prev, now] = weeks.slice(-2)
  return { now: now?.pct ?? null, prev: prev?.pct ?? null }
}
