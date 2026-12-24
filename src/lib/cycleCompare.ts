import type { CyclePoint } from './types'
import { addDays, dayDiff } from './date'
import { ALL_FEELINGS, bleedOf, type Feeling } from './cycleDay'

/**
 * COMPARE YOUR CYCLES, and what "Coming up" may say.
 *
 * Owns: one row per cycle lined up by cycle day, the pattern rule, and the
 * items of "Coming up". Does not own the drawing (`CompareCycles.tsx`) or
 * where a cycle starts (`periodStarts` in `lib/cycleInsights.ts`).
 *
 * THE RULE (the brief, Part 3): a pattern is named only when the feeling
 * falls inside the same seven days in at least three FULL cycles. Otherwise
 * the page says it came at different times, or that three full cycles are
 * needed. It says what happened, never why, and never diagnoses.
 */

export type Flow = 'spotting' | 'light' | 'medium' | 'heavy' | 'bleeding'

export interface CompareRow {
  start: string
  /** Days in the cycle; for the cycle in progress, the days so far. */
  length: number
  current: boolean
  /** By cycle day, index 0 = day 1. */
  entries: (CyclePoint | undefined)[]
}

/** The flow drawn for a day: a bar height. `bleeding` is a day with no amount. */
export function flowOf(e: CyclePoint | undefined): Flow | null {
  const b = bleedOf(e)
  return b === 'no' || b == null ? null : b
}

/** One row per cycle, newest first. */
export function compareRows(log: CyclePoint[], starts: string[], today: string): CompareRow[] {
  const byDate = new Map(log.map((e) => [e.date, e]))
  const s = starts.filter((d) => d <= today)
  return s.map((start, i) => {
    const next = s[i + 1]
    const length = next ? dayDiff(start, next) : dayDiff(start, today) + 1
    return {
      start,
      length,
      current: !next,
      entries: Array.from({ length }, (_, d) => byDate.get(addDays(start, d))),
    }
  }).reverse()
}

/** Cycle days (1-based) on which a feeling was written down. */
export const daysWith = (r: CompareRow, f: Feeling) =>
  r.entries.flatMap((e, i) => (f.has(e) ? [i + 1] : []))

export const FULL_NEEDED = 3
export const WINDOW_DAYS = 7
/** The most full cycles the rule and the chart look at. */
export const SHOWN = 6

export interface Pattern {
  text: string
  /** Set only when a pattern is named. */
  window: { lo: number; hi: number; hits: number } | null
  /** Full cycles looked at. */
  full: number
}

/** The full cycles the rule may use: finished, not left out, newest six. */
export function fullCycles(rows: CompareRow[], leftOut: string[]): CompareRow[] {
  return rows.filter((r) => !r.current && !leftOut.includes(r.start)).slice(0, SHOWN)
}

export function findPattern(rows: CompareRow[], f: Feeling, leftOut: string[]): Pattern {
  const full = fullCycles(rows, leftOut)
  const n = full.length
  if (n < FULL_NEEDED) return { text: 'Three full cycles are needed to see a pattern.', window: null, full: n }
  const days = full.map((r) => daysWith(r, f))
  if (days.every((d) => d.length === 0)) {
    return { text: `No ${f.noun.toLowerCase()} written down in your last ${n} full cycles.`, window: null, full: n }
  }
  const longest = Math.max(...full.map((r) => r.length))
  // The seven days that hold the most cycles; among those, the most days.
  let best: { lo: number; hi: number; hits: number; count: number } | null = null
  for (let start = 1; start <= longest; start++) {
    const end = start + WINDOW_DAYS - 1
    const inside = days.map((d) => d.filter((x) => x >= start && x <= end)).filter((d) => d.length > 0)
    const flat = inside.flat()
    if (inside.length < FULL_NEEDED) continue
    if (best && (inside.length < best.hits || (inside.length === best.hits && flat.length <= best.count))) continue
    best = { lo: Math.min(...flat), hi: Math.max(...flat), hits: inside.length, count: flat.length }
  }
  if (!best) {
    const k = days.filter((d) => d.length > 0).length
    return k < FULL_NEEDED
      ? { text: `${f.noun} came in ${k} of your last ${n} full cycles. Three are needed to see a pattern.`, window: null, full: n }
      : { text: `${f.noun} came at different times in your cycle.`, window: null, full: n }
  }
  const when = best.lo === best.hi ? `on day ${best.lo}` : `between day ${best.lo} and day ${best.hi}`
  return { text: `${f.noun} came ${when} in ${best.hits} of your last ${n} full cycles.`, window: { lo: best.lo, hi: best.hi, hits: best.hits }, full: n }
}

export interface ComingItem { from: string; to: string; text: string; kind: 'felt' | 'bleed' }

/**
 * What usually happens next, by the same rule as Compare your cycles: each
 * named pattern, placed on the cycle in progress, while it is still to come;
 * and the period's likely start. Sorted by date.
 */
export function comingUp(rows: CompareRow[], feelings: Feeling[], leftOut: string[], today: string,
  period: { from: string; to: string } | null): { items: ComingItem[]; full: number } {
  const cur = rows.find((r) => r.current)
  const items: ComingItem[] = []
  let full = 0
  if (cur) {
    for (const f of feelings) {
      const p = findPattern(rows, f, leftOut)
      full = p.full
      if (!p.window) continue
      const from = addDays(cur.start, p.window.lo - 1)
      const to = addDays(cur.start, p.window.hi - 1)
      if (to >= today) items.push({ from, to, text: f.likely, kind: 'felt' })
    }
  }
  if (period && period.to >= today) items.push({ from: period.from, to: period.to, text: 'Period is likely to start', kind: 'bleed' })
  return { items: items.sort((a, b) => a.from.localeCompare(b.from)), full }
}

/** Short words for one cycle day, for the readout and the table. */
export function cellWords(e: CyclePoint | undefined, f: Feeling | null): string {
  const flow = flowOf(e)
  const parts = [flow == null ? 'no bleeding' : flow === 'bleeding' ? 'bleeding, amount not given' : flow === 'spotting' ? 'spotting' : `${flow} bleeding`]
  if (f && f.has(e)) parts.push(f.label.toLowerCase())
  return parts.join(', ')
}

/** "2 heavy, 2 medium, 1 light, 1 spotting" for a cycle, for the printed page. */
export function flowSummary(r: CompareRow): string {
  const order: Flow[] = ['heavy', 'medium', 'light', 'bleeding', 'spotting']
  const count = new Map<Flow, number>()
  for (const e of r.entries) { const f = flowOf(e); if (f) count.set(f, (count.get(f) ?? 0) + 1) }
  const out = order.filter((f) => count.get(f)).map((f) => `${count.get(f)} ${f === 'bleeding' ? 'amount not given' : f}`)
  return out.length ? out.join(', ') : 'none written down'
}

/** Days of bleeding (spotting not counted) in a cycle. */
export const bleedDays = (r: CompareRow) => r.entries.filter((e) => { const f = flowOf(e); return f != null && f !== 'spotting' }).length

/** "Cramps 3 days, headache 1 day" for a cycle. */
export function feelingSummary(r: CompareRow): string {
  const out = ALL_FEELINGS.map((f) => ({ f, n: daysWith(r, f).length })).filter((x) => x.n > 0)
    .map((x, i) => `${i === 0 ? x.f.label : x.f.label.toLowerCase()} ${x.n} ${x.n === 1 ? 'day' : 'days'}`)
  return out.length ? out.join(', ') : 'none written down'
}
