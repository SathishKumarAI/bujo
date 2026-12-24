import { describe, expect, it } from 'vitest'
import type { CyclePoint } from './types'
import { addDays } from './date'
import {
  avgCycleLength, calendarEstimates, NO_PERIOD, coverline, cycleDay, cycleHistory, daysUntilNextPeriod,
  driveByPhase, drivePeak, flagPatternByDay, nextPeriodEstimate, periodStarts,
  morningsSinceTemp, nextStep, phaseBands, phaseOf, earlyEstimate,
} from './cycleInsights'

const p = (date: string, flags: string[] = ['period']): CyclePoint => ({ date, flags })

describe('periodStarts finds the first day of each flagged run', () => {
  it('collapses consecutive flagged days into one start', () => {
    const starts = periodStarts([p('2026-08-01'), p('2026-08-02'), p('2026-08-03'), p('2026-08-29'), p('2026-08-30')])
    expect(starts).toEqual(['2026-08-01', '2026-08-29'])
  })

  it('ignores entries without the period flag', () => {
    expect(periodStarts([p('2026-08-01', ['cramps']), p('2026-08-02', ['spotting'])])).toEqual([])
  })

  it('does not start a second period after a forgotten day mid-bleed', () => {
    // Day 3 not logged: it used to restart the cycle on day 4.
    const starts = periodStarts([p('2026-08-01'), p('2026-08-02'), p('2026-08-04'), p('2026-08-05')])
    expect(starts).toEqual(['2026-08-01'])
    expect(cycleDay([p('2026-08-01'), p('2026-08-02'), p('2026-08-04')], '2026-08-05')).toBe(5)
  })

  it('lets a logged no-period day end the run even across a short gap', () => {
    const starts = periodStarts([p('2026-08-01'), p('2026-08-02', [NO_PERIOD]), p('2026-08-03')])
    expect(starts).toEqual(['2026-08-01', '2026-08-03'])
  })
})

describe('calendarEstimates marks estimates, never records', () => {
  const log = [...cyc('2026-01-01', 28), ...cyc('2026-01-29', 5)]

  it('draws nothing until two periods give an average', () => {
    expect(calendarEstimates(cyc('2026-01-01', 5), '2026-01-10', { periodLen: 5, fertileFrom: null, fertileTo: null }).size).toBe(0)
  })

  it('puts the next period on days still to come, and the fertile windows around length - 14', () => {
    const est = calendarEstimates(log, '2026-02-10', { periodLen: 4, fertileFrom: null, fertileTo: null })
    // Average 28 from Jan 29: next period Feb 26 to Mar 1.
    expect(['2026-02-26', '2026-02-27', '2026-02-28', '2026-03-01'].map((d) => est.get(d))).toEqual(['period', 'period', 'period', 'period'])
    expect(est.get('2026-03-02')).toBeUndefined()
    // This cycle's ovulation is day 14 (Feb 11): fertile days Feb 6 to Feb 12,
    // five days before through the day after, as the guide says.
    expect(est.get('2026-02-05')).toBeUndefined()
    expect(est.get('2026-02-06')).toBe('fertile')
    expect(est.get('2026-02-12')).toBe('fertile')
    expect(est.get('2026-02-13')).toBeUndefined()
  })

  it('uses the measured fertile days when the chart found them', () => {
    const est = calendarEstimates(log, '2026-02-20', { periodLen: 5, fertileFrom: 12, fertileTo: 18 })
    expect(est.get('2026-02-15')).toBe('fertile') // day 18, the day after ovulation
    expect(est.get('2026-02-16')).toBeUndefined() // day 19
    expect(est.get('2026-02-08')).toBeUndefined() // day 11, before day 12
  })

  it('draws no period estimate once the date has passed', () => {
    const est = calendarEstimates(log, '2026-03-03', { periodLen: 5, fertileFrom: null, fertileTo: null })
    expect([...est.values()].includes('period')).toBe(false)
  })
})

describe('cycleDay counts from the latest start on or before today', () => {
  it('is 1-based on the start day itself', () => {
    const d = cycleDay([p('2026-09-01')], '2026-09-01')
    expect(d).not.toBeNull()
    expect(d).toBe(1)
  })

  it('counts forward from the most recent start', () => {
    const d = cycleDay([p('2026-08-01'), p('2026-08-29')], '2026-09-03')
    expect(d).not.toBeNull()
    expect(d).toBe(6)
  })

  it('returns null with nothing logged — not a fake day zero', () => {
    expect(cycleDay([], '2026-09-03')).toBeNull()
  })
})

describe('avgCycleLength averages recent start-to-start gaps', () => {
  it('averages the gaps', () => {
    const len = avgCycleLength([p('2026-06-01'), p('2026-06-29'), p('2026-07-29')])
    expect(len).not.toBeNull()
    expect(len).toBe(29) // gaps 28 and 30
  })

  it('skips gaps outside 15–60 days as logging artifacts', () => {
    // 200-day gap = the user stopped logging, not a 200-day cycle.
    const len = avgCycleLength([p('2025-06-01'), p('2025-12-18'), p('2026-01-15')])
    expect(len).not.toBeNull()
    expect(len).toBe(28)
  })

  it('returns null below two usable starts', () => {
    expect(avgCycleLength([p('2026-09-01')])).toBeNull()
  })
})

describe('nextPeriodEstimate projects one personal average forward', () => {
  it('adds the average length to the latest start', () => {
    const next = nextPeriodEstimate([p('2026-07-01'), p('2026-07-29')], '2026-08-10')
    expect(next).not.toBeNull()
    expect(next).toBe('2026-08-26')
  })

  it('returns null without an average to project with', () => {
    expect(nextPeriodEstimate([p('2026-08-01')], '2026-08-10')).toBeNull()
  })
})

describe('phaseOf places the textbook phases around a personal length', () => {
  it('labels the first five days menstrual', () => {
    expect(phaseOf(1, 28).id).toBe('menstrual')
    expect(phaseOf(5, 28).id).toBe('menstrual')
  })

  it('puts the ovulation window ~14 days before the next period', () => {
    expect(phaseOf(14, 28).id).toBe('ovulation')
    expect(phaseOf(16, 30).id).toBe('ovulation')
  })

  it('is follicular before the window and luteal after', () => {
    expect(phaseOf(8, 28).id).toBe('follicular')
    expect(phaseOf(20, 28).id).toBe('luteal')
  })

  it('falls back to a 28-day textbook cycle when no personal length exists', () => {
    expect(phaseOf(14, null).id).toBe('ovulation')
  })
})

// ── The visualisation derivations ────────────────────────────────────────────

/** A cycle: `len` days from `start`, with `period` flagged days at the front. */
function cyc(start: string, len: number, period = 5): CyclePoint[] {
  const out: CyclePoint[] = []
  for (let d = 0; d < len; d++) {
    out.push({ date: addDays(start, d), flags: d < period ? ['period'] : [] })
  }
  return out
}

describe('cycleHistory', () => {
  it('is empty with nothing logged', () => {
    expect(cycleHistory([], '2026-06-01')).toEqual([])
  })

  it('measures each finished cycle to the next start, oldest first', () => {
    const e = [...cyc('2026-01-01', 29), ...cyc('2026-01-30', 27)]
    const h = cycleHistory(e, '2026-02-26')
    expect(h.map((c) => c.start)).toEqual(['2026-01-01', '2026-01-30'])
    expect(h[0]).toMatchObject({ length: 29, periodDays: 5, current: false })
  })

  it('marks the running cycle rather than mixing its partial length in', () => {
    // Day 12 of the second cycle. Reporting 12 as a cycle length would draw a
    // collapsed cycle beside a normal one on any history chart.
    const e = [...cyc('2026-01-01', 29), ...cyc('2026-01-30', 5)]
    const h = cycleHistory(e, '2026-02-10')
    expect(h[1].current).toBe(true)
    expect(h[0].current).toBe(false)
    expect(h.filter((c) => !c.current).map((c) => c.length)).toEqual([29])
  })

  it('counts a period with a forgotten day as one run of its bleeding days', () => {
    const e = [p('2026-01-01'), p('2026-01-02'), p('2026-01-04'), p('2026-01-29')]
    const h = cycleHistory(e, '2026-02-01')
    expect(h.map((c) => c.start)).toEqual(['2026-01-01', '2026-01-29'])
    expect(h[0]).toMatchObject({ length: 28, periodDays: 3 })
  })
})

describe('daysUntilNextPeriod', () => {
  it('is null until two starts anchor an average', () => {
    expect(daysUntilNextPeriod(cyc('2026-01-01', 29), '2026-01-10')).toBeNull()
  })

  it('counts forward, and goes negative when overdue', () => {
    const e = [...cyc('2026-01-01', 28), ...cyc('2026-01-29', 5)]
    // Average 28, latest start Jan 29 → next ~Feb 26.
    expect(daysUntilNextPeriod(e, '2026-02-20')).toBe(6)
    expect(daysUntilNextPeriod(e, '2026-03-01')).toBe(-3)
  })
})

describe('phaseBands', () => {
  it('covers every day of the cycle exactly once, in order', () => {
    const bands = phaseBands(30)
    expect(bands[0].from).toBe(1)
    expect(bands[bands.length - 1].to).toBe(30)
    for (let i = 1; i < bands.length; i++) expect(bands[i].from).toBe(bands[i - 1].to + 1)
  })

  it('agrees with phaseOf on every day — the two must not re-derive it apart', () => {
    for (const len of [26, 28, 31]) {
      for (const b of phaseBands(len)) {
        for (let d = b.from; d <= b.to; d++) expect(phaseOf(d, len).id).toBe(b.id)
      }
    }
  })
})

describe('flagPatternByDay', () => {
  it('returns nothing on a single cycle — one cycle is not a pattern', () => {
    expect(flagPatternByDay(cyc('2026-01-01', 29), '2026-01-29')).toEqual([])
  })

  it('counts a flag per cycle day across completed cycles only', () => {
    const e: CyclePoint[] = [
      ...cyc('2026-01-01', 28),
      ...cyc('2026-01-29', 28),
      ...cyc('2026-02-26', 3),
    ]
    // A cramp on day 2 of both completed cycles, and of the running one.
    for (const d of ['2026-01-02', '2026-01-30', '2026-02-27']) {
      e.find((x) => x.date === d)!.flags.push('cramps')
    }
    const pat = flagPatternByDay(e, '2026-02-28')
    const cramps = pat.find((p) => p.flag === 'cramps')!
    expect(cramps.cycles).toBe(2)
    expect(cramps.days.find((d) => d.day === 2)!.count).toBe(2)
  })

  it('never reports a logged no-period day as a symptom row', () => {
    const e: CyclePoint[] = [...cyc('2026-01-01', 28), ...cyc('2026-01-29', 28), ...cyc('2026-02-26', 3)]
    for (const d of ['2026-01-06', '2026-02-03']) e.find((x) => x.date === d)!.flags.push(NO_PERIOD)
    expect(flagPatternByDay(e, '2026-02-28').map((r) => r.flag)).not.toContain(NO_PERIOD)
  })
})

describe('coverline', () => {
  it('is null without enough readings to establish one', () => {
    expect(coverline([{ day: 1, temp: 97.3 }, { day: 2, temp: 97.4 }])).toBeNull()
  })

  it('is null on a flat chart — no shift, no line', () => {
    const flat = Array.from({ length: 20 }, (_, i) => ({ day: i + 1, temp: 97.3 }))
    expect(coverline(flat)).toBeNull()
  })

  it('takes the highest pre-shift reading once three days clear it', () => {
    const t = [
      97.2, 97.3, 97.1, 97.4, 97.2, 97.3, // six low, highest 97.4
      97.9, 98.0, 97.95,                   // three clear days
      97.9, 98.0,
    ].map((temp, i) => ({ day: i + 1, temp }))
    expect(coverline(t)).toBe(97.4)
  })

  it('ignores gaps rather than treating a missed morning as a low reading', () => {
    const t = [
      { day: 1, temp: 97.2 }, { day: 2, temp: 97.3 }, { day: 3 }, { day: 4, temp: 97.1 },
      { day: 5, temp: 97.4 }, { day: 6, temp: 97.2 }, { day: 7, temp: 97.3 },
      { day: 8, temp: 97.9 }, { day: 9 }, { day: 10, temp: 98.0 }, { day: 11, temp: 97.95 },
    ]
    expect(coverline(t)).toBe(97.4)
  })
})

describe('driveByPhase folds the rating along the cycle', () => {
  // One 28-day cycle starting 2026-01-01, so cycle day N is 2026-01-0N.
  const day = (n: number) => addDays('2026-01-01', n - 1)
  const rate = (n: number, drive: number): CyclePoint =>
    ({ date: day(n), flags: n <= 5 ? ['period'] : [], drive })

  it('returns null — not zero — for a phase with no ratings', () => {
    const rows = driveByPhase([p('2026-01-01'), rate(2, 4)], '2026-01-28', 28)
    const menstrual = rows.find((r) => r.id === 'menstrual')!
    // Assert presence FIRST: `expect(null).toBeGreaterThanOrEqual(0)` coerces
    // and passes, so a test shaped that way proves nothing about the value.
    expect(menstrual.avg).not.toBeNull()
    expect(menstrual.avg).toBe(4)
    const luteal = rows.find((r) => r.id === 'luteal')!
    expect(luteal.avg).toBeNull()
    expect(luteal.days).toBe(0)
  })

  it('averages only the rated days, and reports how many there were', () => {
    // Days 7 and 9 are follicular in a 28-day cycle (ovulation lands on day 14).
    const rows = driveByPhase(
      [p('2026-01-01'), rate(7, 2), rate(9, 5), { date: day(8), flags: [] }],
      '2026-01-28', 28,
    )
    const foll = rows.find((r) => r.id === 'follicular')!
    expect(foll.avg).toBe(3.5)
    expect(foll.days).toBe(2)
  })

  it('skips a rated day with no cycle day to put it on', () => {
    const rows = driveByPhase(
      [{ date: '2025-12-20', flags: [], drive: 5 }, p('2026-01-01')],
      '2026-01-28', 28,
    )
    expect(rows.every((r) => r.avg === null)).toBe(true)
  })

  it('covers all four phases in cycle order, rated or not', () => {
    const rows = driveByPhase([p('2026-01-01')], '2026-01-28', 28)
    expect(rows.map((r) => r.id)).toEqual(['menstrual', 'follicular', 'ovulation', 'luteal'])
  })
})

describe('drivePeak refuses to name a peak it cannot see', () => {
  const rows = (avgs: (number | null)[]) =>
    (['menstrual', 'follicular', 'ovulation', 'luteal'] as const).map((id, i) => ({
      id, label: id, color: 'red',
      avg: avgs[i], days: avgs[i] == null ? 0 : 3,
    }))

  it('is null with only one rated phase — one bar is not a peak', () => {
    expect(drivePeak(rows([null, 4, null, null]))).toBeNull()
  })

  it('is null on a tie, because a tie is not a finding', () => {
    expect(drivePeak(rows([null, 4, 4, null]))).toBeNull()
  })

  it('names the highest once two phases can be compared', () => {
    const peak = drivePeak(rows([2, 3, 4.5, 3]))
    expect(peak).not.toBeNull()
    expect(peak!.id).toBe('ovulation')
  })
})

/**
 * EVERY RULE, AND THE ORDER THEY FIRE IN.
 *
 * A priority list is only as good as the case that proves the second rule can
 * beat the third — `nextStep` returning one sentence means an untested rule is
 * an unreachable rule, and nothing else in the app would notice.
 */
describe('nextStep says what to do, in order of urgency', () => {
  /** A cycle starting `startedAgo` days before `today`, with no temperatures. */
  const cycleFrom = (today: string, startedAgo: number, bleed = 4): CyclePoint[] =>
    Array.from({ length: bleed }, (_, i) => p(addDays(today, -startedAgo + i)))

  const today = '2026-10-16'

  it('asks for the first period when nothing is logged', () => {
    const step = nextStep([], { today })
    expect(step.id).toBe('first')
    expect(step.group).toBe('cycle')
  })

  it('counts the days past the estimate, and does not call it a result', () => {
    // Two cycles 28 days apart, the last one starting 35 days ago: 7 days late.
    const entries = [...cycleFrom(today, 63), ...cycleFrom(today, 35)]
    const step = nextStep(entries, { today })
    expect(step.id).toBe('late')
    expect(step.text).toContain('7 days past the estimate')
    expect(step.text).not.toMatch(/pregnan|late period|problem/i)
  })

  it('says a period is due within two days, and carries the spread', () => {
    const entries = [...cycleFrom(today, 56), ...cycleFrom(today, 27)]
    const step = nextStep(entries, { today, spread: 2 })
    expect(step.id).toBe('due')
    expect(step.text).toContain('(±2d)')
  })

  /**
   * The floor that stops the page nagging a reader who has never taken a
   * temperature: `morningsSinceTemp` is `null` with no reading in 30 days, and
   * `stale` needs a number.
   */
  it('mentions a missing temperature only once temperatures are being taken', () => {
    const base = [...cycleFrom(today, 40), ...cycleFrom(today, 12)]
    expect(nextStep(base, { today }).id).not.toBe('stale')

    const withTemp = [...base, { date: addDays(today, -4), flags: [], temp: 36.4 }]
    const step = nextStep(withTemp, { today })
    expect(step.id).toBe('stale')
    expect(step.text).toContain('4 mornings')
    expect(step.group).toBe('fertility')
  })

  it('names the fertile window when today is inside it', () => {
    const entries = [...cycleFrom(today, 40), ...cycleFrom(today, 12)]
    const step = nextStep(entries, { today, fertileFrom: 10, fertileTo: 15 })
    expect(step.id).toBe('fertile')
    expect(step.text).toContain('days 10–15')
  })

  it('reports the sample size rather than hiding it, under three cycles', () => {
    const entries = [...cycleFrom(today, 40), ...cycleFrom(today, 12)]
    const step = nextStep(entries, { today })
    expect(step.id).toBe('young')
    expect(step.text).toContain('1 complete cycle')
    expect(step.group).toBe('patterns')
  })

  it('falls through to the day and the phase once the record is steady', () => {
    const entries = [0, 1, 2, 3].map((i) => cycleFrom(today, 100 - i * 28)).flat()
    const step = nextStep(entries, { today })
    expect(step.id).toBe('steady')
    expect(step.text).toMatch(/^Day \d+/)
  })

  it('always returns a sentence, so zone 1 never renders a hole', () => {
    for (const entries of [[], cycleFrom(today, 3), cycleFrom(today, 200)]) {
      expect(nextStep(entries, { today }).text.length).toBeGreaterThan(20)
    }
  })
})

describe('morningsSinceTemp distinguishes "none" from "none lately"', () => {
  it('is null when no temperature was taken in the last 30 days', () => {
    expect(morningsSinceTemp([p('2026-09-01')], '2026-10-16')).toBeNull()
    expect(morningsSinceTemp([{ date: '2026-08-01', flags: [], temp: 36.5 }], '2026-10-16')).toBeNull()
  })

  it('counts the mornings since the last one inside the window', () => {
    expect(morningsSinceTemp([{ date: '2026-10-13', flags: [], temp: 36.5 }], '2026-10-16')).toBe(3)
  })
})

describe('earlyEstimate says in words that the average is young', () => {
  it('names the cycles it rests on below three, and says nothing from three on', () => {
    expect(earlyEstimate(0)).toBe('Early estimate: no finished cycle yet, so a typical 28 days')
    expect(earlyEstimate(1)).toBe('Early estimate: based on 1 cycle')
    expect(earlyEstimate(2)).toBe('Early estimate: based on 2 cycles')
    expect(earlyEstimate(3)).toBeNull()
    expect(earlyEstimate(9)).toBeNull()
  })

  it('counts finished cycles the way the page does: two starts is one finished cycle', () => {
    const log = [p('2026-10-01'), p('2026-10-29')]
    const finished = cycleHistory(log, '2026-11-05').filter((c) => !c.current).length
    expect(earlyEstimate(finished)).toBe('Early estimate: based on 1 cycle')
  })
})
