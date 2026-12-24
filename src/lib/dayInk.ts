import { fromISODay } from './date'

/**
 * DAY INK (`docs/handoff/CADENCE-PROMPT.md`): the Cadence theme prints itself in the
 * weekday's ink, named as the Japanese weekdays are (sun, moon, fire, water,
 * tree, gold, earth). This owns only the day key written to `<html data-day>`;
 * the inks and stamps are `styles/cadence-day-ink.css`.
 */
export type InkDay = 'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat'

const KEYS: InkDay[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']

export function inkDay(iso: string): InkDay {
  return KEYS[fromISODay(iso).getDay()]
}

/** Milliseconds from `now` to the next local midnight, plus one second of slack. */
export function msToMidnight(now: Date = new Date()): number {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
  return next.getTime() - now.getTime() + 1000
}
