/**
 * OURA -> IMPORT RECORDS. A pure function from Oura API v2 collection
 * documents to `ImportRecord[]`.
 *
 * OWNS: field mapping, unit conversion, the day each value belongs to, and the
 * count of everything it did not import.
 * DOES NOT OWN: fetching (`connect.ts`), validation and merge (`lib/ingest`).
 * Source: https://cloud.ouraring.com/v2/docs and
 * https://cloud.ouraring.com/docs/authentication (read 2026-12-23).
 *
 * Input is keyed by endpoint name, each value the `{ data: [...] }` document
 * that endpoint returns: `{ sleep: {data}, daily_activity: {data}, ... }`.
 *
 * Mapping (and only this; `docs/health-integrations/architecture.md` §6):
 *
 * | Oura | Journal | Note |
 * |---|---|---|
 * | `sleep[type=long_sleep].total_sleep_duration` (s) | `sleep` (h, 1 dp) | `day` is Oura's own local wake day |
 * | `sleep[type=long_sleep].average_heart_rate` | `restingHR` | the overnight AVERAGE, never `lowest_heart_rate` |
 * | `daily_activity.steps` | `steps` | machine-only, updates silently |
 * | `daily_activity.active_calories` | `activeKcal` | never `calories`, which is food |
 * | `workout` | `workouts[]` | explicit activity map; `src` is `ou:<oura id>` |
 *
 * No home, counted and dropped: HRV (`average_hrv`), sleep score
 * (`daily_sleep`), heart-rate samples (`heartrate`), naps.
 */
import type { ActivityKey } from '../../domain/activities'
import type { ImportRecord, MetricRecord, WorkoutRecord } from '../ingest/envelope'

/** Oura `workout.activity` -> journal activity. Anything not here is rejected, never `other`. */
export const OURA_ACTIVITY: Record<string, ActivityKey> = {
  walking: 'walk',
  running: 'run',
  cycling: 'cycle',
  swimming: 'swim',
  hiking: 'hike',
  rowing: 'row',
  yoga: 'yoga',
  hiit: 'hiit',
  strength_training: 'strength',
  pickleball: 'pickleball',
}

export interface ParseResult {
  records: ImportRecord[]
  /** Counted, so the row can say what was not imported and why. */
  dropped: { reason: string; count: number }[]
}

type Docs = Record<string, { data?: unknown[] } | undefined>
type Obj = Record<string, unknown>

const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined)
const str = (v: unknown): string | undefined => (typeof v === 'string' && v ? v : undefined)
const rows = (docs: Docs, name: string): Obj[] =>
  (Array.isArray(docs[name]?.data) ? docs[name]!.data! : []).filter((r): r is Obj => !!r && typeof r === 'object')

export function ouraToRecords(payload: unknown): ParseResult {
  const docs = (payload && typeof payload === 'object' ? payload : {}) as Docs
  const dropped = new Map<string, number>()
  const drop = (reason: string, n = 1) => { if (n > 0) dropped.set(reason, (dropped.get(reason) ?? 0) + n) }
  const metrics = new Map<string, MetricRecord>()
  const metricOn = (day: string) => {
    let m = metrics.get(day)
    if (!m) { m = { kind: 'metric', date: day }; metrics.set(day, m) }
    return m
  }

  // Sleep: one main sleep per day. If Oura splits a night into two long
  // sleeps, the longer one wins; adding them would invent a night nobody had.
  const longest = new Map<string, Obj>()
  for (const s of rows(docs, 'sleep')) {
    const day = str(s.day)
    const secs = num(s.total_sleep_duration)
    if (s.type !== 'long_sleep') { drop('naps and rest periods (one sleep per day)'); continue }
    if (!day || secs === undefined) { drop('sleep without a day or a duration'); continue }
    if (num(s.average_hrv) !== undefined) drop('HRV (no journal field)')
    const prev = longest.get(day)
    if (prev) drop('a second main sleep on the same day (the longer one kept)')
    if (!prev || secs > (num(prev.total_sleep_duration) ?? 0)) longest.set(day, s)
  }
  for (const [day, s] of longest) {
    const m = metricOn(day)
    m.sleep = Math.round(num(s.total_sleep_duration)! / 360) / 10
    const hr = num(s.average_heart_rate)
    if (hr !== undefined) m.restingHR = Math.round(hr)
  }

  for (const a of rows(docs, 'daily_activity')) {
    const day = str(a.day)
    if (!day) { drop('activity without a day'); continue }
    const steps = num(a.steps)
    const kcal = num(a.active_calories)
    if (steps === undefined && kcal === undefined) continue
    const m = metricOn(day)
    if (steps !== undefined) m.steps = Math.round(steps)
    if (kcal !== undefined) m.activeKcal = Math.round(kcal)
  }

  drop('sleep score (no journal field)', rows(docs, 'daily_sleep').length)
  drop('heart-rate samples (never stored)', rows(docs, 'heartrate').length)

  const workouts: WorkoutRecord[] = []
  for (const w of rows(docs, 'workout')) {
    const name = str(w.activity)
    const activity = name ? OURA_ACTIVITY[name] : undefined
    if (!activity) { drop(`workouts of an unmapped kind (${name ?? 'none'})`); continue }
    const day = str(w.day)
    const id = str(w.id)
    const start = Date.parse(str(w.start_datetime) ?? '')
    const end = Date.parse(str(w.end_datetime) ?? '')
    if (!day || !id || Number.isNaN(start) || Number.isNaN(end) || end <= start) { drop('workouts without an id, a day or a time'); continue }
    const metres = num(w.distance)
    const kcal = num(w.calories)
    workouts.push({
      kind: 'workout',
      date: day,
      // No `at`: validate checks it against THIS browser's local day, and the
      // ring's zone may differ. The Oura id is the provenance key instead.
      key: id,
      activity,
      durationMin: Math.max(1, Math.round((end - start) / 60_000)),
      distanceKm: metres !== undefined && metres > 0 ? Math.round(metres) / 1000 : undefined,
      calories: kcal !== undefined ? Math.round(kcal) : undefined,
    })
  }

  return {
    records: [...[...metrics.values()].sort((a, b) => a.date.localeCompare(b.date)), ...workouts],
    dropped: [...dropped].map(([reason, count]) => ({ reason, count })),
  }
}
