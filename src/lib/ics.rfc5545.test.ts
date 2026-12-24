import { describe, expect, it } from 'vitest'
import { completionsToICS, dailyReminderToICS, foldLine, habitRemindersToICS, journalToICS, tasksToICS } from './ics'
import { emptyJournal } from './storage'

/**
 * A small strict RFC 5545 checker for the files Cadence writes. It returns a
 * list of problems; an empty list is a pass. Each rule is armed on a bad
 * sample below, so a rule that stops matching fails as itself.
 */
function validate(ics: string): string[] {
  const errs: string[] = []
  if (!ics.endsWith('\r\n')) errs.push('last line does not end with CRLF')
  if (/\r(?!\n)|(?<!\r)\n/.test(ics)) errs.push('bare CR or LF')
  const enc = new TextEncoder()
  const physical = ics.split('\r\n').slice(0, -1)
  physical.forEach((l, i) => {
    if (enc.encode(l).length > 75) errs.push(`line ${i + 1} is over 75 octets`)
  })
  // Unfold (§3.1), then read each content line as NAME[;PARAM]:VALUE.
  const lines = ics.replace(/\r\n[ \t]/g, '').split('\r\n').slice(0, -1)
  const stack: { name: string; props: Map<string, string[]> }[] = []
  const parents: Record<string, string | null> = { VCALENDAR: null, VEVENT: 'VCALENDAR', VALARM: 'VEVENT' }
  const required: Record<string, string[]> = {
    VCALENDAR: ['VERSION', 'PRODID'],
    VEVENT: ['UID', 'DTSTAMP', 'DTSTART'],
    VALARM: ['ACTION', 'TRIGGER'],
  }
  let calendars = 0
  for (const line of lines) {
    const m = /^([A-Z][A-Z0-9-]*)((?:;[^:]*)?):(.*)$/.exec(line)
    if (!m) { errs.push(`not a content line: ${line}`); continue }
    const [, name, , value] = m
    const top = stack[stack.length - 1]
    if (name === 'BEGIN') {
      if (!(value in parents)) { errs.push(`unknown component ${value}`); continue }
      if ((top?.name ?? null) !== parents[value]) errs.push(`${value} inside ${top?.name ?? 'nothing'}`)
      if (value === 'VCALENDAR') calendars++
      stack.push({ name: value, props: new Map() })
    } else if (name === 'END') {
      if (!top || top.name !== value) { errs.push(`END:${value} does not close ${top?.name ?? 'anything'}`); continue }
      stack.pop()
      for (const p of required[value] ?? []) {
        const n = top.props.get(p)?.length ?? 0
        if (n !== 1) errs.push(`${value} has ${n} ${p}, needs exactly 1`)
      }
      if (value === 'VCALENDAR' && top.props.get('VERSION')?.[0] !== '2.0') errs.push('VERSION is not 2.0')
      if (value === 'VEVENT' && top.props.has('DTEND') && top.props.has('DURATION')) errs.push('VEVENT has DTEND and DURATION')
      if (value === 'VALARM' && top.props.get('ACTION')?.[0] === 'DISPLAY' && !top.props.has('DESCRIPTION')) errs.push('DISPLAY VALARM has no DESCRIPTION')
    } else {
      if (!top) { errs.push(`${name} outside any component`); continue }
      top.props.set(name, [...(top.props.get(name) ?? []), value])
      // TEXT values (§3.3.11): a comma or semicolon must be escaped.
      if (['SUMMARY', 'DESCRIPTION'].includes(name) && /(?<!\\)[,;]/.test(value.replace(/\\\\/g, ''))) {
        errs.push(`${name} has an unescaped comma or semicolon`)
      }
    }
  }
  if (stack.length) errs.push(`unclosed ${stack.map((s) => s.name).join(', ')}`)
  if (calendars !== 1) errs.push(`${calendars} VCALENDAR blocks, needs 1`)
  return errs
}

const NOW = new Date('2026-12-23T08:05:09.123Z')
const URL_ = 'https://cadence.example/?view=today&finish=1' // the link the Settings row passes (#688)
const good = () => dailyReminderToICS('21:30', '2026-12-23', URL_, NOW)

describe('dailyReminderToICS', () => {
  it('passes the strict RFC 5545 check', () => {
    expect(validate(good())).toEqual([])
  })

  it('repeats daily at the set local time, with an alarm at the start', () => {
    const ics = good().replace(/\r\n /g, '')
    expect(ics).toContain('DTSTART:20261223T213000\r\n') // floating: no Z, no TZID
    expect(ics).not.toContain('TZID')
    expect(ics).toContain('RRULE:FREQ=DAILY\r\n')
    expect(ics).toContain('TRIGGER;RELATED=START:PT0M\r\n')
    expect(ics).toContain('SUMMARY:Finish the day in Cadence\r\n')
    expect(ics).toContain(`URL:${URL_}\r\n`)
    expect(ics).toContain('DTSTAMP:20261223T080509Z\r\n')
  })

  it('keeps the same UID every time, so a second import updates the event', () => {
    const uid = (s: string) => /UID:(.*)\r\n/.exec(s)?.[1]
    expect(uid(good())).toBe(uid(dailyReminderToICS('07:00', '2027-01-05', URL_)))
  })

  it('falls back to 21:00 for a time that is not HH:MM, and throws on a bad day', () => {
    expect(dailyReminderToICS('', '2026-12-23', URL_, NOW)).toContain('DTSTART:20261223T210000')
    expect(() => dailyReminderToICS('21:00', 'soon', URL_, NOW)).toThrow()
  })

  it('escapes commas, semicolons and backslashes in the description and folds the long line', () => {
    const ics = dailyReminderToICS('21:00', '2026-12-23', 'https://x.example/a,b;c\\d?view=today&finish=1&pad=' + 'p'.repeat(60), NOW)
    expect(validate(ics)).toEqual([])
    const unfolded = ics.replace(/\r\n /g, '')
    expect(unfolded).toContain('DESCRIPTION:Open Cadence and finish the day: https://x.example/a\\,b\\;c\\\\d')
    expect(ics.split('\r\n').some((l) => l.startsWith(' '))).toBe(true)
  })
})

describe('foldLine', () => {
  it('cuts at 75 octets and never inside a multi-byte character', () => {
    const line = 'SUMMARY:' + '🎂'.repeat(40) // 8 + 160 octets
    const parts = foldLine(line).split('\r\n')
    const enc = new TextEncoder()
    for (const p of parts) expect(enc.encode(p).length).toBeLessThanOrEqual(75)
    expect(parts.map((p, i) => (i ? p.slice(1) : p)).join('')).toBe(line)
    expect(parts.join('')).not.toContain('�')
  })

  it('leaves a short line alone', () => {
    expect(foldLine('VERSION:2.0')).toBe('VERSION:2.0')
  })
})

/** One of each thing the exports write, with a comma and a long name to escape and fold. */
function fullJournal() {
  const d = emptyJournal()
  const entry = { status: 'open' as const, important: false, memory: false, tags: [] as string[], createdAt: '2026-06-10' }
  d.entries = [
    { ...entry, id: 'e1', date: '2026-06-10', type: 'event' as const, text: 'Lunch, with Sam' },
    { ...entry, id: 't1', date: '2026-06-11', type: 'task' as const, text: 'Pay rent; ' + 'x'.repeat(90) },
  ]
  d.birthdays = [{ id: 'b1', name: 'Amy; Lee', month: 3, day: 5 }]
  d.habits.push({ id: 'h1', name: 'Read, 20 pages', emoji: '📚', startedOn: '2026-06-01' } as never)
  // Linked to exercise (#677): the workout below stamps it, through `stampDays`.
  d.habits.push({ id: 'h2', name: 'Move, any way', emoji: '', startedOn: '2026-06-01', link: 'exercise' } as never)
  d.habitLog = { '2026-06-10': ['h1'] }
  d.workouts.push({ id: 'w1', date: '2026-06-10', activity: 'run', durationMin: 30 } as never)
  return d
}

describe('every export passes the strict RFC 5545 check (COD-713)', () => {
  const d = fullJournal()
  const exports: [string, string][] = [
    ['journalToICS', journalToICS(d, NOW, 2026)],
    ['tasksToICS', tasksToICS(d, NOW)],
    ['completionsToICS', completionsToICS(d, NOW)],
    ['habitRemindersToICS', habitRemindersToICS(d, NOW)],
    ['dailyReminderToICS', good()],
  ]
  it.each(exports)('%s', (_name, ics) => {
    // A file with no VEVENT would pass trivially, so count them first.
    expect(ics.match(/BEGIN:VEVENT/g)?.length ?? 0).toBeGreaterThan(0)
    expect(validate(ics)).toEqual([])
    expect(ics.replace(/\r\n /g, '')).toContain('DTSTAMP:20261223T080509Z\r\n')
  })
})

describe('the other exports now fold and end in CRLF too', () => {
  it('a habit with a long name stays under 75 octets per line', () => {
    const d = emptyJournal()
    d.habits.push({ id: 'h', name: 'x'.repeat(120), emoji: '', startedOn: '2026-06-01' } as never)
    const ics = habitRemindersToICS(d, NOW)
    expect(ics.endsWith('\r\n')).toBe(true)
    expect(ics.split('\r\n').every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true)
  })
})

describe('the validator rejects what it should (canaries)', () => {
  const g = good()
  const cases: [string, string, RegExp][] = [
    ['LF line ends', g.replace(/\r\n/g, '\n'), /bare CR or LF/],
    ['no final CRLF', g.slice(0, -2), /does not end with CRLF/],
    ['an unfolded long line', g.replace(/\r\n /g, ''), /over 75 octets/],
    ['VALARM outside VEVENT', g.replace(/BEGIN:VALARM[\s\S]*END:VALARM\r\n/, '').replace('END:VEVENT\r\n', 'END:VEVENT\r\nBEGIN:VALARM\r\nACTION:DISPLAY\r\nTRIGGER:PT0M\r\nDESCRIPTION:x\r\nEND:VALARM\r\n'), /VALARM inside VCALENDAR/],
    ['a missing UID', g.replace(/UID:.*\r\n/, ''), /VEVENT has 0 UID/],
    ['a missing DTSTAMP', g.replace(/DTSTAMP:.*\r\n/, ''), /VEVENT has 0 DTSTAMP/],
    ['a missing TRIGGER', g.replace(/TRIGGER.*\r\n/, ''), /VALARM has 0 TRIGGER/],
    ['DISPLAY with no DESCRIPTION', g.replace('DESCRIPTION:Finish the day in Cadence\r\n', ''), /DISPLAY VALARM has no DESCRIPTION/],
    ['an unescaped comma', g.replace('SUMMARY:Finish the day in Cadence', 'SUMMARY:Finish, the day'), /unescaped comma/],
    ['an unclosed VEVENT', g.replace('END:VEVENT\r\n', ''), /END:VCALENDAR does not close VEVENT/],
    ['a wrong VERSION', g.replace('VERSION:2.0', 'VERSION:1.0'), /VERSION is not 2.0/],
  ]
  it.each(cases)('flags %s', (_name, bad, rule) => {
    expect(validate(bad).join('\n')).toMatch(rule)
  })
})

describe('the linked-habit path is in the checked file (COD-713)', () => {
  it('completionsToICS writes the day a workout stamped a linked habit', () => {
    // Without this, the strict check above could pass with the #677 path never taken.
    expect(completionsToICS(fullJournal(), NOW)).toContain('UID:bujo-done-h2-2026-06-10\r\n')
  })
})
