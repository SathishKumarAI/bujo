/**
 * GOOGLE HEALTH API (Fitbit, Pixel Watch) -> IMPORT RECORDS. A pure function
 * from Google Health API v4 documents to `ImportRecord[]`.
 *
 * OWNS: field mapping, unit conversion, the day each value belongs to, and the
 * count of everything it did not import.
 * DOES NOT OWN: fetching (`connect.ts`), the v4 request shapes (filters,
 * `:dailyRollUp` bodies, `api/health-token.ts`), validation and merge
 * (`lib/ingest`).
 * Sources (read 2026-12-23): https://developers.google.com/health/data-types,
 * https://developers.google.com/health/reference/rest/v4/users.dataTypes.dataPoints,
 * https://developers.google.com/health/aggregate-data,
 * https://developers.google.com/health/data-types/sleep
 *
 * Input is keyed by data type, each value `{ data: [...] }`: the proxy turns
 * v4's `dataPoints` / `rollupDataPoints` into `data`, so this parser and
 * `connect.ts` see the same envelope as Oura.
 *
 * Mapping (and only this; `docs/health-integrations/architecture.md` §6):
 *
 * | Google Health | Journal | Note |
 * |---|---|---|
 * | `sleep.summary.minutesAsleep` | `sleep` (h, 1 dp) | wake day = `interval.civilEndTime`; naps dropped; one main sleep per day |
 * | `daily-resting-heart-rate.beatsPerMinute` | `restingHR` | Google's own daily resting figure, its own `date` |
 * | `steps` daily roll-up `countSum` | `steps` | the day is the roll-up window's civil start |
 * | `active-energy-burned` daily roll-up | `activeKcal` | never `calories`, which is food |
 * | `exercise` | `workouts[]` | explicit type map; `src` is `gh:<data point id>` |
 * | `weight.weightGrams` | body `weightKg` | the latest weigh-in of the day |
 * | `body-fat.percentage` | body `bodyFat` | the latest reading of the day |
 *
 * Never read: menstrual data. The API has it write only, and cycle data never
 * takes a server path (`cyclePrivacy.ts`); a `menstrual-period` document is
 * counted and dropped, never mapped. Not fetched, no journal field: HRV,
 * SpO2, respiratory rate, sleep stages, VO2 max, heart-rate samples.
 */
import type { ActivityKey } from '../../domain/activities'
import type { BodyRecord, MetricRecord, WorkoutRecord } from '../ingest/envelope'
import type { ParseResult } from './oura'

/**
 * `Exercise.ExerciseType` -> journal activity. Anything not here is rejected,
 * never `other`. Names copied from the v4 enum, read 2026-12-23.
 */
export const GOOGLE_ACTIVITY: Record<string, ActivityKey> = {
  WALKING: 'walk', POWER_WALKING: 'walk', TREADMILL_WALK: 'walk', INCLINE_WALK: 'walk',
  RUNNING: 'run', TRACK_RUN: 'run', TRAIL_RUN: 'run', TREADMILL: 'run',
  BIKING: 'cycle', OUTDOOR_BIKE: 'cycle', STATIONARY_BIKE: 'cycle', MOUNTAIN_BIKE: 'cycle',
  SWIMMING: 'swim', SWIMMING_POOL: 'swim', SWIMMING_OPEN_WATER: 'swim',
  HIKING: 'hike',
  ROWING: 'row', ROWING_MACHINE: 'row',
  YOGA: 'yoga',
  HIIT: 'hiit', INTERVAL_WORKOUT: 'hiit',
  STRENGTH_TRAINING: 'strength', WEIGHTS: 'strength', WEIGHTLIFTING: 'strength', FREE_WEIGHTS: 'strength',
  // shortcut: the enum was read as spelling it PICKELBALL; if Pickleball sessions come back "unmapped", add the name the API sends.
  PICKELBALL: 'pickleball', PICKLEBALL: 'pickleball',
}

type Docs = Record<string, { data?: unknown[] } | undefined>
type Obj = Record<string, unknown>

const obj = (v: unknown): Obj | undefined => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : undefined)
/** v4 sends int64 as strings and doubles as numbers: accept both. */
const num = (v: unknown): number | undefined => {
  const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v
  return typeof n === 'number' && Number.isFinite(n) ? n : undefined
}
const str = (v: unknown): string | undefined => (typeof v === 'string' && v ? v : undefined)
const rows = (docs: Docs, name: string): Obj[] =>
  (Array.isArray(docs[name]?.data) ? docs[name]!.data! : []).map(obj).filter((r): r is Obj => !!r)
const pad = (n: number) => String(n).padStart(2, '0')

/** A v4 `Date` (`{ year, month, day }`) as `YYYY-MM-DD`. */
export function civilDay(d: unknown): string | undefined {
  const o = obj(d)
  const y = num(o?.year), m = num(o?.month), day = num(o?.day)
  if (!y || !m || !day || m > 12 || day > 31) return undefined
  return `${y}-${pad(m)}-${pad(day)}`
}

/** `"-14400s"` -> -14400. */
const seconds = (v: unknown) => num(typeof v === 'string' ? v.replace(/s$/, '') : undefined)

/**
 * The local day of an instant, from the offset Google recorded with it. Pure
 * arithmetic on the device's own offset, so this browser's zone never moves a
 * record (the Apple trap in `lib/ingest`).
 */
function localDay(instant: unknown, offset: unknown): string | undefined {
  const ms = Date.parse(str(instant) ?? '')
  const off = seconds(offset)
  if (Number.isNaN(ms) || off === undefined) return undefined
  return new Date(ms + off * 1000).toISOString().slice(0, 10)
}

/** The day an interval ends on (sleep) or starts on (exercise, roll-ups), civil field first. */
const intervalDay = (iv: Obj | undefined, edge: 'Start' | 'End') =>
  civilDay(obj(iv?.[`civil${edge}Time`])?.date) ?? localDay(iv?.[`${edge.toLowerCase()}Time`], iv?.[`${edge.toLowerCase()}UtcOffset`])

const sampleDay = (st: Obj | undefined) => civilDay(obj(st?.civilTime)?.date) ?? localDay(st?.physicalTime, st?.utcOffset)

export function googleHealthToRecords(payload: unknown): ParseResult {
  const docs = (obj(payload) ?? {}) as Docs
  const dropped = new Map<string, number>()
  const drop = (reason: string, n = 1) => { if (n > 0) dropped.set(reason, (dropped.get(reason) ?? 0) + n) }
  const metrics = new Map<string, MetricRecord>()
  const metricOn = (day: string) => {
    let m = metrics.get(day)
    if (!m) { m = { kind: 'metric', date: day }; metrics.set(day, m) }
    return m
  }

  // Sleep: one main sleep per wake day. A night split in two keeps the longer
  // one; adding them would invent a night nobody had.
  const longest = new Map<string, number>()
  for (const p of rows(docs, 'sleep')) {
    const s = obj(p.sleep)
    const meta = obj(s?.metadata)
    if (meta?.nap === true) { drop('naps (one sleep per day)'); continue }
    const day = intervalDay(obj(s?.interval), 'End')
    const mins = num(obj(s?.summary)?.minutesAsleep)
    if (!day || mins === undefined) { drop('sleep without a day or minutes asleep'); continue }
    const prev = longest.get(day)
    if (prev !== undefined) drop('a second main sleep on the same day (the longer one kept)')
    if (prev === undefined || mins > prev) longest.set(day, mins)
  }
  for (const [day, mins] of longest) metricOn(day).sleep = Math.round(mins / 6) / 10

  for (const p of rows(docs, 'daily-resting-heart-rate')) {
    const r = obj(p.dailyRestingHeartRate)
    const day = civilDay(r?.date)
    const bpm = num(r?.beatsPerMinute)
    if (!day || bpm === undefined) { drop('resting heart rate without a day'); continue }
    metricOn(day).restingHR = Math.round(bpm)
  }

  // Daily roll-ups: the window is one civil day, so its start IS the day.
  for (const p of rows(docs, 'steps')) {
    const day = civilDay(obj(p.civilStartTime)?.date)
    const n = num(obj(p.steps)?.countSum)
    if (!day || n === undefined) { drop('step totals without a day'); continue }
    metricOn(day).steps = Math.round(n)
  }
  for (const p of rows(docs, 'active-energy-burned')) {
    const day = civilDay(obj(p.civilStartTime)?.date)
    // shortcut: `kcalSum` follows the documented `{field}_{aggregation}` rule (`steps.countSum`) but was not seen in a sample; if activeKcal never fills, read a real reply.
    const kcal = num(obj(p.activeEnergyBurned)?.kcalSum)
    if (!day || kcal === undefined) { drop('active energy without a day'); continue }
    metricOn(day).activeKcal = Math.round(kcal)
  }

  // Body: the latest reading of each field on each day wins (v4 lists newest
  // first, but the time decides, not the order).
  const body = new Map<string, BodyRecord>()
  const seenAt = new Map<string, number>()
  const bodyOn = (st: Obj | undefined, field: 'weightKg' | 'bodyFat', value: number, what: string) => {
    const day = sampleDay(st)
    if (!day) { drop(`${what} without a day`); return }
    const at = Date.parse(str(st?.physicalTime) ?? '') || 0
    if ((seenAt.get(`${day}:${field}`) ?? -1) > at) return
    seenAt.set(`${day}:${field}`, at)
    const r = body.get(day) ?? { kind: 'body', date: day }
    r[field] = value
    body.set(day, r)
  }
  for (const p of rows(docs, 'weight')) {
    const w = obj(p.weight)
    const g = num(w?.weightGrams)
    if (g === undefined || g <= 0) { drop('weight without a value'); continue }
    bodyOn(obj(w?.sampleTime), 'weightKg', Math.round(g / 10) / 100, 'weight')
  }
  for (const p of rows(docs, 'body-fat')) {
    const f = obj(p.bodyFat)
    const pct = num(f?.percentage)
    if (pct === undefined) { drop('body fat without a value'); continue }
    bodyOn(obj(f?.sampleTime), 'bodyFat', pct, 'body fat')
  }

  drop('menstrual data (never read: cycle data stays on this device)', rows(docs, 'menstrual-period').length)

  const workouts: WorkoutRecord[] = []
  for (const p of rows(docs, 'exercise')) {
    const e = obj(p.exercise)
    const type = str(e?.exerciseType)
    const activity = type ? GOOGLE_ACTIVITY[type] : undefined
    if (!activity) { drop(`workouts of an unmapped kind (${type ?? 'none'})`); continue }
    const iv = obj(e?.interval)
    const day = intervalDay(iv, 'Start')
    const id = str(p.name)?.split('/').pop()
    const start = Date.parse(str(iv?.startTime) ?? '')
    const end = Date.parse(str(iv?.endTime) ?? '')
    const active = seconds(e?.activeDuration)
    const secs = active ?? (end - start) / 1000
    if (!day || !id || !(secs > 0)) { drop('workouts without an id, a day or a time'); continue }
    const sum = obj(e?.metricsSummary)
    const mm = num(sum?.distanceMillimeters)
    const kcal = num(sum?.caloriesKcal)
    workouts.push({
      kind: 'workout',
      date: day,
      // No `at`, as for Oura: validate checks it against THIS browser's day.
      key: id,
      activity,
      durationMin: Math.max(1, Math.round(secs / 60)),
      distanceKm: mm !== undefined && mm > 0 ? Math.round(mm / 1000) / 1000 : undefined,
      calories: kcal !== undefined ? Math.round(kcal) : undefined,
    })
  }

  const byDay = <T extends { date: string }>(xs: T[]) => xs.sort((a, b) => a.date.localeCompare(b.date))
  return {
    records: [...byDay([...metrics.values()]), ...byDay([...body.values()]), ...workouts],
    dropped: [...dropped].map(([reason, count]) => ({ reason, count })),
  }
}
