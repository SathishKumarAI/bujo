import { describe, expect, it } from 'vitest'
import fixture from './fixtures/garmin-week.json'
import { garminToRecords } from './garmin'
import { planRecords } from './sync'
import { providerById } from './providers'
import { validateRecords } from '../ingest/validate'
import { emptyJournal } from '../storage'
import type { MetricRecord, WorkoutRecord } from '../ingest/envelope'

const garmin = providerById('garmin')!
const parsed = () => garminToRecords(fixture)
const metric = (day: string) => parsed().records.find((r): r is MetricRecord => r.kind === 'metric' && r.date === day)
const workouts = () => parsed().records.filter((r): r is WorkoutRecord => r.kind === 'workout')
const droppedFor = (re: RegExp) => parsed().dropped.find((d) => re.test(d.reason))?.count ?? 0

describe('garmin parser', () => {
  it('maps sleep, resting HR, steps and active calories onto Garmin\'s own calendar day', () => {
    expect(metric('2026-12-18')).toEqual({ kind: 'metric', date: '2026-12-18', steps: 8214, activeKcal: 412, restingHR: 58 })
    expect(metric('2026-12-19')).toMatchObject({ sleep: 7, steps: 10450, activeKcal: 538, restingHR: 56 })
    expect(metric('2026-12-20')).toMatchObject({ sleep: 6.6, steps: 3120, activeKcal: 140, restingHR: 57 })
  })

  it('a re-sent tentative summary does not add a second night or a second day', () => {
    expect(metric('2026-12-19')!.sleep).toBe(7) // the final 25200 s, not 19000 + 25200
    expect(metric('2026-12-19')!.steps).toBe(10450) // the full day, not 5000 + 10450
    expect(droppedFor(/earlier sleep/)).toBe(1)
    expect(droppedFor(/earlier daily summary/)).toBe(1)
  })

  it('time awake in bed is not counted as sleep', () => {
    // 2026-12-20 has no stages: 25560 s in bed less 1800 s awake = 6.6 h, not 7.1
    expect(metric('2026-12-20')!.sleep).toBe(6.6)
  })

  it('resting HR is the resting field, never the lowest or the average', () => {
    expect(metric('2026-12-19')!.restingHR).toBe(56) // min was 48, average 70
  })

  it('BMR and total calories never land in calories, which is food eaten', () => {
    for (const r of parsed().records) if (r.kind === 'metric') expect(r.calories).toBeUndefined()
  })

  it('stress, body battery, sleep score, SpO2 and HR samples are counted, never imported', () => {
    expect(droppedFor(/stress/)).toBe(1)
    expect(droppedFor(/body battery/)).toBe(1)
    expect(droppedFor(/sleep score/)).toBe(1)
    expect(droppedFor(/SpO2/)).toBe(1)
    expect(droppedFor(/heart-rate samples/)).toBe(1)
    const fields = new Set(parsed().records.flatMap((r) => Object.keys(r)))
    expect([...fields].filter((f) => /stress|battery|score|spo2|bpm|temp/i.test(f))).toEqual([])
  })

  it('an unknown activity is rejected and counted, not stored as other', () => {
    expect(workouts().map((w) => w.activity)).toEqual(['walk', 'run'])
    expect(droppedFor(/unmapped kind \(SURFING\)/)).toBe(1)
  })

  it('an evening run west of Greenwich lands on the watch\'s day, not the UTC day', () => {
    // 04:30 UTC on the 21st at UTC-5 is 23:30 on the 20th
    expect(workouts()[1]).toMatchObject({ date: '2026-12-20', key: 'a-run-1' })
  })

  it('distance in metres is stored in kilometres, duration in minutes', () => {
    expect(workouts()[0]).toMatchObject({ date: '2026-12-19', key: 'a-walk-1', durationMin: 45, distanceKm: 4.21, calories: 190 })
    expect(workouts()[1]).toMatchObject({ durationMin: 32, distanceKm: 5.003 })
  })

  it('every record it makes passes the import validator', () => {
    expect(validateRecords(parsed().records).rejected).toEqual([])
    // The mapped count, so a lookup that silently stops matching fails here.
    expect(parsed().records).toHaveLength(5)
  })

  it('garbage in gives nothing out, and does not throw', () => {
    expect(garminToRecords(null).records).toEqual([])
    expect(garminToRecords({ sleeps: { data: [null, 3, { calendarDate: '19 Dec' }] }, activities: { data: [{ activityType: 'RUNNING' }] } }).records).toEqual([])
  })
})

describe('garmin through the import planner', () => {
  it('importing the same payload twice plans zero changes', async () => {
    const first = await planRecords(garmin, parsed().records, emptyJournal())
    expect(first.plan.counts.added).toBeGreaterThan(0)
    const again = await planRecords(garmin, parsed().records, first.plan.next)
    expect(again.plan.counts).toMatchObject({ added: 0, updated: 0, conflicts: 0 })
    expect(again.plan.next.workouts).toHaveLength(2)
    expect(again.plan.next.metrics).toHaveLength(3)
  })

  it('a workout carries its own Garmin source, never Oura\'s', async () => {
    const { plan } = await planRecords(garmin, parsed().records, emptyJournal())
    expect(plan.next.workouts.map((w) => w.src).sort()).toEqual(['gm:a-run-1', 'gm:a-walk-1'])
  })

  it('a typed sleep value is a conflict, not an overwrite', async () => {
    const j = emptyJournal()
    j.metrics.push({ date: '2026-12-19', sleep: 6 } as (typeof j.metrics)[number])
    const { plan } = await planRecords(garmin, parsed().records, j)
    expect(plan.next.metrics.find((m) => m.date === '2026-12-19')!.sleep).toBe(6)
    expect(plan.conflicts).toEqual([{ kind: 'metric', date: '2026-12-19', field: 'sleep', mine: 6, theirs: 7 }])
  })
})
