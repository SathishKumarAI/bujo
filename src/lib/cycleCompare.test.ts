import { describe, expect, it } from 'vitest'
import { addDays } from './date'
import { FEELINGS } from './cycleDay'
import { comingUp, compareRows, findPattern, flowSummary } from './cycleCompare'
import type { CyclePoint } from './types'

const HEAD = FEELINGS.period.find((f) => f.id === 'headache')!
const CRAMPS = FEELINGS.period.find((f) => f.id === 'cramps')!

/** Cycles of the given lengths from `first`, with headaches on the given cycle days. */
function log(first: string, lengths: number[], headache: (ci: number) => number[]): { entries: CyclePoint[]; starts: string[]; today: string } {
  const entries: CyclePoint[] = []
  const starts: string[] = []
  let s = first
  lengths.forEach((len, ci) => {
    starts.push(s)
    for (let d = 0; d < len; d++) {
      const date = addDays(s, d)
      const e: CyclePoint = { date, flags: d < 4 ? ['period'] : [], ...(d < 4 ? { flow: d === 0 ? 'heavy' as const : 'light' as const } : {}) }
      if (headache(ci).includes(d + 1)) e.symptoms = ['headache']
      entries.push(e)
    }
    s = addDays(s, len)
  })
  // A current cycle of 10 days.
  starts.push(s)
  for (let d = 0; d < 10; d++) entries.push({ date: addDays(s, d), flags: d < 3 ? ['period'] : [], flow: d < 3 ? 'medium' : undefined })
  return { entries, starts, today: addDays(s, 9) }
}

describe('Compare your cycles', () => {
  it('names a pattern in three full cycles within seven days', () => {
    const { entries, starts, today } = log('2026-08-01', [29, 28, 29], (ci) => [[27, 28], [26, 27], [27, 28]][ci])
    const rows = compareRows(entries, starts, today)
    expect(rows[0].current).toBe(true)
    expect(rows.map((r) => r.length)).toEqual([10, 29, 28, 29])
    expect(findPattern(rows, HEAD, []).text).toBe('Headaches came between day 26 and day 28 in 3 of your last 3 full cycles.')
  })

  it('says three full cycles are needed with two', () => {
    const { entries, starts, today } = log('2026-08-01', [29, 28], () => [27])
    expect(findPattern(compareRows(entries, starts, today), HEAD, []).text).toBe('Three full cycles are needed to see a pattern.')
  })

  it('says "at different times" when no seven days hold three cycles', () => {
    const { entries, starts, today } = log('2026-08-01', [29, 28, 29], (ci) => [[3], [14], [26]][ci])
    expect(findPattern(compareRows(entries, starts, today), HEAD, []).text).toBe('Headaches came at different times in your cycle.')
  })

  it('says how many cycles it came in when fewer than three', () => {
    const { entries, starts, today } = log('2026-08-01', [29, 28, 29], (ci) => [[1], [], [2]][ci])
    expect(findPattern(compareRows(entries, starts, today), HEAD, []).text).toBe('Headaches came in 2 of your last 3 full cycles. Three are needed to see a pattern.')
  })

  it('leaves out a cycle the person left out', () => {
    const { entries, starts, today } = log('2026-08-01', [29, 28, 29], (ci) => [[27], [27], [27]][ci])
    const rows = compareRows(entries, starts, today)
    expect(findPattern(rows, HEAD, [starts[0]]).text).toBe('Three full cycles are needed to see a pattern.')
  })

  it('fits a cycle longer than 30 days', () => {
    const { entries, starts, today } = log('2026-06-01', [40, 38, 41], (ci) => [[36], [35], [38]][ci])
    const rows = compareRows(entries, starts, today)
    expect(Math.max(...rows.map((r) => r.length))).toBe(41)
    expect(findPattern(rows, HEAD, []).text).toBe('Headaches came between day 35 and day 38 in 3 of your last 3 full cycles.')
  })

  it('says when nothing was written down', () => {
    const { entries, starts, today } = log('2026-08-01', [29, 28, 29], () => [])
    expect(findPattern(compareRows(entries, starts, today), CRAMPS, []).text).toBe('No cramps written down in your last 3 full cycles.')
  })

  it('counts the amount of bleeding for the printed page', () => {
    const { entries, starts, today } = log('2026-08-01', [29, 28, 29], () => [])
    expect(flowSummary(compareRows(entries, starts, today)[1])).toBe('1 heavy, 3 light')
  })
})

describe('Coming up', () => {
  it('places each named pattern on this cycle while it is still to come, with the period', () => {
    const { entries, starts, today } = log('2026-08-01', [29, 28, 29], (ci) => [[27, 28], [26, 27], [27, 28]][ci])
    const rows = compareRows(entries, starts, today)
    const cur = starts[starts.length - 1]
    const { items, full } = comingUp(rows, FEELINGS.period, [], today, { from: addDays(cur, 28), to: addDays(cur, 30) })
    expect(full).toBe(3)
    expect(items).toEqual([
      { from: addDays(cur, 25), to: addDays(cur, 27), text: 'Headaches are likely', kind: 'felt' },
      { from: addDays(cur, 28), to: addDays(cur, 30), text: 'Period is likely to start', kind: 'bleed' },
    ])
  })

  it('names nothing that has no pattern', () => {
    const { entries, starts, today } = log('2026-08-01', [29, 28], () => [27])
    const { items } = comingUp(compareRows(entries, starts, today), FEELINGS.period, [], today, null)
    expect(items).toEqual([])
  })
})
