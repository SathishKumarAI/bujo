# Parser template

A starting shape for `src/lib/import/<provider>.ts`. Kept as Markdown, not a
`.ts` file, because `eslint .` lints `.claude/skills/` and a template with
placeholder imports would fail it.

Replace `Oura` with the provider. The field names below are Oura API v2's
`daily_sleep` / `sleep` documents as an example; check the provider's current
docs and cite the URL in the header.

```ts
/**
 * OURA -> IMPORT RECORDS. A pure function from an Oura API v2 payload to
 * `ImportRecord[]`.
 *
 * OWNS: field mapping, unit conversion, the day each value belongs to.
 * DOES NOT OWN: fetching (the caller), validation and merge (`lib/ingest`).
 * Source: https://cloud.ouraring.com/v2/docs (read YYYY-MM-DD).
 */
import type { ImportRecord, MetricRecord, WorkoutRecord } from '../ingest/envelope'
import type { ActivityKey } from '../../domain/activities'

/** Provider activity name -> journal activity. Anything not here is rejected, never `other`. */
const ACTIVITY: Record<string, ActivityKey> = {
  running: 'run',
  walking: 'walk',
  cycling: 'cycle',
  // add rows only with a test case
}

export interface ParseResult {
  records: ImportRecord[]
  /** Counted, so the preview can say what was not imported and why. */
  dropped: { reason: string; count: number }[]
}

export function ouraToRecords(payload: { sleep?: unknown[]; workouts?: unknown[] }): ParseResult {
  const records: ImportRecord[] = []
  const dropped = new Map<string, number>()
  const drop = (reason: string) => dropped.set(reason, (dropped.get(reason) ?? 0) + 1)

  for (const raw of payload.sleep ?? []) {
    const s = raw as { day?: string; type?: string; total_sleep_duration?: number; average_heart_rate?: number }
    // Only the main sleep; naps would add a second sleep to the same day.
    if (s.type !== 'long_sleep') { drop('nap or rest period'); continue }
    // `day` is the provider's own local day, already the wake day. Never derive it from a UTC instant.
    if (!s.day || typeof s.total_sleep_duration !== 'number') { drop('sleep without a day or duration'); continue }
    const r: MetricRecord = { kind: 'metric', date: s.day, sleep: Math.round(s.total_sleep_duration / 360) / 10 }
    records.push(r)
  }

  for (const raw of payload.workouts ?? []) {
    const w = raw as { id?: string; day?: string; activity?: string; start_datetime?: string; end_datetime?: string; distance?: number; calories?: number }
    const activity = w.activity ? ACTIVITY[w.activity] : undefined
    if (!activity) { drop(`unmapped activity ${w.activity ?? '(none)'}`); continue }
    if (!w.day || !w.start_datetime || !w.end_datetime) { drop('workout without a time'); continue }
    const minutes = Math.round((Date.parse(w.end_datetime) - Date.parse(w.start_datetime)) / 60_000)
    const r: WorkoutRecord = {
      kind: 'workout',
      date: w.day,
      at: w.start_datetime,
      key: w.id, // stable API id; srcKey decides whether to use it
      activity,
      durationMin: minutes,
      distanceKm: typeof w.distance === 'number' ? Math.round(w.distance) / 1000 : undefined, // metres -> km, 3 dp
      calories: typeof w.calories === 'number' ? Math.round(w.calories) : undefined,
    }
    records.push(r)
  }

  return { records, dropped: [...dropped].map(([reason, count]) => ({ reason, count })) }
}
```

Test shape, `src/lib/import/oura.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import fixture from './fixtures/oura-week.json'
import { ouraToRecords } from './oura'
// import validate and plan from '../ingest/...' as ingest.test.ts does

describe('oura import', () => {
  it('a nap does not add a second sleep to the day', () => { /* ... */ })
  it('importing the same payload twice plans zero changes', () => { /* plan(records, plan(records, j).next) counts all no-op */ })
  it('a typed sleep value is a conflict, not an overwrite', () => { /* ... */ })
  it('an unknown activity is rejected and counted', () => { /* ... */ })
})
```
