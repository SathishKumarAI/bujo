import type { DailyMetric } from '../../lib/types'

/**
 * The check-in's three scales and where its sleep stepper starts. Shared by
 * the How are you? card (`CheckInCard.tsx`) and Finish the day
 * (`FinishDay.tsx`), so both ask the same question in the same words.
 */
export type Scale = 'mood' | 'stress' | 'energy'
export const SCALES: { key: Scale; label: string; low: string; high: string }[] = [
  { key: 'mood', label: 'Mood', low: 'Low', high: 'Great' },
  { key: 'stress', label: 'Stress', low: 'Calm', high: 'High' },
  { key: 'energy', label: 'Energy', low: 'Drained', high: 'Energized' },
]

/** The last night on record before `date`, or 7: where the sleep stepper starts. */
export function usualSleepBefore(metrics: DailyMetric[], date: string): number {
  return [...metrics].reverse().find((m) => m.date < date && m.sleep != null)?.sleep ?? 7
}
