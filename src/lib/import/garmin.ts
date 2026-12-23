/**
 * GARMIN -> IMPORT RECORDS. A pure function from Garmin summary documents to
 * `ImportRecord[]`.
 *
 * OWNS: field mapping, unit conversion, the day each value belongs to, and the
 * count of everything it did not import.
 * DOES NOT OWN: fetching (`connect.ts`), the key and the token
 * (`api/health-token.ts`), validation and merge (`lib/ingest`).
 *
 * shortcut: the Personal API publishes only its token call
 * (https://developer.garmin.com/gc-developer-program/personal/personal-api/,
 * read 2026-12-23); its data paths and reply fields sit in a Swagger page that
 * did not render for us. These field names are the Garmin Health API summary
 * shapes (dailies, sleeps, activities), which the Personal API is reported to
 * share. Check them against one real reply when the owner has a key, and fix
 * this file and its fixture together.
 *
 * Input is keyed by endpoint name, each value `{ data: [...] }`:
 * `{ dailies: {data}, sleeps: {data}, activities: {data} }`.
 *
 * Mapping (and only this; `docs/health-integrations/architecture.md` §6):
 *
 * | Garmin | Journal | Note |
 * |---|---|---|
 * | `sleeps.deep + light + rem` (s) | `sleep` (h, 1 dp) | `calendarDate` is Garmin's wake day; awake time is not sleep |
 * | `dailies.restingHeartRateInBeatsPerMinute` | `restingHR` | the resting field, never `min` or `average` |
 * | `dailies.steps` | `steps` | machine-only, updates silently |
 * | `dailies.activeKilocalories` | `activeKcal` | never `calories`, which is food; BMR is dropped |
 * | `activities` | `workouts[]` | explicit activity map; `src` is `gm:<summaryId>` |
 *
 * No home, counted and dropped: stress (Garmin's 0 to 100 is not the journal's
 * scale), body battery, sleep score, SpO2 and respiration, heart-rate samples.
 */
import type { ActivityKey } from '../../domain/activities'
import type { ImportRecord, MetricRecord, WorkoutRecord } from '../ingest/envelope'
import type { ParseResult } from './oura'

/** Garmin `activityType` -> journal activity. Anything not here is rejected, never `other`. */
export const GARMIN_ACTIVITY: Record<string, ActivityKey> = {
  WALKING: 'walk',
  RUNNING: 'run',
  TREADMILL_RUNNING: 'run',
  TRAIL_RUNNING: 'run',
  CYCLING: 'cycle',
  INDOOR_CYCLING: 'cycle',
  LAP_SWIMMING: 'swim',
  OPEN_WATER_SWIMMING: 'swim',
  HIKING: 'hike',
  ROWING: 'row',
  INDOOR_ROWING: 'row',
  YOGA: 'yoga',
  HIIT: 'hiit',
  STRENGTH_TRAINING: 'strength',
  PICKLEBALL: 'pickleball',
}

type Docs = Record<string, { data?: unknown[] } | undefined>
type Obj = Record<string, unknown>

const DAY = /^\d{4}-\d{2}-\d{2}$/
const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined)
const str = (v: unknown): string | undefined => (typeof v === 'string' && v ? v : undefined)
const day = (v: unknown): string | undefined => { const s = str(v); return s && DAY.test(s) ? s : undefined }
const rows = (docs: Docs, name: string): Obj[] =>
  (Array.isArray(docs[name]?.data) ? docs[name]!.data! : []).filter((r): r is Obj => !!r && typeof r === 'object')

/** Seconds asleep: the stages when Garmin sent them, else the duration less time awake. */
function asleep(s: Obj): number | undefined {
  const stages = [s.deepSleepDurationInSeconds, s.lightSleepDurationInSeconds, s.remSleepInSeconds].map(num)
  if (stages.some((x) => x !== undefined)) return stages.reduce<number>((a, x) => a + (x ?? 0), 0)
  const total = num(s.durationInSeconds)
  return total === undefined ? undefined : total - (num(s.awakeDurationInSeconds) ?? 0)
}

export function garminToRecords(payload: unknown): ParseResult {
  const docs = (payload && typeof payload === 'object' ? payload : {}) as Docs
  const dropped = new Map<string, number>()
  const drop = (reason: string, n = 1) => { if (n > 0) dropped.set(reason, (dropped.get(reason) ?? 0) + n) }
  const metrics = new Map<string, MetricRecord>()
  const metricOn = (d: string) => {
    let m = metrics.get(d)
    if (!m) { m = { kind: 'metric', date: d }; metrics.set(d, m) }
    return m
  }

  // Garmin re-sends a summary as the day fills in (tentative, then final).
  // Per day, the longest one wins; adding them would count the night twice.
  const pickLongest = (name: string, what: string, len: (r: Obj) => number | undefined) => {
    const best = new Map<string, { r: Obj; len: number }>()
    for (const r of rows(docs, name)) {
      const d = day(r.calendarDate)
      const n = len(r)
      if (!d || n === undefined) { drop(`${what} without a day or a duration`); continue }
      const prev = best.get(d)
      if (prev) drop(`an earlier ${what} for the same day (the longest kept)`)
      if (!prev || n > prev.len) best.set(d, { r, len: n })
    }
    return best
  }

  for (const [d, { r: s, len }] of pickLongest('sleeps', 'sleep', asleep)) {
    if (len <= 0) continue
    metricOn(d).sleep = Math.round(len / 360) / 10
    if (s.overallSleepScore !== undefined || s.sleepScores !== undefined) drop('sleep score (no journal field)')
    if (s.timeOffsetSleepSpo2 !== undefined || s.timeOffsetSleepRespiration !== undefined) drop('SpO2 and respiration (no journal field)')
  }

  for (const [d, { r: a }] of pickLongest('dailies', 'daily summary', (r) => num(r.durationInSeconds) ?? 0)) {
    const steps = num(a.steps)
    const kcal = num(a.activeKilocalories)
    const rhr = num(a.restingHeartRateInBeatsPerMinute)
    if (steps !== undefined || kcal !== undefined || rhr !== undefined) {
      const m = metricOn(d)
      if (steps !== undefined) m.steps = Math.round(steps)
      if (kcal !== undefined) m.activeKcal = Math.round(kcal)
      if (rhr !== undefined && rhr > 0) m.restingHR = Math.round(rhr)
    }
    if (num(a.averageStressLevel) !== undefined) drop('stress level (Garmin 0 to 100, not the journal scale)')
    if (num(a.bodyBatteryChargedValue) !== undefined || num(a.bodyBatteryDrainedValue) !== undefined) drop('body battery (no journal field)')
    if (a.timeOffsetHeartRateSamples !== undefined) drop('heart-rate samples (never stored)')
  }

  const workouts: WorkoutRecord[] = []
  for (const w of rows(docs, 'activities')) {
    const type = str(w.activityType)
    const activity = type ? GARMIN_ACTIVITY[type] : undefined
    if (!activity) { drop(`workouts of an unmapped kind (${type ?? 'none'})`); continue }
    const id = str(w.summaryId)
    const start = num(w.startTimeInSeconds)
    const offset = num(w.startTimeOffsetInSeconds)
    const secs = num(w.durationInSeconds)
    if (!id || start === undefined || offset === undefined || secs === undefined || secs <= 0) { drop('workouts without an id, a start or a duration'); continue }
    // The watch's own local day: the instant shifted by the watch's offset,
    // read as UTC. This browser's zone never enters it.
    const date = new Date((start + offset) * 1000).toISOString().slice(0, 10)
    const metres = num(w.distanceInMeters)
    const kcal = num(w.activeKilocalories)
    workouts.push({
      kind: 'workout',
      date,
      // No `at`: validate checks it against THIS browser's local day. The
      // summary id is the provenance key instead.
      key: id,
      activity,
      durationMin: Math.max(1, Math.round(secs / 60)),
      distanceKm: metres !== undefined && metres > 0 ? Math.round(metres) / 1000 : undefined,
      calories: kcal !== undefined ? Math.round(kcal) : undefined,
    })
  }

  const records: ImportRecord[] = [...[...metrics.values()].sort((a, b) => a.date.localeCompare(b.date)), ...workouts]
  return { records, dropped: [...dropped].map(([reason, count]) => ({ reason, count })) }
}
