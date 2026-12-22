import type { JournalData } from './types'
import { pearson } from './correlations'
import { habitDoneOn } from './stats'
import { addDays, todayISO } from './date'

/**
 * INSIGHTS OVERVIEW · the three sentences and the habit that moved most
 * (round two redesign, "What your data says" and "This week").
 *
 * Owns the words, not the drawing (`views/Insights.tsx`). Pure, so the floors
 * below are testable without a page.
 *
 * `findings` is `insights()` (`correlations.ts`) said the way the brief asks:
 * "goes with", never "causes", and a strength in words. It keeps the same
 * three pairs and the same |r| >= 0.4 cut, and adds a floor `insights()` never
 * had: MIN_PAIRS days with both measures, so three days of data cannot print
 * "Strong link".
 */
export const MIN_PAIRS = 7

export interface Finding {
  id: string
  text: string
  r: number
  strength: 'strong' | 'moderate'
  /** Days with both measures: the sample the sentence rests on. */
  days: number
}

type M = 'mood' | 'stress' | 'sleep'
const PAIRS: [string, M, M, (r: number) => string][] = [
  ['mood-stress', 'stress', 'mood', (r) => (r < 0 ? 'Higher stress goes with lower mood' : 'Higher stress goes with higher mood')],
  ['sleep-mood', 'sleep', 'mood', (r) => (r > 0 ? 'More sleep goes with better mood' : 'More sleep goes with lower mood')],
  ['sleep-stress', 'sleep', 'stress', (r) => (r < 0 ? 'Less sleep goes with more stress' : 'More sleep goes with more stress')],
]

/** Up to three findings, strongest first. Empty below the floor. */
export function findings(data: JournalData): Finding[] {
  const out: Finding[] = []
  for (const [id, a, b, say] of PAIRS) {
    const xs: number[] = []
    const ys: number[] = []
    for (const m of data.metrics) {
      if (m[a] != null && m[b] != null) { xs.push(m[a] as number); ys.push(m[b] as number) }
    }
    if (xs.length < MIN_PAIRS) continue
    const r = pearson(xs, ys)
    if (Number.isNaN(r) || Math.abs(r) < 0.4) continue
    out.push({ id, text: say(r), r: Math.round(r * 100) / 100, strength: Math.abs(r) >= 0.7 ? 'strong' : 'moderate', days: xs.length })
  }
  return out.sort((x, y) => Math.abs(y.r) - Math.abs(x.r)).slice(0, 3)
}

export interface HabitChange {
  name: string
  /** Done this 7 days minus the 7 before. Never 0: no change is `null`. */
  delta: number
  /** Judged by the habit's goal: for a habit you limit, fewer is good. */
  good: boolean
}

/**
 * The habit whose count moved most against the week before, judged by its
 * goal, so less coffee reads as good. `null` when nothing moved, or when two
 * habits tie for the biggest move: a tie is not a winner (CLAUDE.md), and
 * picking one by list order would be a claim the data does not make.
 */
export function biggestHabitChange(data: JournalData, today = todayISO()): HabitChange | null {
  const prevEnd = addDays(today, -7)
  let best: HabitChange | null = null
  let tied = false
  for (const h of data.habits) {
    if (h.archived) continue
    let now = 0
    let prev = 0
    for (let i = 0; i < 7; i++) {
      const d = addDays(today, -i)
      if (d >= h.startedOn && habitDoneOn(data, h, d)) now += 1
      const pd = addDays(prevEnd, -i)
      if (pd >= h.startedOn && habitDoneOn(data, h, pd)) prev += 1
    }
    const delta = now - prev
    if (delta === 0) continue
    const size = Math.abs(delta)
    if (best && size === Math.abs(best.delta)) { tied = true; continue }
    if (!best || size > Math.abs(best.delta)) {
      best = { name: h.name, delta, good: h.avoid ? delta < 0 : delta > 0 }
      tied = false
    }
  }
  return tied ? null : best
}
