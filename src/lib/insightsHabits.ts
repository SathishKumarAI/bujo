/**
 * INSIGHTS, HABITS: the small judgements the tab draws as words.
 *
 * Owns: the Steady / Okay / Low cut points and the four steps of the
 * activity grid. Does NOT own: per-habit rates or consistency
 * (`habitStats.ts` `consistency`), the mood split (`correlations.ts`
 * `moodImpactSplit`) or any drawing (`components/insights/habitsTab.tsx`).
 */

export type HabitWord = 'Steady' | 'Okay' | 'Low'

/** A habit's share of scheduled days as a word, so colour is never the only sign. */
export function habitWord(pct: number): HabitWord {
  return pct >= 60 ? 'Steady' : pct >= 40 ? 'Okay' : 'Low'
}

/** The activity grid's four steps: None, Some, Most, All habits. */
export const DAY_STEPS = ['None', 'Some', 'Most', 'All habits'] as const

/** Which step a day's completion ratio is in. Nothing scheduled is None. */
export function dayStep(ratio: number | null): 0 | 1 | 2 | 3 {
  if (ratio == null || ratio === 0) return 0
  if (ratio >= 1) return 3
  return ratio >= 0.5 ? 2 : 1
}
