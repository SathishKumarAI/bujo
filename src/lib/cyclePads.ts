import type { CompareRow } from './cycleCompare'

/**
 * PADS AND TAMPONS · feature 6 of the Cycle brief's "Later" list.
 *
 * Owns: the limits of the count and how a cycle's counts are said on the page
 * printed for a doctor. Does not own when it is asked (`DayEditor.tsx`, on a
 * Heavy day only) or the field (`CyclePoint.pads` in `lib/types.ts`).
 */

/** The stepper's limits. 0 is a real answer; clearing the field removes it. */
export const PADS_MAX = 99

/** A typed value as a count to store, or undefined to clear it. */
export function padsValue(raw: string | number | undefined): number | undefined {
  if (raw === '' || raw == null) return undefined
  const n = Math.round(Number(raw))
  return Number.isFinite(n) ? Math.min(PADS_MAX, Math.max(0, n)) : undefined
}

/** "14 on 3 days" for one cycle, or null when no day in it was counted. */
export function padsSummary(r: CompareRow): string | null {
  const counted = r.entries.filter((e) => e?.pads != null)
  if (!counted.length) return null
  const total = counted.reduce((s, e) => s + (e!.pads ?? 0), 0)
  return `${total} on ${counted.length} ${counted.length === 1 ? 'day' : 'days'}`
}
