import { describe, expect, it } from 'vitest'
import { monthsLogged } from './insightsRecords'
import { emptyJournal } from './storage'

describe('monthsLogged: Browse by month', () => {
  it('never lists a month after today, even with an entry or a plan dated in it (Jan 2027 in Dec 2026)', () => {
    const d = emptyJournal()
    d.metrics.push({ date: '2026-11-03', mood: 6 }, { date: '2026-12-01', mood: 7 }, { date: '2026-12-22', mood: 5 })
    // A task dated next month and next month's plan: scheduled, not logged.
    d.entries.push({ id: 'e1', date: '2027-01-04', type: 'task', text: 'Renew passport' } as (typeof d.entries)[number])
    d.monthly.push({ ym: '2027-01' } as (typeof d.monthly)[number])
    // A later day in this month is not logged yet either.
    d.metrics.push({ date: '2026-12-28', mood: 6 })
    expect(monthsLogged(d, '2026-12-23')).toEqual([
      { ym: '2026-12', days: 2 },
      { ym: '2026-11', days: 1 },
    ])
  })

  it('keeps a past month that has only a plan, at 0 days, so the plan stays reachable', () => {
    const d = emptyJournal()
    d.monthly.push({ ym: '2026-10' } as (typeof d.monthly)[number])
    expect(monthsLogged(d, '2026-12-23')).toEqual([{ ym: '2026-10', days: 0 }])
  })
})
