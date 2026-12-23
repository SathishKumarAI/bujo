import { describe, expect, it } from 'vitest'
import fixture from './fixtures/google-health-week.json'
import { googleHealthToRecords } from './google-health'
import { planRecords } from './sync'
import { providerById } from './providers'
import { validateRecords } from '../ingest/validate'
import { emptyJournal } from '../storage'
import type { BodyRecord, MetricRecord, WorkoutRecord } from '../ingest/envelope'

const google = providerById('google-health')!
const parsed = () => googleHealthToRecords(fixture)
const metric = (day: string) => parsed().records.find((r): r is MetricRecord => r.kind === 'metric' && r.date === day)
const body = () => parsed().records.filter((r): r is BodyRecord => r.kind === 'body')
const workouts = () => parsed().records.filter((r): r is WorkoutRecord => r.kind === 'workout')
const droppedFor = (re: RegExp) => parsed().dropped.find((d) => re.test(d.reason))?.count ?? 0

describe('google health parser', () => {
  it('a sleep that crosses midnight lands on the wake day', () => {
    expect(metric('2026-12-19')!.sleep).toBe(7.6) // 455 min, civilEndTime 12-19
    expect(metric('2026-12-18')!.sleep).toBeUndefined()
  })

  it('a sleep with no civil time takes its day from the recorded offset, not from UTC or this browser', () => {
    // endTime 2026-12-19T22:00Z at +09:00 is 07:00 on the 20th.
    expect(metric('2026-12-20')!.sleep).toBe(6.6)
  })

  it('a nap does not add a second sleep to the day', () => {
    expect(metric('2026-12-19')!.sleep).toBe(7.6) // not 455 + 35 minutes
    expect(droppedFor(/naps/)).toBe(1)
  })

  it('int64 strings arrive as numbers: steps, resting HR and rolled-up calories', () => {
    expect(metric('2026-12-18')).toEqual({ kind: 'metric', date: '2026-12-18', steps: 8214, activeKcal: 412 })
    expect(metric('2026-12-19')).toMatchObject({ restingHR: 56, steps: 10450, activeKcal: 538 })
    expect(metric('2026-12-20')).toMatchObject({ restingHR: 57, steps: 3120, activeKcal: 140 })
  })

  it('active energy never lands in calories, which is food eaten', () => {
    for (const r of parsed().records) if (r.kind === 'metric') expect(r.calories).toBeUndefined()
  })

  it('weight in grams is stored in kg, and the latest weigh-in of a day wins', () => {
    expect(body()).toEqual([{ kind: 'body', date: '2026-12-19', weightKg: 73.1, bodyFat: 18.4 }])
  })

  it('menstrual data in a payload is counted and never imported', () => {
    expect(droppedFor(/menstrual/)).toBe(1)
    expect(parsed().records.filter((r) => r.kind === 'cycle')).toEqual([])
    expect(google.scopes.some((s) => /reproductive/.test(s))).toBe(false)
    expect(google.paths.some((p) => /menstrual/.test(p))).toBe(false)
  })

  it('an unknown exercise type is rejected and counted, not stored as other', () => {
    expect(workouts().map((w) => w.activity)).toEqual(['run', 'walk'])
    expect(droppedFor(/unmapped kind \(SURFING\)/)).toBe(1)
  })

  it('millimetres become kilometres; active duration beats the wall-clock interval', () => {
    const [run, walk] = workouts()
    expect(walk).toMatchObject({ date: '2026-12-19', key: '9000', durationMin: 45, distanceKm: 4.21, calories: 190 })
    expect(run).toMatchObject({ date: '2026-12-20', key: '9001', durationMin: 32, distanceKm: 5.003, calories: undefined })
  })

  it('every record it makes passes the import validator', () => {
    expect(validateRecords(parsed().records).rejected).toEqual([])
    // The mapped count, so a lookup that silently stops matching fails here.
    expect(parsed().records).toHaveLength(6)
  })

  it('garbage in gives nothing out, and does not throw', () => {
    expect(googleHealthToRecords(null).records).toEqual([])
    expect(googleHealthToRecords({ sleep: { data: [null, 3, { sleep: {} }] }, steps: { data: [{ steps: { countSum: 'x' } }] } }).records).toEqual([])
  })
})

describe('google health through the import planner', () => {
  it('importing the same payload twice plans zero changes', async () => {
    const first = await planRecords(google, parsed().records, emptyJournal())
    expect(first.plan.counts.added).toBeGreaterThan(0)
    const again = await planRecords(google, parsed().records, first.plan.next)
    expect(again.plan.counts).toMatchObject({ added: 0, updated: 0, conflicts: 0 })
    expect(again.plan.next.workouts).toHaveLength(2)
    expect(again.plan.next.metrics).toHaveLength(3)
  })

  it('a workout carries its source, keyed on the Google data point id', async () => {
    const { plan } = await planRecords(google, parsed().records, emptyJournal())
    expect(plan.next.workouts.map((w) => w.src).sort()).toEqual(['gh:9000', 'gh:9001'])
  })

  it('a typed sleep value is a conflict, not an overwrite', async () => {
    const j = emptyJournal()
    j.metrics.push({ date: '2026-12-19', sleep: 6 } as (typeof j.metrics)[number])
    const { plan } = await planRecords(google, parsed().records, j)
    expect(plan.next.metrics.find((m) => m.date === '2026-12-19')!.sleep).toBe(6)
    expect(plan.conflicts).toEqual([{ kind: 'metric', date: '2026-12-19', field: 'sleep', mine: 6, theirs: 7.6 }])
  })

  it('a typed weight is kept, never replaced by the scale', async () => {
    const j = emptyJournal()
    j.bodyMetrics.push({ date: '2026-12-19', weight: 70 } as (typeof j.bodyMetrics)[number])
    const { plan } = await planRecords(google, parsed().records, j)
    expect(plan.next.bodyMetrics.find((b) => b.date === '2026-12-19')!.weight).toBe(70)
    expect(plan.counts.conflicts).toBeGreaterThan(0)
  })
})
