// Minimal .ics (iCalendar) parser + exporter — round-trips VEVENT summary +
// start date. Handles line folding and both DATE and DATE-TIME DTSTART forms.
import type { JournalData } from './types'
import { fullLabelOf } from '../domain/activities'
import { stampDays } from './habitLink'

export interface IcsEvent {
  date: string // ISO day
  summary: string
}

function unfold(raw: string): string[] {
  // RFC 5545: lines continued with a leading space/tab.
  return raw.replace(/\r\n/g, '\n').replace(/\n[ \t]/g, '').split('\n')
}

/** "20260610" or "20260610T130000Z" → "2026-06-10". */
function parseDt(value: string): string | null {
  const m = value.match(/(\d{4})(\d{2})(\d{2})/)
  return m ? `${m[1]}-${m[2]}-${m[3]}` : null
}

export function parseICS(text: string): IcsEvent[] {
  const lines = unfold(text)
  const events: IcsEvent[] = []
  let cur: Partial<IcsEvent> | null = null

  for (const line of lines) {
    if (line.startsWith('BEGIN:VEVENT')) cur = {}
    else if (line.startsWith('END:VEVENT')) {
      if (cur?.date && cur.summary) events.push({ date: cur.date, summary: cur.summary })
      cur = null
    } else if (cur) {
      if (line.startsWith('DTSTART')) {
        const val = line.slice(line.indexOf(':') + 1).trim()
        const d = parseDt(val)
        if (d) cur.date = d
      } else if (line.startsWith('SUMMARY')) {
        cur.summary = line
          .slice(line.indexOf(':') + 1)
          .trim()
          .replace(/\\,/g, ',')
          .replace(/\\;/g, ';')
          .replace(/\\n/gi, ' ')
      }
    }
  }
  return events
}

// ── Export ────────────────────────────────────────────────────────────────────

/** Escape a value for an iCalendar text field (RFC 5545 §3.3.11). */
function escText(v: string): string {
  return v.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
}

/** "2026-06-10" → "20260610" (all-day DATE value). Non-ISO input is dropped. */
function toIcsDate(iso: string): string | null {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/)
  return m ? `${m[1]}${m[2]}${m[3]}` : null
}

/**
 * Fold one content line at 75 octets (RFC 5545 §3.1): a continuation starts
 * with CRLF and one space. Counts UTF-8 bytes and never splits a code point.
 */
export function foldLine(line: string): string {
  const enc = new TextEncoder()
  const out: string[] = []
  let cur = ''
  let bytes = 0
  for (const ch of line) {
    const n = enc.encode(ch).length
    // The first line holds 75 octets; a continuation's leading space is one of its 75.
    if (bytes + n > (out.length === 0 ? 75 : 74)) {
      out.push(cur)
      cur = ''
      bytes = 0
    }
    cur += ch
    bytes += n
  }
  out.push(cur)
  return out.join('\r\n ')
}

/** Wrap a built list of VEVENT bodies in a VCALENDAR envelope. Every line is
 *  folded and ends with CRLF, the last one too (RFC 5545 §3.1). */
function calendar(events: string[]): string {
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//bujo//journal//EN',
    'CALSCALE:GREGORIAN',
    ...events,
    'END:VCALENDAR',
  ].join('\r\n').split('\r\n').map(foldLine).join('\r\n') + '\r\n'
}

/** "2026-12-23T08:05:09.123Z" → "20261223T080509Z" (UTC DATE-TIME, for DTSTAMP). */
function utcStamp(d: Date): string {
  return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
}

// `now` is the DTSTAMP (RFC 5545 §3.6.1 needs one per VEVENT). Callers pass it
// so the builders stay pure; the call site supplies `new Date()`.
function vevent(uid: string, date: string, summary: string, now: Date): string | null {
  const d = toIcsDate(date)
  if (!d) return null
  return [
    'BEGIN:VEVENT',
    `UID:${escText(uid)}`,
    `DTSTAMP:${utcStamp(now)}`,
    `DTSTART;VALUE=DATE:${d}`,
    `SUMMARY:${escText(summary)}`,
    'END:VEVENT',
  ].join('\r\n')
}

/** ISO "2026-06-10" + "HH:MM" → "20260610T090000" (local floating DATE-TIME). */
function toIcsDateTime(iso: string, time: string): string | null {
  const d = toIcsDate(iso)
  const m = /^(\d{2}):(\d{2})$/.exec(time)
  if (!d || !m) return null
  return `${d}T${m[1]}${m[2]}00`
}

/** RFC 5545 weekday tokens, indexed 0=Sun … 6=Sat. */
const ICS_DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'] as const

/**
 * Habit reminders as recurring all-day-of timed VEVENTs (BUJO-397): one event per
 * active (non-archived) habit, repeating daily — or weekly on its `activeDays` —
 * at the journal's `reminderTime` (default "09:00"), starting from each habit's
 * `startedOn`. Importable into Google/Apple Calendar so reminders fire on your
 * own calendar. Pure; returns a full VCALENDAR.
 */
export function habitRemindersToICS(data: JournalData, now: Date): string {
  const time = data.settings.reminderTime || '09:00'
  const events: string[] = []
  for (const h of data.habits) {
    if (h.archived) continue
    const dt = toIcsDateTime(h.startedOn, time)
    if (!dt) continue
    const days = h.activeDays && h.activeDays.length > 0 && h.activeDays.length < 7
    const rrule = h.everyDays && h.everyDays > 1
      ? `RRULE:FREQ=DAILY;INTERVAL=${h.everyDays}`
      : days
      ? `RRULE:FREQ=WEEKLY;BYDAY=${[...h.activeDays!].sort((a, b) => a - b).map((d) => ICS_DAYS[d]).filter(Boolean).join(',')}`
      : 'RRULE:FREQ=DAILY'
    const summary = `${h.emoji ? `${h.emoji} ` : ''}${h.name}${h.target ? ` (${h.target}${h.unit ? ` ${h.unit}` : ''})` : ''}`
    events.push(
      [
        'BEGIN:VEVENT',
        `UID:${escText(`bujo-habit-${h.id}`)}`,
        `DTSTAMP:${utcStamp(now)}`,
        `DTSTART:${dt}`,
        'DURATION:PT15M',
        rrule,
        `SUMMARY:${escText(summary)}`,
        'END:VEVENT',
      ].join('\r\n'),
    )
  }
  return calendar(events)
}

/**
 * Export open, dated tasks as all-day iCalendar (.ics) events (BUJO-117) so your
 * to-dos / deadlines land on the calendar alongside events. Skips done/dropped
 * tasks and undated ones; prefixes each summary with "☐ " so tasks read distinctly
 * from plain events. Pure; returns a full VCALENDAR (header-only when nothing is
 * due).
 */
export function tasksToICS(data: JournalData, now: Date): string {
  const events: string[] = []
  for (const e of data.entries) {
    if (e.type !== 'task' || !e.date) continue
    if (e.status === 'done' || e.status === 'dropped') continue
    const v = vevent(`bujo-task-${e.id}`, e.date, `☐ ${e.text}${e.status === 'started' ? ' (started)' : ''}`, now)
    if (v) events.push(v)
  }
  return calendar(events)
}

/**
 * Calendar feed of completions (BUJO-513): one all-day VEVENT per completed habit
 * and per logged workout, so an external calendar shows a "done" record on each
 * day you showed up. Check habits use the habitLog; count habits also count when a
 * day's logged value met the target. Each summary is prefixed "✓ ". Pure; returns
 * a full VCALENDAR (header-only when nothing has been completed).
 */
export function completionsToICS(data: JournalData, now: Date): string {
  const events: string[] = []
  const byId = new Map(data.habits.map((h) => [h.id, h]))
  // Check-habit completions from the habitLog.
  for (const [date, ids] of Object.entries(data.habitLog)) {
    for (const id of ids) {
      const h = byId.get(id)
      const name = h ? `${h.emoji ? `${h.emoji} ` : ''}${h.name}` : id
      const v = vevent(`bujo-done-${id}-${date}`, date, `✓ ${name}`, now)
      if (v) events.push(v)
    }
  }
  // Days a linked entry filled.
  for (const h of data.habits) {
    for (const date of stampDays(data, h)) {
      if ((data.habitLog[date] ?? []).includes(h.id)) continue
      const v = vevent(`bujo-done-${h.id}-${date}`, date, `✓ ${h.emoji ? `${h.emoji} ` : ''}${h.name}`, now)
      if (v) events.push(v)
    }
  }
  // Count-habit completions: a day whose value met the habit's target.
  for (const [date, vals] of Object.entries(data.habitValues ?? {})) {
    for (const [id, value] of Object.entries(vals)) {
      const h = byId.get(id)
      if (!h || h.type !== 'count') continue
      // Skip if the check-log already recorded this day (avoid a duplicate event).
      if ((data.habitLog[date] ?? []).includes(id)) continue
      const met = h.target == null ? value > 0 : value >= h.target
      if (!met) continue
      const name = `${h.emoji ? `${h.emoji} ` : ''}${h.name}`
      const v = vevent(`bujo-done-${id}-${date}`, date, `✓ ${name}`, now)
      if (v) events.push(v)
    }
  }
  // Logged workouts.
  for (const w of data.workouts) {
    if (!w.date) continue
    const v = vevent(`bujo-workout-${w.id}`, w.date, `✓ ${fullLabelOf(w.activity, w.subActivity)}${w.durationMin ? ` (${w.durationMin}m)` : ''}`, now)
    if (v) events.push(v)
  }
  return calendar(events)
}

/**
 * Export dated journal items as an all-day iCalendar (.ics) feed importable into
 * Google/Apple Calendar: `event`-type entries, plus this year's birthdays.
 * Pure; `now` is the DTSTAMP, and `year` (default: the year of `now`) dates the
 * birthdays.
 */
export function journalToICS(data: JournalData, now: Date, year = now.getFullYear()): string {
  const events: string[] = []
  for (const e of data.entries) {
    if (e.type !== 'event' || !e.date) continue
    const v = vevent(`bujo-entry-${e.id}`, e.date, e.text, now)
    if (v) events.push(v)
  }
  for (const b of data.birthdays) {
    const iso = `${year}-${String(b.month).padStart(2, '0')}-${String(b.day).padStart(2, '0')}`
    const v = vevent(`bujo-bday-${b.id}-${year}`, iso, `🎂 ${b.name}`, now)
    if (v) events.push(v)
  }
  return calendar(events)
}

/**
 * The daily "Finish the day" reminder as one recurring VEVENT with an alarm
 * (Task 8). The in-app `ReminderBanner` runs only while Cadence is open; a
 * calendar app fires this alarm with Cadence closed.
 *
 * Times are FLOATING local time (no TZID, no Z): "21:00" means 21:00 wherever
 * the person is. A TZID needs a matching VTIMEZONE block, and a daily nudge
 * should follow a traveller rather than stay on a home zone.
 * The UID is fixed, so importing the file again updates the one event in most
 * calendar apps instead of adding a second.
 *
 * `start` is the first day ("YYYY-MM-DD"), `url` the link the event opens.
 */
export function dailyReminderToICS(time: string, start: string, url: string, now = new Date()): string {
  const dt = toIcsDateTime(start, /^\d{2}:\d{2}$/.test(time) ? time : '21:00')
  if (!dt) throw new Error(`dailyReminderToICS: bad start day "${start}"`)
  const title = 'Finish the day in Cadence'
  return calendar([
    [
      'BEGIN:VEVENT',
      'UID:cadence-finish-the-day@cadence.app',
      `DTSTAMP:${utcStamp(now)}`,
      `DTSTART:${dt}`,
      'DURATION:PT10M',
      'RRULE:FREQ=DAILY',
      `SUMMARY:${escText(title)}`,
      `DESCRIPTION:${escText(`Open Cadence and finish the day: ${url}`)}`,
      `URL:${url}`,
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'TRIGGER;RELATED=START:PT0M',
      `DESCRIPTION:${escText(title)}`,
      'END:VALARM',
      'END:VEVENT',
    ].join('\r\n'),
  ])
}
