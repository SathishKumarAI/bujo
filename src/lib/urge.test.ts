import { describe, it, expect } from 'vitest'
import {
  techniqueRanking, matchPlanForTrigger, streakVsBest, comebackStatus,
  urgeHourHistogram, peakUrgeHour, hourLabel,
  relapseWeekdayPattern, peakRelapseWeekday,
  urgeConversion, paceToRecord,
  urgeFrequencyTrend, streaksSaved, intensityStats, cleanRollup,
  timeReclaimed, addictionPortfolio, recordApproach, urgeQuietStretch,
  urgesLabelled, urgeLabelCoverage, topTied, tiedLabel, urgeDisplay,
} from './urge'

describe('urgeDisplay · one name per thing, nothing stored changes', () => {
  const adds = [{ id: 'scroll', name: 'Doomscrolling' }, { id: 'nic', name: 'Nicotine' }]
  it('shows an old "Smoking" row under the preset name the lists use now', () => {
    expect(urgeDisplay({ trigger: 'Smoking' })).toEqual({ name: 'Nicotine' })
    expect(urgeDisplay({ trigger: ' smoking ', addictionId: 'nic' }, adds)).toEqual({ name: 'Nicotine' })
  })
  it('names a bound urge by its addiction and keeps a situation as the situation', () => {
    expect(urgeDisplay({ trigger: 'Alone, late', addictionId: 'scroll' }, adds)).toEqual({ name: 'Doomscrolling', situation: 'Alone, late' })
  })
  it('leaves a person’s own word alone, and an unknown id falls back to it', () => {
    expect(urgeDisplay({ trigger: 'Instagram', addictionId: 'gone' }, adds)).toEqual({ name: 'Instagram' })
    expect(urgeDisplay({})).toEqual({ name: '' })
  })
})
import type { UrgeWin, TriggerPlan, Relapse } from './types'

const urge = (id: string, technique?: UrgeWin['technique']): UrgeWin => ({
  id, date: '2026-06-22', technique,
})

describe('techniqueRanking', () => {
  it('counts techniques, most-used first', () => {
    const log: UrgeWin[] = [
      urge('1', 'surf'), urge('2', 'surf'), urge('3', 'delay'),
      urge('4', 'surf'), urge('5', 'delay'),
    ]
    const r = techniqueRanking(log)
    expect(r).toEqual([
      { technique: 'surf', count: 3 },
      { technique: 'delay', count: 2 },
    ])
  })

  it('ignores logs missing the technique field', () => {
    const log: UrgeWin[] = [urge('1', 'halt'), urge('2'), urge('3', 'halt')]
    expect(techniqueRanking(log)).toEqual([{ technique: 'halt', count: 1 + 1 }])
  })

  it('returns [] for empty / all-untagged logs', () => {
    expect(techniqueRanking([])).toEqual([])
    expect(techniqueRanking()).toEqual([])
    expect(techniqueRanking([urge('1'), urge('2')])).toEqual([])
  })
})

describe('matchPlanForTrigger', () => {
  const plans: TriggerPlan[] = [
    { id: 'a', addiction: 'Smoking', trigger: 'after meals', coping: 'chew gum' },
    { id: 'b', addiction: 'Scrolling', trigger: 'stress at work', coping: '10-min walk' },
  ]

  it('exact match (case-insensitive)', () => {
    expect(matchPlanForTrigger(plans, 'After Meals')?.id).toBe('a')
  })

  it('partial / keyword match', () => {
    expect(matchPlanForTrigger(plans, 'stress')?.id).toBe('b')
    expect(matchPlanForTrigger(plans, 'work stress hitting')?.id).toBe('b')
  })

  it('no match returns undefined', () => {
    expect(matchPlanForTrigger(plans, 'boredom')).toBeUndefined()
    expect(matchPlanForTrigger(plans, '   ')).toBeUndefined()
    expect(matchPlanForTrigger([], 'after meals')).toBeUndefined()
  })
})

describe('streakVsBest', () => {
  it('fills proportionally toward the best', () => {
    expect(streakVsBest(5, 10)).toEqual({ current: 5, best: 10, pct: 50, daysToBeat: 5, isRecord: false })
  })

  it('marks a record when current matches or beats best', () => {
    expect(streakVsBest(10, 10)).toMatchObject({ pct: 100, daysToBeat: 0, isRecord: true })
    expect(streakVsBest(12, 10)).toMatchObject({ pct: 100, daysToBeat: 0, isRecord: true })
  })

  it('treats a zero best as already a record (nothing to beat)', () => {
    expect(streakVsBest(0, 0)).toMatchObject({ pct: 100, daysToBeat: 0, isRecord: true })
    expect(streakVsBest(3, 0)).toMatchObject({ pct: 100, isRecord: true })
  })

  it('clamps negatives', () => {
    expect(streakVsBest(-4, -2)).toMatchObject({ current: 0, best: 0, isRecord: true })
  })
})

describe('comebackStatus', () => {
  const rel = (date: string): Relapse => ({ id: date, date, trigger: '', note: '' })
  const today = '2026-06-22'

  it('fires when the current run beats the previous streak', () => {
    // prev streak: 2026-06-01 → 2026-06-06 = 5 days; current since 06-06 to 06-22 = 16 days
    const r = comebackStatus([rel('2026-06-01'), rel('2026-06-06')], '2026-06-06', today)
    expect(r).toEqual({ isComeback: true, prevStreak: 5, by: 11 })
  })

  it('does not fire while the current run is still shorter than the previous', () => {
    // prev streak 06-01→06-20 = 19 days; current since 06-20 = 2 days
    const r = comebackStatus([rel('2026-06-01'), rel('2026-06-20')], '2026-06-20', today)
    expect(r.isComeback).toBe(false)
    expect(r.prevStreak).toBe(19)
    expect(r.by).toBe(0)
  })

  it('uses a zero previous streak after a single same-day reset (nothing to beat)', () => {
    const r = comebackStatus([rel('2026-06-20')], '2026-06-20', today)
    expect(r).toEqual({ isComeback: false, prevStreak: 0, by: 0 })
  })

  it('returns no comeback when there are no relapses', () => {
    expect(comebackStatus([], '2026-06-01', today)).toEqual({ isComeback: false, prevStreak: 0, by: 0 })
  })

  it('dedupes and orders out-of-sequence relapse dates', () => {
    const r = comebackStatus([rel('2026-06-06'), rel('2026-06-01'), rel('2026-06-06')], '2026-06-06', today)
    expect(r).toEqual({ isComeback: true, prevStreak: 5, by: 11 })
  })
})

// A local-time ISO timestamp at a given hour (so getHours() round-trips).
const atHour = (h: number): string => new Date(2026, 5, 22, h, 30).toISOString()

describe('urgeHourHistogram', () => {
  it('buckets timestamped urges into a full 24-slot array', () => {
    const log: UrgeWin[] = [
      { id: '1', date: '2026-06-22', at: atHour(22) },
      { id: '2', date: '2026-06-22', at: atHour(22) },
      { id: '3', date: '2026-06-22', at: atHour(9) },
    ]
    const h = urgeHourHistogram(log)
    expect(h).toHaveLength(24)
    expect(h[22]).toEqual({ hour: 22, count: 2, heat: 1 })
    expect(h[9]).toEqual({ hour: 9, count: 1, heat: 0.5 })
    expect(h[0]).toEqual({ hour: 0, count: 0, heat: 0 })
  })

  it('skips logs without (or with an invalid) at timestamp', () => {
    const log: UrgeWin[] = [
      { id: '1', date: '2026-06-22' },
      { id: '2', date: '2026-06-22', at: 'not-a-date' },
      { id: '3', date: '2026-06-22', at: atHour(14) },
    ]
    const h = urgeHourHistogram(log)
    expect(h[14].count).toBe(1)
    expect(h.reduce((n, x) => n + x.count, 0)).toBe(1)
  })

  it('returns all-zero heat for empty / undefined input', () => {
    const h = urgeHourHistogram()
    expect(h).toHaveLength(24)
    expect(h.every((x) => x.count === 0 && x.heat === 0)).toBe(true)
  })
})

describe('peakUrgeHour', () => {
  it('returns the busiest hour with a 12-hour label', () => {
    const log: UrgeWin[] = [
      { id: '1', date: '2026-06-22', at: atHour(23) },
      { id: '2', date: '2026-06-22', at: atHour(23) },
      { id: '3', date: '2026-06-22', at: atHour(8) },
    ]
    expect(peakUrgeHour(log)).toEqual({ hour: 23, count: 2, label: '11 PM' })
  })

  it('returns undefined when nothing is timestamped', () => {
    expect(peakUrgeHour([{ id: '1', date: '2026-06-22' }])).toBeUndefined()
    expect(peakUrgeHour()).toBeUndefined()
  })
})

describe('hourLabel', () => {
  it('formats midnight, noon and PM hours', () => {
    expect(hourLabel(0)).toBe('12 AM')
    expect(hourLabel(12)).toBe('12 PM')
    expect(hourLabel(9)).toBe('9 AM')
    expect(hourLabel(21)).toBe('9 PM')
  })
})

describe('relapseWeekdayPattern', () => {
  const rel = (date: string): Relapse => ({ id: date, date, trigger: '', note: '' })

  it('counts relapses by weekday into a 7-slot array', () => {
    // 2026-06-21 is a Sunday(0); 2026-06-22 Monday(1); 2026-06-20 Saturday(6)
    const p = relapseWeekdayPattern([rel('2026-06-21'), rel('2026-06-20'), rel('2026-06-22')])
    expect(p).toHaveLength(7)
    expect(p[0]).toEqual({ day: 0, label: 'Sun', count: 1 })
    expect(p[1]).toEqual({ day: 1, label: 'Mon', count: 1 })
    expect(p[6]).toEqual({ day: 6, label: 'Sat', count: 1 })
    expect(p[3].count).toBe(0)
  })

  it('counts a duplicate date only once', () => {
    const p = relapseWeekdayPattern([rel('2026-06-20'), rel('2026-06-20')])
    expect(p[6].count).toBe(1)
  })

  it('returns all-zero for empty input', () => {
    expect(relapseWeekdayPattern().every((w) => w.count === 0)).toBe(true)
  })
})

describe('peakRelapseWeekday', () => {
  const rel = (date: string): Relapse => ({ id: date, date, trigger: '', note: '' })
  it('finds the riskiest weekday', () => {
    // two Saturdays (06-20, 06-13) vs one Monday
    const p = peakRelapseWeekday([rel('2026-06-20'), rel('2026-06-13'), rel('2026-06-22')])
    expect(p).toEqual({ day: 6, label: 'Sat', count: 2 })
  })
  it('returns undefined with no relapses', () => {
    expect(peakRelapseWeekday([])).toBeUndefined()
  })
})

describe('urgeConversion', () => {
  const urge = (id: string): UrgeWin => ({ id, date: '2026-06-22' })
  const rel = (date: string): Relapse => ({ id: date, date, trigger: '', note: '' })

  it('computes the resisted share of all urge events', () => {
    const c = urgeConversion([urge('1'), urge('2'), urge('3')], [rel('2026-06-01')])
    expect(c).toEqual({ resisted: 3, relapses: 1, total: 4, resistRate: 75 })
  })

  it('folds in pre-dated resisted wins', () => {
    const c = urgeConversion([urge('1')], [rel('2026-06-01')], 4)
    expect(c).toEqual({ resisted: 5, relapses: 1, total: 6, resistRate: 83 })
  })

  it('is 100% with wins and no resets', () => {
    expect(urgeConversion([urge('1'), urge('2')], [])).toMatchObject({ resistRate: 100 })
  })

  it('is 0% with no data at all', () => {
    expect(urgeConversion([], [])).toEqual({ resisted: 0, relapses: 0, total: 0, resistRate: 0 })
  })
})

describe('paceToRecord', () => {
  const today = '2026-06-22'

  it('projects match + beat dates while below the best', () => {
    const p = paceToRecord(10, 15, today)
    expect(p).toEqual({
      alreadyRecord: false,
      daysToMatch: 5,
      matchDate: '2026-06-27',
      beatDate: '2026-06-28',
    })
  })

  it('reports already-a-record when current >= best', () => {
    expect(paceToRecord(15, 15, today)).toEqual({ alreadyRecord: true, daysToMatch: 0 })
    expect(paceToRecord(20, 15, today)).toEqual({ alreadyRecord: true, daysToMatch: 0 })
  })

  it('clamps negative inputs', () => {
    expect(paceToRecord(-3, -1, today)).toMatchObject({ alreadyRecord: true })
  })
})

describe('urgeFrequencyTrend', () => {
  const today = '2026-06-22' // a Monday
  const day = (d: string): UrgeWin => ({ id: d, date: d })

  it('buckets urges into consecutive 7-day windows, oldest first', () => {
    // window of 2 weeks ends 06-22 → starts 06-09. Bucket0=[06-09..06-15], Bucket1=[06-16..06-22]
    const log: UrgeWin[] = [day('2026-06-10'), day('2026-06-12'), day('2026-06-20')]
    const t = urgeFrequencyTrend(log, 2, today)
    expect(t.weeks).toHaveLength(2)
    expect(t.weeks[0]).toEqual({ weekStart: '2026-06-09', count: 2 })
    expect(t.weeks[1]).toEqual({ weekStart: '2026-06-16', count: 1 })
    expect(t.total).toBe(3)
    expect(t.avgPerWeek).toBe(1.5)
    expect(t.delta).toBe(-1) // last(1) − first(2)
  })

  it('ignores urges outside the window and prefers the at timestamp', () => {
    const log: UrgeWin[] = [
      { id: 'a', date: '2026-01-01' }, // way before window
      { id: 'b', date: '2026-06-30' }, // after today
      { id: 'c', date: '2026-06-01', at: '2026-06-20T10:00:00.000Z' }, // at wins → in window
    ]
    const t = urgeFrequencyTrend(log, 2, today)
    expect(t.total).toBe(1)
    expect(t.weeks[1].count).toBe(1)
  })

  it('reports a downward direction when later weeks ease off', () => {
    const log: UrgeWin[] = [
      day('2026-06-02'), day('2026-06-03'), day('2026-06-04'), // earliest week heavy
      day('2026-06-20'), // recent week light
    ]
    const t = urgeFrequencyTrend(log, 3, today)
    expect(t.direction).toBe('down')
  })

  it('is flat / empty for no logs', () => {
    const t = urgeFrequencyTrend([], 4, today)
    expect(t.total).toBe(0)
    expect(t.direction).toBe('flat')
    expect(t.weeks).toHaveLength(4)
  })
})

describe('streaksSaved', () => {
  const today = '2026-06-22'
  it('counts the log plus pre-dated wins, and today separately', () => {
    const log: UrgeWin[] = [
      { id: '1', date: '2026-06-22' },
      { id: '2', date: '2026-06-22', at: '2026-06-22T09:00:00.000Z' },
      { id: '3', date: '2026-06-10' },
    ]
    expect(streaksSaved(log, 4, today)).toEqual({ saved: 7, savedToday: 2 })
  })

  it('handles empty input', () => {
    expect(streaksSaved([], 0, today)).toEqual({ saved: 0, savedToday: 0 })
    expect(streaksSaved(undefined, -3, today)).toEqual({ saved: 0, savedToday: 0 })
  })
})

describe('intensityStats', () => {
  const u = (id: string, intensity?: UrgeWin['intensity']): UrgeWin => ({ id, date: '2026-06-22', intensity })

  it('buckets, averages and finds the mode', () => {
    const log: UrgeWin[] = [u('1', 5), u('2', 3), u('3', 5), u('4', 1)]
    const s = intensityStats(log)
    expect(s.rated).toBe(4)
    expect(s.buckets).toEqual([1, 0, 1, 0, 2]) // levels 1,3,5,5
    expect(s.avg).toBe(3.5)
    expect(s.mode).toBe(5)
  })

  it('reports a negative trend when recent urges are milder', () => {
    // earlier half strong (5,5), recent half weak (1,1)
    const log: UrgeWin[] = [u('1', 5), u('2', 5), u('3', 1), u('4', 1)]
    expect(intensityStats(log).trend).toBe(-4)
  })

  it('ignores unrated / out-of-range entries', () => {
    const log: UrgeWin[] = [u('1'), u('2', 4), { id: '3', date: '2026-06-22', intensity: 9 as unknown as UrgeWin['intensity'] }]
    const s = intensityStats(log)
    expect(s.rated).toBe(1)
    expect(s.avg).toBe(4)
  })

  it('returns zeros with no rated urges', () => {
    expect(intensityStats([])).toEqual({ buckets: [0, 0, 0, 0, 0], rated: 0, avg: 0, mode: undefined, trend: 0 })
  })
})

describe('cleanRollup', () => {
  const today = '2026-06-22' // Monday
  const rel = (date: string): Relapse => ({ id: date, date, trigger: '', note: '' })

  it('counts fully reset-free weeks and months in the span', () => {
    // Journey from 2026-05-01 to 2026-06-22, one reset on 2026-05-15.
    const r = cleanRollup([rel('2026-05-15')], '2026-05-01', today)
    // May + June = 2 months; May dirtied → 1 clean month.
    expect(r.totalMonths).toBe(2)
    expect(r.cleanMonths).toBe(1)
    // One reset dirties exactly one week; the rest of the spanned weeks are clean.
    expect(r.cleanWeeks).toBe(r.totalWeeks - 1)
    expect(r.totalWeeks).toBeGreaterThan(1)
  })

  it('treats the whole span as clean when there are no resets', () => {
    const r = cleanRollup([], '2026-06-01', today)
    expect(r.cleanWeeks).toBe(r.totalWeeks)
    expect(r.cleanMonths).toBe(r.totalMonths)
    expect(r.totalMonths).toBe(1) // all June
  })

  it('extends the span back to a relapse earlier than startedOn', () => {
    // startedOn after a reset that lives in an earlier month.
    const r = cleanRollup([rel('2026-04-10')], '2026-06-20', today)
    expect(r.totalMonths).toBe(3) // Apr, May, Jun
    expect(r.cleanMonths).toBe(2) // Apr dirtied
  })

  it('collapses duplicate reset dates', () => {
    const r = cleanRollup([rel('2026-06-10'), rel('2026-06-10')], '2026-06-01', today)
    expect(r.cleanWeeks).toBe(r.totalWeeks - 1)
  })

  it('handles a future startedOn defensively', () => {
    expect(cleanRollup([], '2026-12-01', today)).toEqual({ cleanWeeks: 0, cleanMonths: 0, totalWeeks: 0, totalMonths: 0 })
  })
})

describe('timeReclaimed (#344)', () => {
  it('multiplies clean days by the per-day rate and splits into days+hours', () => {
    const r = timeReclaimed(30, 2) // 60 hours
    expect(r.hours).toBe(60)
    expect(r.days).toBe(2)
    expect(r.remHours).toBe(12)
    expect(r.perDay).toBe(2)
  })

  it('floors fractional hour totals', () => {
    expect(timeReclaimed(3, 1.5).hours).toBe(4) // 4.5 → 4
  })

  it('clamps negative inputs to zero', () => {
    expect(timeReclaimed(-5, 2)).toEqual({ hours: 0, days: 0, remHours: 0, perDay: 2 })
    expect(timeReclaimed(10, -3)).toEqual({ hours: 0, days: 0, remHours: 0, perDay: 0 })
  })

  it('returns all zeros for a zero streak', () => {
    expect(timeReclaimed(0, 4)).toEqual({ hours: 0, days: 0, remHours: 0, perDay: 4 })
  })
})

describe('addictionPortfolio (#408)', () => {
  const rel = (date: string): Relapse => ({ id: date, date, trigger: '', note: '' })
  const today = '2026-06-22'

  it('ranks addictions by current streak, longest first', () => {
    const rows = addictionPortfolio([
      { id: 'a', name: 'Sugar', startedOn: '2026-06-20', best: 5, relapses: [] }, // 2d
      { id: 'b', name: 'Smoking', startedOn: '2026-06-12', best: 10, relapses: [] }, // 10d
    ], today)
    expect(rows.map((r) => r.name)).toEqual(['Smoking', 'Sugar'])
    expect(rows[0].current).toBe(10)
    expect(rows[1].current).toBe(2)
  })

  it('counts resets and lifetime clean days from the relapse history', () => {
    const rows = addictionPortfolio([
      { id: 'a', name: 'Vaping', startedOn: '2026-06-18', best: 0, relapses: [rel('2026-06-10'), rel('2026-06-18')] },
    ], today)
    const r = rows[0]
    expect(r.resets).toBe(2)
    expect(r.current).toBe(4) // 18 → 22
    // gap 10→18 = 7 clean days between, plus the live 4 → 11
    expect(r.totalClean).toBe(11)
    expect(r.best).toBe(4) // best lifts to at least the current run
  })

  it('flags an addiction reset today and dedupes duplicate reset dates', () => {
    const rows = addictionPortfolio([
      { id: 'a', name: 'Caffeine', startedOn: today, best: 9, relapses: [rel(today), rel(today)] },
    ], today)
    expect(rows[0].resetToday).toBe(true)
    expect(rows[0].resets).toBe(1)
    expect(rows[0].current).toBe(0)
    expect(rows[0].best).toBe(9)
  })

  it('returns [] for empty / nullish input', () => {
    expect(addictionPortfolio([], today)).toEqual([])
    expect(addictionPortfolio(undefined, today)).toEqual([])
  })
})

describe('recordApproach (#321)', () => {
  it('escalates tiers as the run nears the best', () => {
    expect(recordApproach(0, 20).tier).toBe('far')
    expect(recordApproach(14, 20).tier).toBe('near') // 6 to go
    expect(recordApproach(18, 20).tier).toBe('close') // 2 to go
    expect(recordApproach(19, 20).tier).toBe('edge') // 1 to go
  })

  it('reports a record once current matches or passes best', () => {
    expect(recordApproach(20, 20)).toEqual({ daysToBeat: 0, isRecord: true, tier: 'record' })
    expect(recordApproach(25, 20)).toEqual({ daysToBeat: 0, isRecord: true, tier: 'record' })
  })

  it('computes daysToBeat and clamps negatives', () => {
    expect(recordApproach(12, 20).daysToBeat).toBe(8)
    expect(recordApproach(-3, 20).daysToBeat).toBe(20)
  })
})

describe('urgeQuietStretch', () => {
  const today = '2026-06-22'
  it('returns days since the most-recent logged urge', () => {
    const log: UrgeWin[] = [
      { id: '1', date: '2026-06-15' },
      { id: '2', date: '2026-06-19' },
    ]
    expect(urgeQuietStretch(log, today)).toEqual({ days: 3, lastDate: '2026-06-19', empty: false })
  })

  it('prefers the at-timestamp over date and clamps future logs to 0', () => {
    const log: UrgeWin[] = [
      { id: '1', date: '2026-06-01', at: '2026-06-25T08:00:00.000Z' },
    ]
    expect(urgeQuietStretch(log, today).days).toBe(0)
    expect(urgeQuietStretch(log, today).lastDate).toBe('2026-06-25')
  })

  it('reports empty when there is no log', () => {
    expect(urgeQuietStretch([], today)).toEqual({ days: 0, empty: true })
    expect(urgeQuietStretch(undefined, today)).toEqual({ days: 0, empty: true })
  })
})

describe('urgesLabelled · the only urge→addiction link the model has', () => {
  const log: UrgeWin[] = [
    { id: '1', date: '2026-06-01', trigger: 'Doomscrolling' },
    { id: '2', date: '2026-06-02', trigger: ' doomscrolling ' },
    { id: '3', date: '2026-06-03', trigger: 'Smoking' },
    { id: '4', date: '2026-06-04' },
  ]

  it('matches the label case- and whitespace-insensitively', () => {
    expect(urgesLabelled(log, 'Doomscrolling').map((u) => u.id)).toEqual(['1', '2'])
  })

  /**
   * `URGE_PRESETS` used to say "Smoking" where `ADDICTION_PRESETS` says
   * "Nicotine". The page already SHOWS an old "Smoking" row as Nicotine
   * (`urgeDisplay`), so an exact join counted a row the reader sees as
   * Nicotine as nothing: two answers about one row. The join now reads the
   * same `URGE_ALIAS` table, which is an explicit list of old spellings, not
   * a loose rule, so it still cannot cross-hit.
   */
  it('counts an old "Smoking" row as Nicotine, as the page shows it', () => {
    expect(urgesLabelled(log, 'Nicotine').map((u) => u.id)).toEqual(['3'])
    expect(urgeLabelCoverage(log, ['Nicotine'])).toEqual({ matched: 1, total: 4 })
  })

  it('stays exact past the alias table: no substring guesses', () => {
    expect(urgesLabelled(log, 'Doom')).toEqual([])
    expect(urgesLabelled([{ id: '9', date: '2026-06-09', trigger: 'Smoking weed' }], 'Nicotine')).toEqual([])
  })

  it('ignores untagged urges and an empty name', () => {
    expect(urgesLabelled(log, '')).toEqual([])
    expect(urgesLabelled(log, '   ')).toEqual([])
    expect(urgesLabelled(undefined, 'Smoking')).toEqual([])
  })
})

describe('urgeLabelCoverage', () => {
  const log: UrgeWin[] = [
    { id: '1', date: '2026-06-01', trigger: 'Doomscrolling' },
    { id: '2', date: '2026-06-02', trigger: 'Smoking' },
    { id: '3', date: '2026-06-03', trigger: 'Porn' },
    { id: '4', date: '2026-06-04' },
  ]

  /** A clock built from one of four urges must not look like one built from four. */
  it('reports the matched count against the whole log, not against itself', () => {
    // Doomscrolling, and "Smoking" read as Nicotine through `URGE_ALIAS`.
    expect(urgeLabelCoverage(log, ['Nicotine', 'Doomscrolling'])).toEqual({ matched: 2, total: 4 })
  })

  it('counts nothing when no tracked name is logged, and still reports the total', () => {
    expect(urgeLabelCoverage(log, ['Sugar'])).toEqual({ matched: 0, total: 4 })
    expect(urgeLabelCoverage(log, [])).toEqual({ matched: 0, total: 4 })
  })

  it('survives an empty log', () => {
    expect(urgeLabelCoverage([], ['Sugar'])).toEqual({ matched: 0, total: 0 })
  })
})

/**
 * A tie is not a winner.
 *
 * "HALT pattern: Lonely most often · 6×" was printed above a list reading
 * `Lonely 6 · Tired 6 · Angry 1` — the headline picked a winner that the
 * evidence under it did not support, and what decided it was the order the
 * states happen to be declared in.
 */
describe('topTied', () => {
  it('returns every row sharing the top count', () => {
    const rows = [{ label: 'Lonely', count: 6 }, { label: 'Tired', count: 6 }, { label: 'Angry', count: 1 }]
    expect(topTied(rows).map((r) => r.label)).toEqual(['Lonely', 'Tired'])
  })

  it('returns one row when there is a clear winner', () => {
    expect(topTied([{ count: 4 }, { count: 2 }])).toHaveLength(1)
  })

  it('is empty for an empty tally, rather than inventing a leader', () => {
    expect(topTied([])).toEqual([])
  })
})

describe('tiedLabel', () => {
  it('names one, two or three', () => {
    expect(tiedLabel(['Lonely'])).toBe('Lonely')
    expect(tiedLabel(['Lonely', 'Tired'])).toBe('Lonely & Tired')
    expect(tiedLabel(['Lonely', 'Tired', 'Angry'])).toBe('Lonely, Tired & Angry')
  })

  it('counts rather than listing once a tie stops being readable', () => {
    expect(tiedLabel(['A', 'B', 'C', 'D'])).toBe('4 of them, tied')
  })

  it('says nothing when there is nothing', () => {
    expect(tiedLabel([])).toBe('')
  })
})
