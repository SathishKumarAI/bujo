import { describe, expect, it } from 'vitest'
import fixture from './fixtures/oura-week.json'
import { ouraToRecords } from './oura'
import { planRecords } from './sync'
import { providerById } from './providers'
import { validateRecords } from '../ingest/validate'
import { emptyJournal } from '../storage'
import type { MetricRecord, WorkoutRecord } from '../ingest/envelope'

const oura = providerById('oura')!
const parsed = () => ouraToRecords(fixture)
const metric = (day: string) => parsed().records.find((r): r is MetricRecord => r.kind === 'metric' && r.date === day)
const workouts = () => parsed().records.filter((r): r is WorkoutRecord => r.kind === 'workout')
const droppedFor = (re: RegExp) => parsed().dropped.find((d) => re.test(d.reason))?.count ?? 0

describe('oura parser', () => {
  it('maps sleep hours, steps and active calories onto Oura\'s own day', () => {
    expect(metric('2026-12-19')).toMatchObject({ sleep: 7, steps: 10450, activeKcal: 538 })
    expect(metric('2026-12-20')).toMatchObject({ sleep: 6.6, steps: 3120, activeKcal: 140 })
    // A day with activity and no sleep still lands, with no invented sleep.
    expect(metric('2026-12-18')).toEqual({ kind: 'metric', date: '2026-12-18', steps: 8214, activeKcal: 412 })
  })

  it('a nap does not add a second sleep to the day', () => {
    expect(metric('2026-12-19')!.sleep).toBe(7) // 25200 s, not 25200 + 1800
    expect(droppedFor(/naps/)).toBe(1)
  })

  it('resting HR is the overnight average, never the lowest heart rate', () => {
    expect(metric('2026-12-19')!.restingHR).toBe(56) // average 55.6; lowest was 48
    expect(metric('2026-12-20')!.restingHR).toBe(57)
  })

  it('total calories never land in calories, which is food eaten', () => {
    for (const r of parsed().records) if (r.kind === 'metric') expect(r.calories).toBeUndefined()
  })

  it('HRV, sleep score and heart-rate samples are counted, never imported', () => {
    expect(droppedFor(/HRV/)).toBe(2)
    expect(droppedFor(/sleep score/)).toBe(2)
    expect(droppedFor(/heart-rate samples/)).toBe(3)
    const fields = new Set(parsed().records.flatMap((r) => Object.keys(r)))
    expect([...fields].filter((f) => /hrv|score|bpm|temp/i.test(f))).toEqual([])
  })

  it('an unknown activity is rejected and counted, not stored as other', () => {
    expect(workouts().map((w) => w.activity)).toEqual(['walk', 'run'])
    expect(droppedFor(/unmapped kind \(surfing\)/)).toBe(1)
  })

  it('a workout distance in metres is stored in kilometres, its duration in minutes', () => {
    expect(workouts()[0]).toMatchObject({ date: '2026-12-19', key: 'wk-walk-1', durationMin: 45, distanceKm: 4.21, calories: 190 })
    expect(workouts()[1]).toMatchObject({ durationMin: 32, distanceKm: 5.003 })
  })

  it('every record it makes passes the import validator', () => {
    expect(validateRecords(parsed().records).rejected).toEqual([])
    // The mapped count, so a lookup that silently stops matching fails here.
    expect(parsed().records).toHaveLength(5)
  })

  it('garbage in gives nothing out, and does not throw', () => {
    expect(ouraToRecords(null).records).toEqual([])
    expect(ouraToRecords({ sleep: { data: [null, 3, { type: 'long_sleep' }] } }).records).toEqual([])
  })
})

describe('oura through the import planner', () => {
  it('importing the same payload twice plans zero changes', async () => {
    const first = await planRecords(oura, parsed().records, emptyJournal())
    expect(first.plan.counts.added).toBeGreaterThan(0)
    const again = await planRecords(oura, parsed().records, first.plan.next)
    expect(again.plan.counts).toMatchObject({ added: 0, updated: 0, conflicts: 0 })
    expect(again.plan.next.workouts).toHaveLength(2)
    expect(again.plan.next.metrics).toHaveLength(3)
  })

  it('a workout carries its source, keyed on the Oura id', async () => {
    const { plan } = await planRecords(oura, parsed().records, emptyJournal())
    expect(plan.next.workouts.map((w) => w.src).sort()).toEqual(['ou:wk-run-1', 'ou:wk-walk-1'])
  })

  it('a typed sleep value is a conflict, not an overwrite', async () => {
    const j = emptyJournal()
    j.metrics.push({ date: '2026-12-19', sleep: 6 } as (typeof j.metrics)[number])
    const { plan } = await planRecords(oura, parsed().records, j)
    expect(plan.next.metrics.find((m) => m.date === '2026-12-19')!.sleep).toBe(6)
    expect(plan.conflicts).toEqual([{ kind: 'metric', date: '2026-12-19', field: 'sleep', mine: 6, theirs: 7 }])
  })

  it('a ring that rescores steps updates them in place, with no second row', async () => {
    const first = await planRecords(oura, parsed().records, emptyJournal())
    const rescored = parsed().records.map((r) => (r.kind === 'metric' && r.date === '2026-12-20' ? { ...r, steps: 9000 } : r))
    const again = await planRecords(oura, rescored, first.plan.next)
    expect(again.plan.counts).toMatchObject({ updated: 1, conflicts: 0 })
    expect(again.plan.next.metrics.filter((m) => m.date === '2026-12-20')).toHaveLength(1)
  })
})
