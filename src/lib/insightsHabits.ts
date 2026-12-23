import type { JournalData } from './types'
import { addDays, todayISO } from './date'
import { dayCompletion } from './stats'

/**
 * INSIGHTS, HABITS: the small judgements the tab draws as words.
 *
 * Owns: the Steady / Okay / Low cut points, the all-habits consistency
 * score and the four steps of the activity grid. Does NOT own: per-habit
 * rates (`habitStats.ts`), the mood split (`correlations.ts`
 * `moodImpactSplit`) or any drawing (`components/insights/habitsTab.tsx`).
 */

export type HabitWord = 'Steady' | 'Okay' | 'Low'

/** A habit's share of scheduled days as a word, so colour is never the only sign. */
export function habitWord(pct: number): HabitWord {
  return pct >= 60 ? 'Steady' : pct >= 40 ? 'Okay' : 'Low'
}

/**
 * One consistency score for all habits together, 0 to 100, recent days
 * weighted more (today weighs `window`, the oldest day 1).
 *
 * It reads `dayCompletion`, so a habit you limit counts as kept on a day with
 * no slip. The old card scored one habit, the top of the streak board, and on
 * a journal whose top habit was Coffee it showed a consistency score for a
 * habit you are trying to do less of. `null` when nothing was scheduled.
 */
export function allHabitsConsistency(data: JournalData, today = todayISO(), window = 30): number | null {
  let num = 0
  let den = 0
  for (let i = 0; i < window; i++) {
    const r = dayCompletion(data, addDays(today, -i), today).ratio
    if (r == null) continue
    const weight = window - i
    den += weight
    num += weight * r
  }
  return den ? Math.round((num / den) * 100) : null
}

/** The activity grid's four steps: None, Some, Most, All habits. */
export const DAY_STEPS = ['None', 'Some', 'Most', 'All habits'] as const

/** Which step a day's completion ratio is in. Nothing scheduled is None. */
export function dayStep(ratio: number | null): 0 | 1 | 2 | 3 {
  if (ratio == null || ratio === 0) return 0
  if (ratio >= 1) return 3
  return ratio >= 0.5 ? 2 : 1
}
