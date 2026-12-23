import { describe, expect, it } from 'vitest'
import { inkDay, msToMidnight } from './dayInk'

describe('inkDay', () => {
  it('names each weekday by its local date, not by UTC', () => {
    // 2026-12-20 is a Sunday; the week runs sun..sat.
    expect(['20', '21', '22', '23', '24', '25', '26'].map((d) => inkDay(`2026-12-${d}`))).toEqual(['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'])
  })
  it('waits until just past the next local midnight', () => {
    expect(msToMidnight(new Date(2026, 11, 23, 23, 59, 0))).toBe(61_000)
  })
})
