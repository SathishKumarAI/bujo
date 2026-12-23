/**
 * HEALTH AUTO EXPORT (iPhone app) -> IMPORT RECORDS. A pure function from the
 * app's JSON export to `ImportRecord[]`, plus the file reader that guards it.
 *
 * OWNS: field mapping, unit conversion (through `lib/health/hk.ts convert`, the
 * same table Apple Health uses), which source wins a day, the day each value
 * belongs to, and the count of everything not imported.
 * DOES NOT OWN: validation and merge (`lib/ingest`), the Settings row
 * (`components/settings/HealthAutoExportCard.tsx`), or any network. There is no
 * push mode: see `docs/health-integrations/providers.md`.
 * Source: https://help.healthyapps.dev/en/health-auto-export/export-format,
 * `/export-format/health-metrics`, `/export-format/workouts` (read 2026-12-23).
 *
 * Shape: `{ data: { metrics: [{ name, units, data: [{ qty, date, source }] }],
 * workouts: [...], symptoms, cycleTracking, ... } }`. Dates are
 * `yyyy-MM-dd HH:mm:ss Z`; the DAY is the first ten characters, offset ignored
 * (the same rule as `lib/health/aggregate.ts`: a UTC or browser-zone day moves
 * records).
 *
 * | Health Auto Export | Journal | Note |
 * |---|---|---|
 * | `step_count` | `steps` | one source per day, never summed across sources |
 * | `active_energy` | `activeKcal` | never `calories`, which is food |
 * | `resting_heart_rate` | `restingHR` | `heart_rate` Min/Avg/Max is NOT resting, so it is counted and dropped |
 * | `dietary_energy`, `protein`, `carbohydrates`, `total_fat` | `calories`, `protein`, `carbs`, `fat` | |
 * | `sleep_analysis` (Summarize Data on) | `sleep` | `totalSleep` hours, wake day |
 * | `weight_body_mass`, `body_fat_percentage` | body `weightKg`, `bodyFat` | later reading of the day |
 * | `basal_body_temperature` | cycle `tempC` | EARLIEST reading of the day |
 * | `workouts[]` v2 and v1 | `workouts[]` | key is the workout `id`, else the start string |
 *
 * Everything else is counted in `dropped`, never silently lost.
 */
import type { BodyRecord, CycleRecord, ImportRecord, MetricRecord, WorkoutRecord } from '../ingest/envelope'
import type { ActivityKey } from '../../domain/activities'
import { RULES, convert, toKm, type HKRule } from '../health/hk'
import type { ParseResult } from './oura'

/** A JSON export for months is a few MB; this is far above any real file and well below what a phone can hold in a string. */
export const HAE_MAX_BYTES = 64 * 1_048_576

/** `metrics[].name` -> the `lib/health/hk.ts` rule (and so its field, reduction and unit table). */
const METRICS: Readonly<Record<string, string>> = {
  step_count: 'StepCount',
  active_energy: 'ActiveEnergyBurned',
  resting_heart_rate: 'RestingHeartRate',
  dietary_energy: 'DietaryEnergyConsumed',
  protein: 'DietaryProtein',
  carbohydrates: 'DietaryCarbohydrates',
  total_fat: 'DietaryFatTotal',
  weight_body_mass: 'BodyMass',
  body_fat_percentage: 'BodyFatPercentage',
  basal_body_temperature: 'BasalBodyTemperature',
}

/** Workout `name`, lower case. Anything not here is rejected, never `other`. */
export const HAE_ACTIVITY: Readonly<Record<string, ActivityKey>> = {
  running: 'run', 'outdoor run': 'run', 'indoor run': 'run',
  walking: 'walk', 'outdoor walk': 'walk', 'indoor walk': 'walk',
  cycling: 'cycle', 'outdoor cycling': 'cycle', 'indoor cycling': 'cycle',
  swimming: 'swim', 'pool swim': 'swim', 'open water swim': 'swim',
  hiking: 'hike', rowing: 'row', yoga: 'yoga', pickleball: 'pickleball',
  'high intensity interval training': 'hiit', hiit: 'hiit',
  'traditional strength training': 'strength', 'functional strength training': 'strength', 'strength training': 'strength',
}

/** Arrays with no journal field. Counted by entry, so the summary says what was left out. */
const UNMAPPED_ARRAYS: Readonly<Record<string, string>> = {
  symptoms: 'symptoms',
  cycleTracking: 'cycle tracking entries',
  stateOfMind: 'state of mind entries',
  medications: 'medication doses',
  ecg: 'ECG recordings',
  heartRateNotifications: 'heart rate notifications',
}

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v)
const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined)
const str = (v: unknown): string | undefined => (typeof v === 'string' && v ? v : undefined)
const list = (v: unknown): Obj[] => (Array.isArray(v) ? v.filter(isObj) : [])
/** `2026-12-19 06:55:00 -0800` -> `2026-12-19`. Offset ignored on purpose. */
const dayOf = (v: unknown): string | undefined => /^(\d{4}-\d{2}-\d{2})[ T]/.exec(str(v) ?? '')?.[1]
/** A quantity object `{ qty, units }` through a converter, or undefined. */
const qtyOf = (v: unknown): { qty: number; units: string } | undefined =>
  isObj(v) && num(v.qty) !== undefined ? { qty: num(v.qty)!, units: str(v.units) ?? '' } : undefined
const kcalOf = (v: unknown): number | undefined => {
  const q = qtyOf(v)
  if (!q) return undefined
  const kcal = q.units === 'kcal' || q.units === 'Cal' ? q.qty : q.units === 'kJ' ? q.qty / 4.184 : undefined
  return kcal === undefined ? undefined : Math.round(kcal)
}

type Sample = { at: string; qty: number }

/** A watch beats a phone; failing that, the source with the most samples. Never both. */
function pickSource(bySource: Map<string, Sample[]>): Sample[] {
  const names = [...bySource.keys()].sort((a, b) =>
    Number(/watch/i.test(b)) - Number(/watch/i.test(a)) || bySource.get(b)!.length - bySource.get(a)!.length || a.localeCompare(b))
  return bySource.get(names[0])!
}

function reduce(rule: HKRule, samples: Sample[]): number {
  const sorted = [...samples].sort((a, b) => a.at.localeCompare(b.at))
  switch (rule.reduce) {
    case 'sum': return sorted.reduce((t, s) => t + s.qty, 0)
    case 'mean': return sorted.reduce((t, s) => t + s.qty, 0) / sorted.length
    case 'first': return sorted[0].qty
    case 'last': return sorted[sorted.length - 1].qty
  }
}

export function haeToRecords(payload: unknown): ParseResult {
  const data = isObj(payload) && isObj(payload.data) ? payload.data : {}
  const dropped = new Map<string, number>()
  const drop = (reason: string, n = 1) => { if (n > 0) dropped.set(reason, (dropped.get(reason) ?? 0) + n) }
  // Maps, never object lookups: a metric named `__proto__` or `constructor` is a name, not a key.
  const metrics = new Map<string, MetricRecord>()
  const bodies = new Map<string, BodyRecord>()
  const cycles = new Map<string, CycleRecord>()
  const into = <T extends { date: string }>(m: Map<string, T>, day: string, make: () => T): T => {
    let r = m.get(day)
    if (!r) { r = make(); m.set(day, r) }
    return r
  }

  for (const m of list(data.metrics)) {
    const name = str(m.name) ?? ''
    const rows = list(m.data)
    const ruleId = Object.prototype.hasOwnProperty.call(METRICS, name) ? METRICS[name] : undefined
    if (name === 'sleep_analysis') {
      // One main sleep per day: the longest summarized row wins, never a sum.
      const longest = new Map<string, number>()
      for (const row of rows) {
        const total = num(row.totalSleep) ?? (['asleep', 'core', 'deep', 'rem'].some((k) => num(row[k]) !== undefined)
          ? ['asleep', 'core', 'deep', 'rem'].reduce((t, k) => t + (num(row[k]) ?? 0), 0) : undefined)
        const day = dayOf(row.sleepEnd) ?? dayOf(row.date)
        if (total === undefined || !day) { drop('sleep rows that are not daily totals (turn Summarize Data on)'); continue }
        longest.set(day, Math.max(longest.get(day) ?? 0, total))
      }
      for (const [day, h] of longest) into<MetricRecord>(metrics, day, () => ({ kind: 'metric', date: day })).sleep = Math.round(h * 10) / 10
      continue
    }
    const rule = ruleId ? RULES.get(ruleId) : undefined
    if (!rule) { drop(`${name || 'unnamed'} (no journal field)`, rows.length || 1); continue }

    const perDay = new Map<string, Map<string, Sample[]>>()
    for (const row of rows) {
      const day = dayOf(row.date)
      const qty = num(row.qty)
      if (!day || qty === undefined) { drop(`${name} readings without a day or a number`); continue }
      const v = convert(rule, qty, str(m.units) ?? '')
      if (v === null) { drop(`${name} readings in a unit we do not recognise (${str(m.units) ?? 'none'})`); continue }
      let bySource = perDay.get(day)
      if (!bySource) { bySource = new Map(); perDay.set(day, bySource) }
      const src = str(row.source) ?? ''
      bySource.set(src, [...(bySource.get(src) ?? []), { at: str(row.date)!, qty: v }])
    }
    for (const [day, bySource] of perDay) {
      const v = reduce(rule, pickSource(bySource))
      if (rule.target === 'metric') {
        const r = into<MetricRecord>(metrics, day, () => ({ kind: 'metric', date: day })) as unknown as Record<string, number>
        r[rule.field] = rule.field === 'protein' || rule.field === 'carbs' || rule.field === 'fat' ? Math.round(v * 10) / 10 : Math.round(v)
      } else if (rule.target === 'body') {
        into<BodyRecord>(bodies, day, () => ({ kind: 'body', date: day }))[rule.field as 'weightKg' | 'bodyFat'] = Math.round(v * 100) / 100
      } else if (rule.target === 'cycle') {
        into<CycleRecord>(cycles, day, () => ({ kind: 'cycle', date: day })).tempC = Math.round(v * 100) / 100
      }
    }
  }

  for (const [key, label] of Object.entries(UNMAPPED_ARRAYS)) drop(`${label} (no journal field)`, list(data[key]).length)

  const workouts: WorkoutRecord[] = []
  for (const w of list(data.workouts)) {
    const name = (str(w.name) ?? '').toLowerCase()
    const activity = Object.prototype.hasOwnProperty.call(HAE_ACTIVITY, name) ? HAE_ACTIVITY[name] : undefined
    if (!activity) { drop(`workouts of an unmapped kind (${name || 'none'})`); continue }
    const start = str(w.start)
    const day = dayOf(start)
    // v2 has `duration` in seconds; v1 may not, so subtract the two clock strings.
    const secs = num(w.duration)
    const mins = secs !== undefined ? Math.max(1, Math.round(secs / 60)) : minutesBetween(start, str(w.end))
    if (!start || !day || mins === undefined) { drop('workouts without a start or a duration'); continue }
    const dist = qtyOf(w.distance)
    const km = dist ? toKm(dist.qty, dist.units) : null
    const kcal = kcalOf(w.activeEnergyBurned) ?? kcalOf(w.activeEnergy) ?? kcalOf(w.totalEnergy)
    workouts.push({
      kind: 'workout',
      date: day,
      // No `at`: validate checks it against THIS browser's day. v2 `id` is the key; v1 has none, so the start string is.
      key: str(w.id) ?? start,
      activity,
      durationMin: mins,
      distanceKm: km !== null && km > 0 ? Math.round(km * 1000) / 1000 : undefined,
      calories: kcal,
    })
  }

  const by = (a: { date: string }, b: { date: string }) => a.date.localeCompare(b.date)
  return {
    records: [
      ...([...metrics.values()].sort(by) as ImportRecord[]),
      ...([...bodies.values()].sort(by) as ImportRecord[]),
      ...([...cycles.values()].sort(by) as ImportRecord[]),
      ...workouts,
    ],
    dropped: [...dropped].map(([reason, count]) => ({ reason, count })),
  }
}

/** v1 workouts may have no `duration`: read both clock times as wall clock and subtract. */
function minutesBetween(start: string | undefined, end: string | undefined): number | undefined {
  const parse = (s?: string) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})\s*([+-]\d{4})?/.exec(s ?? '')
    if (!m) return undefined
    const off = m[7] ? (m[7][0] === '-' ? -1 : 1) * (Number(m[7].slice(1, 3)) * 60 + Number(m[7].slice(3, 5))) : 0
    return Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]) / 60_000 - off
  }
  const a = parse(start)
  const b = parse(end)
  return a === undefined || b === undefined || b <= a ? undefined : Math.max(1, Math.round(b - a))
}

export interface HaeReadResult { records: ImportRecord[]; dropped: { reason: string; count: number }[]; lines: string[] }

/**
 * A picked file -> records. Throws a sentence fit to show. The size check runs
 * BEFORE the file is read into a string.
 */
export async function readHaeFile(file: File): Promise<HaeReadResult> {
  if (file.size > HAE_MAX_BYTES) {
    throw new Error(`That file is ${Math.round(file.size / 1_048_576)} MB, which is too large (the limit is ${HAE_MAX_BYTES / 1_048_576} MB). In Health Auto Export, export fewer days or fewer metrics.`)
  }
  let json: unknown
  try { json = JSON.parse(await file.text()) } catch { throw new Error('That file is not JSON. In Health Auto Export, choose the JSON format.') }
  if (!isObj(json) || !isObj(json.data) || !(Array.isArray(json.data.metrics) || Array.isArray(json.data.workouts))) {
    throw new Error('That file is not a Health Auto Export file. It needs a "data" object with "metrics" or "workouts".')
  }
  const { records, dropped } = haeToRecords(json)
  const n = (k: string, one: string) => { const c = records.filter((r) => r.kind === k).length; return c ? `${c.toLocaleString()} ${one}${c === 1 ? '' : 's'}` : '' }
  return {
    records, dropped,
    lines: [
      [n('metric', 'day of metrics'), n('workout', 'workout'), n('body', 'body reading'), n('cycle', 'temperature reading')].filter(Boolean).join(' · ') || 'Nothing this app tracks',
      ...dropped.map((d) => `Left out: ${d.reason} · ${d.count.toLocaleString()}`),
    ],
  }
}
