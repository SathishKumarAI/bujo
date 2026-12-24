/**
 * THE DETECTION ENGINE.
 *
 * Named for what goes wrong, because every failure here is a wrong claim about
 * someone's body: a shift invented from noise, a shift erased by a fever, an
 * ovulation day placed a day late every single cycle.
 */
import { describe, expect, it } from 'vitest'
import { avgLutealLength, detectOvulation, predict } from './ovulation'
import { addDays } from './date'
import type { CyclePoint } from './types'

/** Build a cycle from a list of temperatures, day 1 = 2026-09-01. */
function cycle(temps: (number | undefined)[], extra: Partial<CyclePoint>[] = []): CyclePoint[] {
  return temps.map((t, i) => ({
    date: addDays('2026-09-01', i),
    flags: i === 0 ? ['period'] : [],
    ...(t != null ? { temp: t } : {}),
    ...(extra[i] ?? {}),
  }))
}

/** Six lows then a clean, unambiguous rise. */
const LOWS = [97.2, 97.3, 97.1, 97.25, 97.2, 97.3]
const HIGHS = [97.7, 97.8, 97.75, 97.8, 97.85]

describe('the 3-over-6 rule', () => {
  it('finds the coverline as the highest of the six lows', () => {
    const r = detectOvulation(cycle([...LOWS, ...HIGHS]))
    expect(r.coverline).toBe(97.3)
  })

  it('places ovulation on the LAST LOW, not the first high', () => {
    // The rise follows ovulation by a day or so. Naming the first high day
    // would place the estimate a day late in every single cycle.
    const r = detectOvulation(cycle([...LOWS, ...HIGHS]))
    expect(r.day).toBe(6)
    expect(r.date).toBe('2026-09-06')
  })

  it('reports nothing at all when there are fewer than nine readings', () => {
    const r = detectOvulation(cycle([...LOWS, 97.7, 97.8]))
    expect(r.day).toBeNull()
    expect(r.coverline).toBeNull()
    expect(r.confidence).toBe('estimated')
  })

  it('does not fire when the three highs are not all above the six lows', () => {
    const r = detectOvulation(cycle([...LOWS, 97.7, 97.28, 97.8]))
    expect(r.day).toBeNull()
  })

  it('gives the fertile days as five before ovulation through the day AFTER', () => {
    const r = detectOvulation(cycle([...LOWS, ...HIGHS]))
    expect(r.fertileFrom).toBe(1)
    expect(r.fertileTo).toBe(7)
  })
})

describe('the 0.2 F confirmation, which separates a shift from noise', () => {
  it('confirms on the third high when it clears the line by the margin', () => {
    // coverline 97.3, third high 97.50 = exactly +0.2
    const r = detectOvulation(cycle([...LOWS, 97.35, 97.4, 97.5]))
    expect(r.day).toBe(6)
  })

  it('requires a fourth reading when the third is only barely above', () => {
    // Three readings a hundredth above a noisy baseline is measurement error.
    const marginal = [...LOWS, 97.32, 97.34, 97.33]
    expect(detectOvulation(cycle(marginal)).day).toBeNull()
    expect(detectOvulation(cycle([...marginal, 97.36])).day).toBe(6)
  })

  it('uses the tighter 0.1 margin in Celsius', () => {
    const lowsC = [36.2, 36.3, 36.1, 36.25, 36.2, 36.3]
    // third high = 36.40 = coverline 36.3 + 0.1
    const r = detectOvulation(cycle([...lowsC, 36.35, 36.38, 36.4]), 'C')
    expect(r.day).toBe(6)
  })
})

describe('disturbed readings are skipped, not counted and not fatal', () => {
  it('ignores a disturbed spike that would otherwise invent a shift', () => {
    // A fever in the middle of the follicular phase: three "highs" that are
    // really one illness. Marked disturbed, the run must not fire.
    const temps = [...LOWS, 98.6, 98.7, 98.6]
    const marks = temps.map((_, i) => (i >= 6 ? { tempDisturbed: true as const } : {}))
    expect(detectOvulation(cycle(temps, marks)).day).toBeNull()
  })

  it('does not let a disturbed day in the middle break a real run', () => {
    // Lows, one bad night, then the genuine rise. Treating the disturbed day
    // as a low would break the three-in-a-row and erase a real shift.
    const temps = [...LOWS, 98.9, 97.7, 97.8, 97.75, 97.85]
    const marks: Partial<CyclePoint>[] = []
    marks[6] = { tempDisturbed: true }
    const r = detectOvulation(cycle(temps, marks))
    // The bad night (day 7) is a missing morning: ovulation was day 6 or 7.
    expect([r.earliestDay, r.latestDay]).toEqual([6, 7])
    expect(r.coverline).toBe(97.3)
  })

  it('treats a missing reading the same way — absent, not low — and says ovulation is a range', () => {
    const r = detectOvulation(cycle([...LOWS, undefined, 97.7, 97.8, 97.75]))
    // Day 7 is missing, so ovulation was day 6 or day 7, not day 6.
    expect(r.day).toBeNull()
    expect([r.earliestDay, r.latestDay]).toEqual([6, 7])
  })
})

describe('supporting signs strengthen but never substitute', () => {
  it('is `likely` on temperature alone', () => {
    expect(detectOvulation(cycle([...LOWS, ...HIGHS])).confidence).toBe('likely')
  })

  it('is `confirmed` when an LH peak lands within two days before', () => {
    const marks: Partial<CyclePoint>[] = []
    marks[5] = { lh: 'peak' } // day 6, the estimate itself
    const r = detectOvulation(cycle([...LOWS, ...HIGHS], marks))
    expect(r.confidence).toBe('confirmed')
    expect(r.signs).toContain('LH test')
  })

  it('is `confirmed` on egg-white mucus in the run-up', () => {
    const marks: Partial<CyclePoint>[] = []
    marks[3] = { mucus: 'egg-white' } // day 4, three before the estimate
    expect(detectOvulation(cycle([...LOWS, ...HIGHS], marks)).confidence).toBe('confirmed')
  })

  it('does not count a sign that lands AFTER ovulation, and says it disagrees', () => {
    // A positive test after the fact is not evidence for the estimate.
    const marks: Partial<CyclePoint>[] = []
    marks[9] = { lh: 'peak' }
    const r = detectOvulation(cycle([...LOWS, ...HIGHS], marks))
    expect(r.signs).not.toContain('LH test')
    expect(r.disagree).toBe(true)
    expect(r.confidence).toBe('estimated')
  })

  it('NEVER reports an ovulation from signs alone, with no temperature shift', () => {
    // The whole rule in one test. A urine test predicts; only temperature confirms.
    const flat = [97.2, 97.2, 97.2, 97.2, 97.2, 97.2, 97.2, 97.2, 97.2]
    const marks: Partial<CyclePoint>[] = []
    marks[5] = { lh: 'peak', mucus: 'egg-white', flags: ['ovulation'] }
    const r = detectOvulation(cycle(flat, marks))
    expect(r.day).toBeNull()
    expect(r.confidence).toBe('estimated')
  })
})

describe('luteal length', () => {
  it('counts from ovulation to the day before the next period', () => {
    // Ovulation day 6 = 2026-09-06, next period 2026-09-20 → 14 days.
    const r = detectOvulation(cycle([...LOWS, ...HIGHS]), 'F', '2026-09-20')
    expect(r.lutealLength).toBe(14)
  })

  it('is null for a cycle still in progress, not a guess', () => {
    expect(detectOvulation(cycle([...LOWS, ...HIGHS])).lutealLength).toBeNull()
  })

  it('averages only the cycles that produced one', () => {
    expect(avgLutealLength([])).toBeNull()
    expect(avgLutealLength([13, 14, 15])).toBe(14)
  })
})

describe('predictions are ranges, and widen when the log says they should', () => {
  it('returns nothing rather than a guess with no history', () => {
    expect(predict([], null).date).toBeNull()
    expect(predict([], '2026-09-01').date).toBeNull()
  })

  it('centres on the average and never states a single day', () => {
    const p = predict([28, 28, 28], '2026-09-01')
    expect(p.date).toBe('2026-09-29')
    // Even a perfectly regular log gets +/- 1: "Tuesday, and it will be
    // Tuesday" is a promise a cycle log cannot make.
    expect(p.spread).toBe(1)
    expect(p.from).toBe('2026-09-28')
    expect(p.to).toBe('2026-09-30')
  })

  it('widens with real variation', () => {
    expect(predict([26, 30, 28], '2026-09-01').spread).toBeGreaterThan(1)
  })

  it('flags fewer than three cycles as an early estimate', () => {
    expect(predict([28, 29], '2026-09-01').early).toBe(true)
    expect(predict([28, 29, 30], '2026-09-01').early).toBe(false)
  })

  it('flags a cycle outside 21-35 as irregular and widens the range further', () => {
    const regular = predict([28, 29, 30], '2026-09-01')
    const irregular = predict([19, 29, 30], '2026-09-01')
    expect(irregular.irregular).toBe(true)
    expect(irregular.spread).toBeGreaterThan(regular.spread)
  })

  it('flags variation over 7 days even when every cycle is in range', () => {
    expect(predict([22, 30, 34], '2026-09-01').irregular).toBe(true)
  })

  it('predicts ovulation from the personal luteal length once two are confirmed', () => {
    const p = predict([28, 28, 28], '2026-09-01', [11, 11])
    // 2026-09-29 minus an 11-day luteal phase.
    expect(p.ovulation).toBe('2026-09-18')
  })

  it('falls back to 14 days with fewer than two confirmed', () => {
    expect(predict([28, 28, 28], '2026-09-01', [11]).ovulation).toBe('2026-09-15')
  })
})

/**
 * THE LOG IS NOT SORTED, AND NOTHING IN THE TYPE SAYS SO.
 *
 * `detectOvulation`'s docstring said `entries` "must be one cycle, in date
 * order" and left it at that. `analyseCycles` sorts before slicing;
 * `views/Cycle.tsx`'s `alignedCycles` did not, and `store.tsx`'s `setCycle`
 * **appends** — so correcting a day you already logged, after logging a later
 * one, puts `data.cycle` permanently out of order. That is not an edge case,
 * it is what editing a past entry does.
 *
 * Out of order, `entries[0].date` is whichever day happens to be first in the
 * array rather than the cycle's day 1, so every `day` number is measured from
 * the wrong origin, and the 6-before/3-after window scans temperatures in
 * insertion order — a shift found in a sequence nobody experienced.
 *
 * A contract a caller can violate silently is not a contract. The function
 * sorts its own input now, which is the one place all callers route through.
 */
describe('a log in the order it was EDITED, not the order it happened', () => {
  const inOrder = cycle([...LOWS, ...HIGHS])
  /** Day 3 corrected last, so it sits at the end — exactly what `setCycle` does. */
  const edited = [...inOrder.slice(0, 2), ...inOrder.slice(3), inOrder[2]]

  it('finds the same shift whatever order the days arrive in', () => {
    const r = detectOvulation(edited)
    expect(r.date).toBe(detectOvulation(inOrder).date)
    expect(r.coverline).toBe(detectOvulation(inOrder).coverline)
  })

  it('measures the cycle day from day 1, not from whatever is first in the array', () => {
    // The period start is still 2026-09-01; moved to the back of the array it
    // used to become the origin for nothing and push every day negative.
    const moved = [...inOrder.slice(1), inOrder[0]]
    const r = detectOvulation(moved)
    expect(r.day).toBe(6)
    // The DATE is the half that caught it: with day 1 at the back, the origin
    // became 2026-09-02 and the whole scan slid a day, while `day` still read
    // 6 because it is measured from that wrong origin. A cycle-day number
    // alone cannot tell you the origin is wrong.
    expect(r.date).toBe('2026-09-06')
  })
})

/**
 * THE RANGE. Ovulation is the span from the last usable low to the day before
 * the first high, so every missing or flagged morning widens it. The fixture
 * starts on Dec 1 with twelve lows (Dec 2 to 13, coverline 97.3), then `gap`
 * mornings with no reading, then three highs. Dec 13 is always the last low.
 */
describe('ovulation is a range, and a gap widens it', () => {
  const START = '2026-12-01'
  const LOW12 = [97.2, 97.3, 97.1, 97.25, 97.2, 97.3, 97.2, 97.25, 97.1, 97.2, 97.3, 97.2]
  const D = (n: number) => addDays(START, n - 1)

  /** `gap` unreadable mornings after Dec 13, then highs. `extra` is keyed by day of December. */
  function build(gap: number, extra: Record<number, Partial<CyclePoint>> = {}): CyclePoint[] {
    const out: CyclePoint[] = [{ date: D(1), flags: ['period'] }]
    LOW12.forEach((t, i) => out.push({ date: D(i + 2), flags: [], temp: t }))
    ;[97.7, 97.8, 97.85].forEach((t, i) => out.push({ date: D(14 + gap + i), flags: [], temp: t }))
    // Marks on a morning with no temperature still need an entry to live on.
    for (const day of Object.keys(extra)) {
      if (!out.some((e) => e.date === D(Number(day)))) out.push({ date: D(Number(day)), flags: [] })
    }
    return out.map((e) => ({ ...e, ...(extra[Number(e.date.slice(8))] ?? {}) }))
  }
  const span = (r: ReturnType<typeof detectOvulation>) => [r.earliestDate, r.latestDate]

  it('no gap: one day, the last low, as before', () => {
    const r = detectOvulation(build(0))
    expect(span(r)).toEqual(['2026-12-13', '2026-12-13'])
    expect(r.day).toBe(13)
    expect(r.date).toBe('2026-12-13')
    expect([r.fertileFrom, r.fertileTo]).toEqual([8, 14])
    expect(r.confidence).toBe('likely')
  })

  it('a gap of one morning: Dec 13 or 14, no single day named', () => {
    const r = detectOvulation(build(1))
    expect(span(r)).toEqual(['2026-12-13', '2026-12-14'])
    expect(r.day).toBeNull()
    expect(r.date).toBeNull()
    expect([r.fertileFrom, r.fertileTo]).toEqual([8, 15])
  })

  it('a gap of three mornings: four days is still a finding', () => {
    const r = detectOvulation(build(3))
    expect(span(r)).toEqual(['2026-12-13', '2026-12-16'])
    expect([r.fertileFrom, r.fertileTo]).toEqual([8, 17])
    expect(r.note).toBeNull()
  })

  it('a gap of six mornings: no claim, and it says so', () => {
    const r = detectOvulation(build(6))
    expect(r.earliestDay).toBeNull()
    expect(r.latestDay).toBeNull()
    expect(r.day).toBeNull()
    expect(r.fertileFrom).toBeNull()
    expect(r.fertileTo).toBeNull()
    expect(r.note).toBe('Not enough temperatures to tell.')
    expect(r.coverline).toBe(97.3)
  })

  it('a gap of four mornings is five days: over the limit', () => {
    expect(detectOvulation(build(4)).note).toBe('Not enough temperatures to tell.')
  })

  it('a flagged reading counts as a missing one', () => {
    // Dec 14 has a reading but the person flagged it: absent, so Dec 14 is possible.
    const flagged = build(1).concat([{ date: D(14), flags: [], temp: 97.9, tempDisturbed: true }])
    const r = detectOvulation(flagged)
    expect(span(r)).toEqual(['2026-12-13', '2026-12-14'])
  })

  it('a flagged low before the last low changes nothing', () => {
    const r = detectOvulation(build(0, { 9: { tempDisturbed: true } }))
    expect(span(r)).toEqual(['2026-12-13', '2026-12-13'])
  })

  it('a peak test INSIDE the range drops the days before it', () => {
    const r = detectOvulation(build(3, { 15: { lh: 'peak' } }))
    expect(span(r)).toEqual(['2026-12-15', '2026-12-16'])
    expect([r.fertileFrom, r.fertileTo]).toEqual([10, 17])
    expect(r.disagree).toBe(false)
    expect(r.signs).toContain('LH test')
    expect(r.confidence).toBe('confirmed')
  })

  it('a positive test counts the same as a peak', () => {
    const r = detectOvulation(build(3, { 15: { lh: 'positive' } }))
    expect(span(r)).toEqual(['2026-12-15', '2026-12-16'])
  })

  it('a peak test BEFORE the range keeps the range, lowers confidence and says it disagrees', () => {
    const r = detectOvulation(build(3, { 8: { lh: 'peak' } }))
    expect(span(r)).toEqual(['2026-12-13', '2026-12-16'])
    expect(r.disagree).toBe(true)
    expect(r.confidence).toBe('estimated')
    expect(r.note).toMatch(/different days/)
  })

  it('a peak test two days before the last low is the normal run-up, not a disagreement', () => {
    const r = detectOvulation(build(3, { 11: { lh: 'peak' } }))
    expect(span(r)).toEqual(['2026-12-13', '2026-12-16'])
    expect(r.disagree).toBe(false)
    expect(r.confidence).toBe('confirmed')
  })

  it('a peak test AFTER the range keeps the range, lowers confidence and says it disagrees', () => {
    const r = detectOvulation(build(3, { 18: { lh: 'peak' } }))
    expect(span(r)).toEqual(['2026-12-13', '2026-12-16'])
    expect(r.disagree).toBe(true)
    expect(r.confidence).toBe('estimated')
    expect(r.signs).not.toContain('LH test')
  })

  it('no test at all: no disagreement, confidence from temperature alone', () => {
    const r = detectOvulation(build(3))
    expect(r.disagree).toBe(false)
    expect(r.confidence).toBe('likely')
  })

  it('a test inside a six-day gap narrows it enough to claim, and the claim is the narrowed range', () => {
    const r = detectOvulation(build(6, { 16: { lh: 'peak' } }))
    expect(span(r)).toEqual(['2026-12-16', '2026-12-19'])
  })

  it('mucus alone cannot narrow the range', () => {
    const r = detectOvulation(build(3, { 15: { mucus: 'egg-white' } }))
    expect(span(r)).toEqual(['2026-12-13', '2026-12-16'])
    expect(r.signs).toContain('mucus')
  })

  it('no luteal length from a range, because there is no one start', () => {
    expect(detectOvulation(build(1), 'F', '2026-12-28').lutealLength).toBeNull()
    expect(detectOvulation(build(0), 'F', '2026-12-28').lutealLength).toBe(15)
  })

  it('entries saved out of order give the same answer', () => {
    const inOrder = build(3, { 15: { lh: 'peak' } })
    const shuffled = [...inOrder].reverse()
    shuffled.push(shuffled.splice(3, 1)[0])
    expect(shuffled).not.toEqual(inOrder)
    expect(detectOvulation(shuffled)).toEqual(detectOvulation(inOrder))
  })

  it('THE EXAMPLE: last low Dec 13, none Dec 14 or 15, Dec 16 flagged, Dec 17 high, peak test Dec 15, egg-white Dec 16', () => {
    const entries: CyclePoint[] = [{ date: D(1), flags: ['period'] }]
    LOW12.forEach((t, i) => entries.push({ date: D(i + 2), flags: [], temp: t }))
    entries.push({ date: D(15), flags: [], lh: 'peak' })
    entries.push({ date: D(16), flags: [], temp: 97.9, tempDisturbed: true, mucus: 'egg-white' })
    ;[97.7, 97.8, 97.85].forEach((t, i) => entries.push({ date: D(17 + i), flags: [], temp: t }))
    const r = detectOvulation(entries)
    expect(span(r)).toEqual(['2026-12-15', '2026-12-16'])
    expect(r.day).toBeNull()
    expect([r.fertileFrom, r.fertileTo]).toEqual([10, 17]) // Dec 10 to Dec 17
    expect(r.signs).toEqual(['LH test', 'mucus'])
    expect(r.disagree).toBe(false)
    expect(r.confidence).toBe('confirmed')
  })
})
