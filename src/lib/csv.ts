// Plain-CSV exporters for spreadsheet/analysis use. Each returns a CSV string;
// the caller downloads it. Kept dependency-free and defensive about commas/quotes.
import type { JournalData } from './types'
import { labelOf } from '../domain/activities'
import { habitCheckDays, habitDoneOn } from './stats'
import { stampDays } from './habitLink'
import { personalRecords, cardioPBs, epley1RM } from './fitness'

function esc(v: unknown): string {
  const s = v == null ? '' : String(v)
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

function toCsv(headers: string[], rows: (string | number | undefined)[][]): string {
  return [headers.join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n')
}

export function entriesCsv(data: JournalData): string {
  return toCsv(
    ['date', 'type', 'status', 'important', 'text', 'tags'],
    data.entries.map((e) => [e.date, e.type, e.status, e.important ? 'yes' : '', e.text, e.tags.join(' ')]),
  )
}

export function habitsCsv(data: JournalData): string {
  // Long format: one row per habit per day it was completed.
  const rows: (string | number)[][] = []
  for (const [date, ids] of Object.entries(data.habitLog)) {
    for (const id of ids) {
      const h = data.habits.find((x) => x.id === id)
      rows.push([date, h?.name ?? id, h?.category ?? ''])
    }
  }
  // Days a linked entry filled (a workout fills Exercise) are done days too.
  for (const h of data.habits) {
    for (const date of stampDays(data, h)) {
      if (!(data.habitLog[date] ?? []).includes(h.id)) rows.push([date, h.name, h.category])
    }
  }
  rows.sort((a, b) => (a[0] < b[0] ? -1 : 1))
  return toCsv(['date', 'habit', 'category'], rows)
}

/**
 * Every number a `DailyMetric` carries, as columns. **The export and the parser
 * below share this list**, so a field that can be written can always be got
 * back out again.
 *
 * `energy`, `steps`, `restingHR` and `activeKcal` were missing from both. That
 * is worse than a gap in a report: `steps`, `restingHR` and `activeKcal` have
 * **no reader anywhere in the app**, so with no column here they were data you
 * could put in and never get out — readable only by the code that wrote them.
 * A field with no reader and no export is a hostage. Appended rather than
 * inserted, so an older exported CSV still parses (the reader indexes by header
 * name) and a spreadsheet keyed on column order does not shift.
 */
const METRIC_COLS = ['mood', 'stress', 'sleep', 'energy', 'calories', 'protein', 'carbs', 'fat', 'steps', 'restingHR', 'activeKcal'] as const

export function metricsCsv(data: JournalData): string {
  return toCsv(
    ['date', ...METRIC_COLS],
    [...data.metrics].sort((a, b) => (a.date < b.date ? -1 : 1))
      .map((m) => [m.date, ...METRIC_COLS.map((c) => m[c])]),
  )
}

/** Parse a metrics CSV (the format `metricsCsv` exports) into partial day rows. */
export function parseMetricsCsv(text: string): { date: string; patch: Record<string, number> }[] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim())
  if (lines.length < 2) return []
  const header = lines[0].split(',').map((h) => h.trim())
  const di = header.indexOf('date')
  if (di < 0) return []
  const numCols = METRIC_COLS
  const out: { date: string; patch: Record<string, number> }[] = []
  for (const line of lines.slice(1)) {
    const cells = line.split(',')
    const date = (cells[di] ?? '').trim()
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue
    const patch: Record<string, number> = {}
    for (const key of numCols) {
      const ci = header.indexOf(key)
      if (ci < 0) continue
      const v = Number((cells[ci] ?? '').trim())
      if (Number.isFinite(v) && (cells[ci] ?? '').trim() !== '') patch[key] = v
    }
    if (Object.keys(patch).length) out.push({ date, patch })
  }
  return out
}

/**
 * `kind` is APPENDED, not inserted beside `activity` where it reads better.
 *
 * This is an export someone's spreadsheet already has a column order for.
 * Putting the sub-activity where it belongs semantically — third, next to
 * `split` — shifts five columns right, and every formula pointing at them
 * silently moves with it. A new last column is the one change a consumer can
 * ignore. Readability of the CSV loses to not breaking a file that has already
 * left the building.
 */
export function workoutsCsv(data: JournalData): string {
  return toCsv(
    ['date', 'activity', 'split', 'durationMin', 'distanceKm', 'calories', 'rpe', 'sets', 'subActivity'],
    [...data.workouts].sort((a, b) => (a.date < b.date ? -1 : 1)).map((w) => [w.date, labelOf(w.activity), w.split ?? '', w.durationMin, w.distanceKm, w.calories, w.rpe, w.sets.join(' | '), w.subActivity ?? '']),
  )
}

/**
 * Per-habit daily-log CSV (BUJO-281): one row per habit per tracked day, with the
 * count value (count habits), the daily target, and whether it counted as "done".
 * `done` = the day appears in habitLog (check) or value met target (count). Lets a
 * user analyse a single habit's adherence in a spreadsheet. Pure.
 */
export function habitLogCsv(data: JournalData): string {
  const values = data.habitValues ?? {}
  const rows: (string | number)[][] = []
  for (const h of data.habits) {
    // Union of every day this habit has either a check or a numeric value.
    const days = new Set<string>()
    for (const date of habitCheckDays(data, h)) days.add(date)
    for (const [date, byId] of Object.entries(values)) if (h.id in byId) days.add(date)
    for (const date of [...days].sort()) {
      const checked = (h.type ?? 'check') === 'check' && habitDoneOn(data, h, date)
      const value = values[date]?.[h.id]
      const target = h.target ?? ''
      // `habitDoneOn` rather than a second opinion: it is what the app itself
      // means by done, per type, and this branch had already drifted — every
      // type but `count` fell through to habitLog membership, which is always
      // false for a numeric habit, so timer, rating and limit days all exported
      // as not-done however good they were.
      const done = habitDoneOn(data, h, date)
      rows.push([date, h.name, h.category, value ?? (checked ? 1 : ''), target, done ? 'yes' : ''])
    }
  }
  rows.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] < b[1] ? -1 : 1))
  return toCsv(['date', 'habit', 'category', 'value', 'target', 'done'], rows)
}

/**
 * Pickleball CSV export (BUJO-304): emits play sessions and league/tournament
 * events. `kind` distinguishes the two so both fit one sheet. Pure; safe on a
 * journal with no pickleball data (headers-only).
 */
export function pickleballCsv(data: JournalData): string {
  const rows: (string | number | undefined)[][] = []
  for (const s of [...(data.pickleball ?? [])].sort((a, b) => (a.date < b.date ? -1 : 1))) {
    /* `opponent2` gets its OWN column rather than being folded into
       `opponent`. An export mirrors what is stored; joining the two names at
       export time is a one-way transform that makes them unrecoverable as
       separate fields the moment they leave the app. */
    rows.push(['session', s.date, s.format, s.gamesWon, s.gamesLost, s.partner ?? '', s.opponent ?? '', s.opponent2 ?? '', s.location ?? '', s.durationMin ?? '', s.rpe ?? '', s.pointsFor ?? '', s.pointsAgainst ?? '', s.notes ?? ''])
  }
  for (const e of [...(data.pickleballEvents ?? [])].sort((a, b) => (a.date < b.date ? -1 : 1))) {
    rows.push([e.kind, e.date, e.format, e.wins ?? '', e.losses ?? '', e.partner ?? '', '', '', '', '', '', '', '', `${e.name}${e.placement ? ` · ${e.placement}` : ''}`])
  }
  return toCsv(
    ['kind', 'date', 'format', 'won', 'lost', 'partner', 'opponent', 'opponent2', 'location', 'durationMin', 'rpe', 'pointsFor', 'pointsAgainst', 'notes'],
    rows,
  )
}

/**
 * Recovery / abstinence data CSV export (BUJO-319): combines the urge-resisted log,
 * reset (relapse) reasons, and per-addiction streak history into one sheet so the
 * user can back up or analyse their recovery data. `kind` tags each row's source.
 * Pure; headers-only on a fresh journal.
 */
export function recoveryCsv(data: JournalData): string {
  const n = data.nofap
  const rows: (string | number)[][] = []
  // Resisted-urge wins.
  for (const u of [...(n.urgeLog ?? [])].sort((a, b) => (a.date < b.date ? -1 : 1))) {
    rows.push(['urge', 'primary', u.date, u.trigger ?? '', u.technique ?? '', u.intensity ?? '', u.note ?? ''])
  }
  // Primary-streak relapses (resets) with their reasons.
  for (const r of [...n.relapses].sort((a, b) => (a.date < b.date ? -1 : 1))) {
    rows.push(['reset', 'primary', r.date, r.trigger ?? '', '', '', r.note ?? ''])
  }
  // Per-addiction streak history (current start, best, and each reset).
  for (const a of n.addictions ?? []) {
    rows.push(['streak', a.name, a.startedOn, `best ${a.best}d`, '', '', `${a.relapses.length} reset${a.relapses.length === 1 ? '' : 's'}`])
    for (const r of [...a.relapses].sort((x, y) => (x.date < y.date ? -1 : 1))) {
      rows.push(['reset', a.name, r.date, r.trigger ?? '', '', '', r.note ?? ''])
    }
  }
  return toCsv(['kind', 'addiction', 'date', 'trigger', 'technique', 'intensity', 'note'], rows)
}

/**
 * Personal-record leaderboard CSV (BUJO-536): the best working set per exercise
 * (weight × reps) plus its Epley estimated 1RM, followed by the three cardio PBs
 * (longest distance, most calories, most minutes). One sheet so a lifter can share
 * or track records in a spreadsheet. `kind` tags strength vs cardio rows. Pure;
 * header-only on a journal with no workouts.
 */
export function personalRecordsCsv(data: JournalData): string {
  const rows: (string | number)[][] = []
  const prs = [...personalRecords(data)].sort((a, b) =>
    a.exercise < b.exercise ? -1 : a.exercise > b.exercise ? 1 : 0,
  )
  for (const pr of prs) {
    rows.push(['strength', pr.exercise, pr.weight, pr.reps, epley1RM(pr.weight, pr.reps)])
  }
  const c = cardioPBs(data)
  if (c.longestKm > 0) rows.push(['cardio', 'Longest distance (km)', c.longestKm, '', ''])
  if (c.mostCalories > 0) rows.push(['cardio', 'Most calories', c.mostCalories, '', ''])
  if (c.mostMinutes > 0) rows.push(['cardio', 'Most minutes', c.mostMinutes, '', ''])
  return toCsv(['kind', 'metric', 'value', 'reps', 'est1RM'], rows)
}

/**
 * Single-collection entries CSV (BUJO-515): export just the entries filed under
 * one collection page (e.g. a project task list) rather than the whole journal.
 * Pure; header-only when the collection has no entries. Sorted by date then
 * creation order so it reads like the page does.
 */
export function collectionCsv(data: JournalData, collectionId: string): string {
  const rows = data.entries
    .filter((e) => e.collection === collectionId)
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.createdAt < b.createdAt ? -1 : 1))
    .map((e) => [e.date, e.type, e.status, e.important ? 'yes' : '', e.text, e.tags.join(' ')])
  return toCsv(['date', 'type', 'status', 'important', 'text', 'tags'], rows)
}

/**
 * Developer focus / coding-session CSV export (BUJO per-domain export): one row per
 * logged DevSession with its duration, flow/stress scores, interruptions, project
 * and language tags, so a developer can analyse their deep-work time in a
 * spreadsheet. Pure; header-only on a journal with no sessions.
 */
export function devSessionsCsv(data: JournalData): string {
  return toCsv(
    ['date', 'project', 'durationMin', 'focus', 'stress', 'interruptions', 'tags', 'notes'],
    [...(data.devSessions ?? [])]
      .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
      .map((s) => [s.date, s.project ?? '', s.durationMin, s.focus, s.stress, s.interruptions ?? '', (s.tags ?? []).join(' '), s.notes ?? '']),
  )
}

// ── Data summary (BUJO-331 / 325 family) ──────────────────────────────────────

export interface DataSummary {
  /** Earliest ISO day seen across every dated record, or null if empty. */
  firstDay: string | null
  /** Latest ISO day seen across every dated record, or null if empty. */
  lastDay: string | null
  /** Whole days from firstDay to lastDay inclusive (1 if same day, 0 if empty). */
  spanDays: number
  /** Distinct ISO days that have at least one record of any kind. */
  activeDays: number
  /** activeDays / spanDays as a 0–100 percentage (0 when span is 0). */
  coveragePct: number
  /** Per-domain record counts, largest first. */
  counts: { label: string; count: number }[]
  /** Total records summed across all domains. */
  totalRecords: number
  /** Photos, wherever they live: progress shots plus photo-bearing memories. */
  photos: number
  /** Size of the journal JSON, the figure the ~5 MB localStorage budget applies
   *  to. Photos are in IndexedDB and contribute nothing to it. */
  bytes: number
}

/** Collect every ISO "YYYY-MM-DD" day from the journal's dated records. */
function collectDays(data: JournalData): Set<string> {
  const days = new Set<string>()
  const add = (d?: string) => { if (d && /^\d{4}-\d{2}-\d{2}/.test(d)) days.add(d.slice(0, 10)) }
  for (const e of data.entries) add(e.date)
  for (const m of data.metrics) add(m.date)
  for (const w of data.workouts) add(w.date)
  for (const d of Object.keys(data.habitLog)) add(d)
  for (const d of Object.keys(data.habitValues ?? {})) add(d)
  for (const g of data.gratitude) add(g.date)
  for (const s of data.devSessions ?? []) add(s.date)
  for (const p of data.pickleball ?? []) add(p.date)
  for (const c of data.cycle) add(c.date)
  for (const b of data.bodyMetrics) add(b.date)
  return days
}

/**
 * Whole-journal summary stats (read-only, pure): the tracked date range, how many
 * of those days actually have data ("coverage"), and a per-domain record count.
 * Powers the single "Your data" card in Settings. It used to power only the
 * folded half of it while a second card counted four of the same domains by
 * hand, 2,000px higher on the same tab — and one of those four counted habits
 * differently. This is now the only place those numbers are computed.
 */
export function dataSummary(data: JournalData): DataSummary {
  const days = collectDays(data)
  const sorted = [...days].sort()
  const firstDay = sorted[0] ?? null
  const lastDay = sorted[sorted.length - 1] ?? null
  let spanDays = 0
  if (firstDay && lastDay) {
    const a = Date.parse(firstDay + 'T00:00:00')
    const b = Date.parse(lastDay + 'T00:00:00')
    spanDays = Number.isNaN(a) || Number.isNaN(b) ? 0 : Math.round((b - a) / 86_400_000) + 1
  }
  const activeDays = days.size
  const coveragePct = spanDays > 0 ? Math.min(100, Math.round((activeDays / spanDays) * 100)) : 0
  const raw: { label: string; count: number }[] = [
    { label: 'Entries', count: data.entries.length },
    // Active habits, NOT `data.habits.length`. Settings drew both numbers
    // under the word "Habits" on the same tab — a StatTile filtering
    // `!archived` and a count pill that did not — so archiving a habit made
    // the page disagree with itself. One definition, and archived gets its
    // own row below rather than hiding inside another word's total.
    { label: 'Habits', count: data.habits.filter((h) => !h.archived).length },
    { label: 'Archived habits', count: data.habits.filter((h) => h.archived).length },
    { label: 'Metrics', count: data.metrics.length },
    { label: 'Workouts', count: data.workouts.length },
    { label: 'Focus sessions', count: (data.devSessions ?? []).length },
    { label: 'Pickleball', count: (data.pickleball ?? []).length },
    { label: 'Books', count: (data.books ?? []).length },
    { label: 'Gratitude', count: data.gratitude.length },
    { label: 'Memories', count: data.memories.length },
    { label: 'Collections', count: data.collections.length },
  ]
  const counts = raw.filter((r) => r.count > 0).sort((a, b) => b.count - a.count)
  const totalRecords = raw.reduce((s, r) => s + r.count, 0)
  const photos = (data.progressPhotos?.length ?? 0) + data.memories.filter((m) => m.photo).length
  const bytes = JSON.stringify(data).length
  return { firstDay, lastDay, spanDays, activeDays, coveragePct, counts, totalRecords, photos, bytes }
}

// ── Backup integrity checksum (BUJO-246) ──────────────────────────────────────

/**
 * Deterministic 32-bit FNV-1a checksum of a backup string, as 8 lowercase hex
 * chars. Dependency-free (no Web Crypto, so it's sync and testable anywhere).
 * Not cryptographic — its job is to catch truncated/corrupted backup files, not
 * tampering. Same input always yields the same digest.
 */
export function checksum(text: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    // FNV prime 16777619, kept in 32-bit range via Math.imul.
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(16).padStart(8, '0')
}

const CHECKSUM_PREFIX = 'bujo-checksum:'

/**
 * Wrap a backup payload with a leading checksum line so a later import can verify
 * the file wasn't truncated. Round-trips with `verifyChecksum`. Pure.
 */
export function withChecksum(payload: string): string {
  return `${CHECKSUM_PREFIX}${checksum(payload)}\n${payload}`
}

/**
 * Verify (and unwrap) a checksum-stamped backup. Returns the original payload when
 * the stored digest matches, or an `{ ok: false }` result describing the problem.
 * A file with no checksum line is reported as `unstamped` (not an error) so plain
 * backups still load. Pure.
 */
export function verifyChecksum(
  text: string,
): { ok: true; payload: string; stamped: boolean } | { ok: false; reason: 'mismatch' } {
  if (!text.startsWith(CHECKSUM_PREFIX)) return { ok: true, payload: text, stamped: false }
  const nl = text.indexOf('\n')
  if (nl < 0) return { ok: false, reason: 'mismatch' }
  const stored = text.slice(CHECKSUM_PREFIX.length, nl).trim()
  const payload = text.slice(nl + 1)
  return checksum(payload) === stored ? { ok: true, payload, stamped: true } : { ok: false, reason: 'mismatch' }
}

// ── Backup hygiene helpers ────────────────────────────────────────────────────

/** Settings keys that are device-/account-specific secrets. Stripped from a
 *  shared/exported backup by default so a copy you hand off can't leak a sync
 *  token, gist PAT, or OAuth client id. */
export const SYNC_SECRET_KEYS = [
  'selfHostToken',
  'selfHostUrl',
  'githubToken',
  'githubGistId',
  'googleClientId',
  'googleEmail',
  // COD-299. A user-supplied USDA FoodData Central key, and it was the one
  // credential in `settings` this list did not name — so it rode out plaintext
  // to a self-hosted PostgREST row, into a GitHub gist and into Drive, and
  // travelled inside the encrypted blob on the two E2E paths, where "two people
  // share one passphrase" is a documented setup and they therefore shared each
  // other's key.
  //
  // Low blast radius on its own — it is free and rate-limit-only — but this is
  // exactly the defect `forEgress`'s second rule exists to prevent, and the
  // reason it was missed is instructive: the rule was applied to the *sync*
  // credentials someone was thinking about, not to "every secret in settings".
  // Stripping cannot break a round trip: `mergeJournals` spreads
  // `{...loser.settings, ...winner.settings}`, so a key the winner omits keeps
  // the loser's value and this device's own key survives pulling a payload with
  // none. Asserted in `cyclePrivacy.test.ts` rather than reasoned about.
  'usdaKey',
] as const

/**
 * Return a copy of the journal with sync secrets removed from its settings.
 * Pure — does not mutate the input. Use before sharing/exporting a backup so
 * the file is portable and can't expose another device's credentials.
 */
export function stripSyncSecrets<T extends JournalData>(data: T): T {
  const settings = { ...data.settings }
  for (const k of SYNC_SECRET_KEYS) delete (settings as Record<string, unknown>)[k]
  return { ...data, settings }
}

/**
 * Privacy / redaction export filter (BUJO-308): return a copy of the journal with
 * the most sensitive domains stripped so a shared backup omits them. Drops the
 * Recovery (NoFap) data and Cycle data entirely, and blanks the free-text on
 * journal entries (keeping their type/status/date so charts still have shape).
 * Pure — does not mutate the input. Layer over `stripSyncSecrets` for a fully
 * sanitised share copy.
 */
export function redactSensitive<T extends JournalData>(data: T): T {
  return {
    ...data,
    // Reset the abstinence journal to an empty primary streak.
    nofap: { startedOn: data.nofap.startedOn, best: 0, relapses: [] },
    // Drop cycle/fertility points.
    cycle: [],
    // Blank free-text + tags on entries but keep their type/status/date for shape.
    entries: data.entries.map((e) => ({ ...e, text: '', tags: [] })),
  }
}

/** Whole days from an ISO `lastBackup` day to `today` (both "YYYY-MM-DD").
 *  Returns null if `lastBackup` is missing/unparseable. Never negative. */
export function daysSinceBackup(lastBackup: string | undefined, today: string): number | null {
  if (!lastBackup || !/^\d{4}-\d{2}-\d{2}/.test(lastBackup)) return null
  const a = Date.parse(lastBackup.slice(0, 10) + 'T00:00:00')
  const b = Date.parse(today.slice(0, 10) + 'T00:00:00')
  if (Number.isNaN(a) || Number.isNaN(b)) return null
  return Math.max(0, Math.round((b - a) / 86_400_000))
}
