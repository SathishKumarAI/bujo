import { describe, expect, it } from 'vitest'
import fixture from './fixtures/health-auto-export-week.json'
import { HAE_MAX_BYTES, haeToRecords, readHaeFile } from './healthAutoExport'
import { ofArray, plan } from '../ingest/plan'
import { validateRecords } from '../ingest/validate'
import { emptyJournal } from '../storage'
import type { BodyRecord, CycleRecord, MetricRecord, WorkoutRecord } from '../ingest/envelope'

const parsed = () => haeToRecords(fixture)
const metric = (day: string) => parsed().records.find((r): r is MetricRecord => r.kind === 'metric' && r.date === day)
const workouts = () => parsed().records.filter((r): r is WorkoutRecord => r.kind === 'workout')
const droppedFor = (re: RegExp) => parsed().dropped.find((d) => re.test(d.reason))?.count ?? 0
const run = async (records: unknown[], journal = emptyJournal()) => {
  const v = validateRecords(records)
  return plan(ofArray(v.records), journal, { source: 'health-auto-export' })
}

describe('health auto export parser', () => {
  it('maps steps, active energy, resting HR and food onto the day written in the date string', () => {
    expect(metric('2026-12-18')).toEqual({ kind: 'metric', date: '2026-12-18', steps: 9120, activeKcal: 412, restingHR: 58, calories: 2150 })
  })

  it('a phone and a watch counting the same walk are never added together', () => {
    expect(metric('2026-12-18')!.steps).toBe(9120) // the watch, not 18920 and not the phone's 9800
    expect(metric('2026-12-19')!.steps).toBe(4000) // the phone is the only source that day
  })

  it('sleep is the summarized total, on the wake day', () => {
    expect(metric('2026-12-19')!.sleep).toBe(7.5)
  })

  it('weight is stored in kg from lb, the later reading wins, body fat is a percentage', () => {
    const b = parsed().records.find((r): r is BodyRecord => r.kind === 'body')!
    expect(b.date).toBe('2026-12-18')
    expect(b.weightKg).toBeCloseTo(79.74, 2)
    expect(b.bodyFat).toBe(18.5)
  })

  it('basal temperature is the first reading of the day, in Celsius', () => {
    const c = parsed().records.find((r): r is CycleRecord => r.kind === 'cycle')!
    expect(c.tempC).toBeCloseTo(36.5, 1) // 97.7 F on waking, not the 98.9 F of the afternoon
  })

  it('maps v2 and v1 workouts: minutes, km, kcal, and a key that survives a re-export', () => {
    const w = workouts()
    expect(w.map((x) => x.activity)).toEqual(['run', 'strength', 'walk'])
    expect(w[0]).toMatchObject({ date: '2026-12-19', key: '7B1C2D3E-0001-4000-8000-000000000001', durationMin: 32, calories: 330 })
    expect(w[0].distanceKm).toBeCloseTo(4.99, 2) // 3.1 mi
    expect(w[1]).toMatchObject({ durationMin: 50, calories: 300 }) // 1255.2 kJ with no active energy
    // v1 has no id: the start string is the key, and no `at` is set (validate checks `at` against this browser's day)
    expect(w[2]).toMatchObject({ date: '2026-12-21', key: '2026-12-21 12:00:00 -0800', durationMin: 45, distanceKm: 4.2, calories: 150 })
    expect(w.every((x) => x.at === undefined)).toBe(true)
  })

  it('an unknown activity is rejected and counted, not stored as other', () => {
    expect(workouts()).toHaveLength(3)
    expect(droppedFor(/unmapped kind \(surfing\)/)).toBe(1)
  })

  it('what the journal has no field for is counted, never imported', () => {
    expect(droppedFor(/heart_rate/)).toBe(1)
    expect(droppedFor(/blood_pressure/)).toBe(1)
    expect(droppedFor(/symptoms/)).toBe(1)
    expect(droppedFor(/cycle tracking/)).toBe(1)
    const fields = new Set(parsed().records.flatMap((r) => Object.keys(r)))
    expect([...fields].filter((f) => /route|latitude|hrv|systolic/i.test(f))).toEqual([])
  })

  it('an unrecognised unit drops the reading and counts it', () => {
    const r = haeToRecords({ data: { metrics: [{ name: 'weight_body_mass', units: 'oz', data: [{ qty: 100, date: '2026-12-18 07:00:00 -0800' }] }] } })
    expect(r.records).toEqual([])
    expect(r.dropped.some((d) => /unit/.test(d.reason))).toBe(true)
  })

  it('every record it makes passes the import validator, and the mapped count is pinned', () => {
    expect(validateRecords(parsed().records).rejected).toEqual([])
    expect(parsed().records).toHaveLength(7) // 2 days, 1 body, 1 cycle, 3 workouts
  })

  it('garbage in gives nothing out, and does not throw', () => {
    expect(haeToRecords(null).records).toEqual([])
    expect(haeToRecords({ data: { metrics: [null, 3, { name: 'step_count', data: [null, { qty: 'x' }, { qty: 5 }] }], workouts: ['x', {}] } }).records).toEqual([])
  })

  it('a __proto__ or constructor key in the file pollutes nothing', () => {
    const text = '{"__proto__":{"polluted":"yes"},"data":{"__proto__":{"polluted":"yes"},"metrics":[{"name":"__proto__","units":"count","data":[{"qty":1,"date":"2026-12-18 00:00:00 -0800","__proto__":{"polluted":"yes"}}]},{"name":"constructor","data":[]},{"name":"step_count","units":"count","data":[{"qty":7,"date":"2026-12-18 00:00:00 -0800","source":"__proto__"}]}],"workouts":[{"name":"constructor","start":"2026-12-18 07:00:00 -0800","end":"2026-12-18 07:10:00 -0800"}]}}'
    const r = haeToRecords(JSON.parse(text))
    expect(({} as Record<string, unknown>).polluted).toBeUndefined()
    expect(Object.prototype.hasOwnProperty.call(Object.prototype, 'polluted')).toBe(false)
    expect(r.records).toEqual([{ kind: 'metric', date: '2026-12-18', steps: 7 }])
  })
})

describe('health auto export file reading', () => {
  const file = (text: string) => new File([text], 'HealthAutoExport.json', { type: 'application/json' })

  it('reads a valid file and says what it found', async () => {
    const r = await readHaeFile(file(JSON.stringify(fixture)))
    expect(r.records).toHaveLength(7)
    expect(r.lines.join(' ')).toMatch(/3 workouts/)
  })

  it('a file that is not JSON is refused with a plain message', async () => {
    await expect(readHaeFile(file('<HealthData/>'))).rejects.toThrow(/not JSON/)
  })

  it('JSON from somewhere else is refused, naming what was expected', async () => {
    await expect(readHaeFile(file('{"hello":1}'))).rejects.toThrow(/Health Auto Export/)
    await expect(readHaeFile(file('[1,2]'))).rejects.toThrow(/Health Auto Export/)
  })

  it('a file over the size cap is refused before it is read', async () => {
    const big = { size: HAE_MAX_BYTES + 1, text: () => { throw new Error('must not be read') } } as unknown as File
    await expect(readHaeFile(big)).rejects.toThrow(/too large/)
  })
})

describe('health auto export through the import planner', () => {
  it('importing the same file twice plans zero changes', async () => {
    const first = await run(parsed().records)
    expect(first.counts.added).toBeGreaterThan(0)
    const again = await run(parsed().records, first.next)
    expect(again.counts).toMatchObject({ added: 0, updated: 0, conflicts: 0 })
    expect(again.next.workouts).toHaveLength(3)
    expect(first.next.workouts.map((w) => w.src).sort()).toEqual([
      'hae:2026-12-21 12:00:00 -0800', 'hae:7B1C2D3E-0001-4000-8000-000000000001', 'hae:7B1C2D3E-0002-4000-8000-000000000002',
    ])
  })

  it('a workout you edited is kept, and the import says so', async () => {
    const first = await run(parsed().records)
    const edited = structuredClone(first.next)
    const mine = edited.workouts.find((w) => w.src?.endsWith('0001-4000-8000-000000000001'))!
    mine.durationMin = 40
    const again = await run(parsed().records, edited)
    expect(again.next.workouts.find((w) => w.id === mine.id)!.durationMin).toBe(40)
    expect(again.counts.conflicts).toBeGreaterThan(0)
    expect(again.conflicts.some((c) => c.kind === 'workout' && c.field === 'durationMin')).toBe(true)
  })

  it('a typed sleep value is a conflict, not an overwrite', async () => {
    const j = emptyJournal()
    j.metrics.push({ date: '2026-12-19', sleep: 6 } as (typeof j.metrics)[number])
    const p = await run(parsed().records, j)
    expect(p.next.metrics.find((m) => m.date === '2026-12-19')!.sleep).toBe(6)
    expect(p.conflicts).toContainEqual({ kind: 'metric', date: '2026-12-19', field: 'sleep', mine: 6, theirs: 7.5 })
  })
})
