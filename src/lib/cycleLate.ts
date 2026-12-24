import type { CyclePoint } from './types'
import { dayDiff } from './date'
import { NO_PERIOD } from './cycleInsights'

/**
 * PERIOD IS LATE · feature 4 of the Cycle brief's "Later" list.
 *
 * Owns: how many days late a period is, the sentence that says it, and the
 * patch the "Log my period for today" button writes. Does not own the
 * expected range (`lib/ovulation.ts` `predict`) or when the page shows it
 * (`views/Cycle.tsx`, never for Changes near menopause).
 *
 * It never guesses why. A late period has many causes and this data can name
 * none of them.
 */

/**
 * Days after the LAST day of the expected range, or null when it is not late.
 * The last day itself is 0: still inside the range, so not late.
 */
export function lateDays(today: string, rangeTo: string | null | undefined): number | null {
  if (!rangeTo) return null
  const n = dayDiff(rangeTo, today)
  return n > 0 ? n : null
}

export function lateSentence(n: number): string {
  return `Your period is ${n} ${n === 1 ? 'day' : 'days'} later than expected. This can happen.`
}

/**
 * The write for "Log my period for today": the period flag with no amount,
 * the same flags the bleeding answer writes. The day editor then says "Saved
 * as bleeding, with no amount" and offers the amounts. Other flags are kept.
 */
export function periodTodayPatch(e: CyclePoint | undefined): Partial<CyclePoint> {
  const rest = (e?.flags ?? []).filter((f) => f !== 'period' && f !== 'spotting' && f !== NO_PERIOD)
  return { flags: [...rest, 'period'], flow: undefined }
}
