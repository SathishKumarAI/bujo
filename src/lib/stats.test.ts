import { describe, expect, it } from 'vitest'
import { currentStreak, loggedWeek, longestStreak, onThisDay, search, taskCompletion } from './stats'
import { emptyJournal } from './storage'
import type { Entry, JournalData } from './types'

function entry(p: Partial<Entry>): Entry {
  return {
    id: p.id ?? 'e1', date: p.date ?? '2026-06-10', type: p.type ?? 'task',
    text: p.text ?? 'thing', status: p.status ?? 'open', important: false,
    memory: false, tags: [], createdAt: '2026-06-10', ...p,
  }
}

function withEntries(entries: Entry[]): JournalData {
  return { ...emptyJournal(), entries }
}

describe('streaks', () => {
  it('counts consecutive days up to today', () => {
    const d = withEntries([
      entry({ id: 'a', date: '2026-06-10' }),
      entry({ id: 'b', date: '2026-06-09' }),
      entry({ id: 'c', date: '2026-06-08' }),
    ])
    expect(currentStreak(d, '2026-06-10')).toBe(3)
  })
  it('still counts when today is empty but yesterday logged', () => {
    const d = withEntries([entry({ id: 'a', date: '2026-06-09' })])
    expect(currentStreak(d, '2026-06-10')).toBe(1)
  })
  it('breaks on a gap', () => {
    const d = withEntries([
      entry({ id: 'a', date: '2026-06-10' }),
      entry({ id: 'b', date: '2026-06-07' }),
    ])
    expect(currentStreak(d, '2026-06-10')).toBe(1)
  })
  it('finds the longest historical streak', () => {
    const d = withEntries([
      entry({ id: 'a', date: '2026-01-01' }),
      entry({ id: 'b', date: '2026-01-02' }),
      entry({ id: 'c', date: '2026-01-03' }),
      entry({ id: 'd', date: '2026-03-01' }),
    ])
    expect(longestStreak(d)).toBe(3)
  })
})

describe('taskCompletion', () => {
  it('computes done / non-dropped ratio', () => {
    const d = withEntries([
      entry({ id: 'a', status: 'done' }),
      entry({ id: 'b', status: 'open' }),
      entry({ id: 'c', status: 'dropped' }), // excluded
      entry({ id: 'd', type: 'note' }), // excluded
    ])
    const r = taskCompletion(d)
    expect(r).toEqual({ done: 1, total: 2, pct: 50 })
  })
})

describe('onThisDay', () => {
  it('surfaces same month-day from prior years', () => {
    const d = withEntries([
      entry({ id: 'a', date: '2025-06-10', text: 'last year' }),
      entry({ id: 'b', date: '2026-06-10', text: 'today' }),
    ])
    const r = onThisDay(d, '2026-06-10')
    expect(r.entries.map((e) => e.text)).toEqual(['last year'])
  })
})

describe('search', () => {
  it('matches entries case-insensitively', () => {
    const d = withEntries([entry({ id: 'a', text: 'Buy LAMB food' })])
    expect(search(d, 'lamb')).toHaveLength(1)
  })
  it('returns nothing for blank query', () => {
    expect(search(withEntries([entry({})]), '   ')).toEqual([])
  })
})

import { habitStreak, cleanStreak, weeklyHabitCount, habitDayOfWeekBreakdown } from './stats'

describe('habit helpers (v2)', () => {
  function withLog(log: Record<string, string[]>, skips?: Record<string, string[]>): JournalData {
    const d = emptyJournal()
    d.habitLog = log
    if (skips) d.habitSkips = skips
    return d
  }

  it('weeklyHabitCount counts completions in the rolling 7 days', () => {
    const d = withLog({ '2026-06-11': ['h'], '2026-06-09': ['h'], '2026-06-03': ['h'] })
    expect(weeklyHabitCount(d, 'h', '2026-06-11')).toBe(2) // 06-03 is outside 7d window
  })

  it('habitStreak bridges planned skip days', () => {
    // done 11 & 09, 10 is a planned skip → streak counts 11 + 09 = 2, not broken by 10
    const d = withLog({ '2026-06-11': ['h'], '2026-06-09': ['h'] }, { h: ['2026-06-10'] })
    expect(habitStreak(d, 'h', '2026-06-11')).toBe(2)
  })

  it('habitStreak breaks on a real miss', () => {
    const d = withLog({ '2026-06-11': ['h'], '2026-06-09': ['h'] })
    expect(habitStreak(d, 'h', '2026-06-11')).toBe(1) // 10 missed
  })

  // Register an "avoid" habit with a start date so the walk is bounded like prod.
  function withAvoidHabit(log: Record<string, string[]>, startedOn: string): JournalData {
    const d = withLog(log)
    d.habits = [{ id: 'h', name: 'Booze', category: 'stimulant', color: 'red', startedOn, avoid: true }]
    return d
  }

  it('cleanStreak counts consecutive un-slipped days back to startedOn', () => {
    const d = withAvoidHabit({}, '2026-06-08') // clean every day since the 8th
    expect(cleanStreak(d, 'h', '2026-06-11')).toBe(4) // 08,09,10,11
  })

  it('cleanStreak is 0 on a slip today, and counts clean days since the last slip', () => {
    expect(cleanStreak(withAvoidHabit({ '2026-06-11': ['h'] }, '2026-06-01'), 'h', '2026-06-11')).toBe(0) // slipped today
    expect(cleanStreak(withAvoidHabit({ '2026-06-09': ['h'] }, '2026-06-01'), 'h', '2026-06-11')).toBe(2) // clean 10 & 11
  })

  it('habitDayOfWeekBreakdown tallies by weekday', () => {
    const d = withLog({ '2026-06-11': ['h'] }) // 2026-06-11 is a Thursday (idx 4)
    expect(habitDayOfWeekBreakdown(d, 'h')[4]).toBe(1)
  })
})

import { reminderMessage } from './stats'
import type { Habit } from './types'

describe('reminderMessage (R2-8 smarter notifications)', () => {
  const habit = (id: string): Habit => ({
    id, name: id, category: 'wellness', color: 'mauve', startedOn: '2026-01-01',
  })

  it('returns null when nothing is at risk', () => {
    expect(reminderMessage(emptyJournal(), '2026-06-11')).toBeNull()
  })

  it('warns when a ≥3-day habit streak would break today', () => {
    const d = emptyJournal()
    d.habits = [habit('h')]
    // done 08,09,10 → 3-day streak; not done 11 → at risk
    d.habitLog = { '2026-06-08': ['h'], '2026-06-09': ['h'], '2026-06-10': ['h'] }
    const m = reminderMessage(d, '2026-06-11')
    expect(m?.title).toContain('3-day')
  })

  it('never asks you to log an avoid habit — the reported bug, verbatim', () => {
    // Reported from the running app: the banner read
    //   "Log Alcohol today to keep your 3-day streak alive."
    // Three days of logged Alcohol is three days of drinking, and the app was
    // calling it a streak and asking for a fourth. For a quit habit there is
    // no daily action to nudge: the win is doing nothing.
    const d = emptyJournal()
    d.habits = [{ ...habit('alcohol'), name: 'Alcohol', avoid: true }]
    d.habitLog = { '2026-06-08': ['alcohol'], '2026-06-09': ['alcohol'], '2026-06-10': ['alcohol'] }
    expect(reminderMessage(d, '2026-06-11')).toBeNull()
  })

  it('still warns about a build habit standing beside an avoid one', () => {
    // The guard must skip the quit habit, not abandon the loop at it.
    const d = emptyJournal()
    d.habits = [
      { ...habit('alcohol'), name: 'Alcohol', avoid: true },
      { ...habit('read'), name: 'Read' },
    ]
    d.habitLog = {
      '2026-06-08': ['alcohol', 'read'],
      '2026-06-09': ['alcohol', 'read'],
      '2026-06-10': ['alcohol', 'read'],
    }
    const m = reminderMessage(d, '2026-06-11')
    expect(m?.body).toContain('Read')
    expect(m?.body).not.toContain('Alcohol')
  })

  it('does not warn once the habit is logged today', () => {
    const d = emptyJournal()
    d.habits = [habit('h')]
    d.habitLog = { '2026-06-08': ['h'], '2026-06-09': ['h'], '2026-06-10': ['h'], '2026-06-11': ['h'] }
    expect(reminderMessage(d, '2026-06-11')).toBeNull()
  })

  it('nudges an unfinished active challenge day', () => {
    const d = emptyJournal()
    d.challenges = [{ id: 'c', name: '75 Hard', durationDays: 75, startDate: '2026-06-10', rules: ['a', 'b'], strict: true }]
    const m = reminderMessage(d, '2026-06-11')
    expect(m?.title).toContain('Day 2')
    expect(m?.body).toContain('2 of 2')
  })
})

describe('loggedWeek', () => {
  // 2026-08-16 is a Sunday, so with weekStart 0 the week runs Sun 16 → Sat 22.
  const TODAY = '2026-08-16'

  it('marks a day you logged something', () => {
    const week = loggedWeek(withEntries([entry({ date: TODAY })]), TODAY, 0)
    expect(week[0]).toEqual({ date: TODAY, logged: true, future: false })
  })

  it('never marks a future day as logged, however it was dated', () => {
    // A task dated Friday makes Friday an "active day" — scheduling is not
    // logging, and the strip used to claim the day on the strength of it.
    const week = loggedWeek(withEntries([entry({ id: 'e2', date: '2026-08-21' })]), TODAY, 0)
    const friday = week.find((d) => d.date === '2026-08-21')!
    expect(friday).toEqual({ date: '2026-08-21', logged: false, future: true })
  })

  it('returns all seven days even on an empty journal', () => {
    const week = loggedWeek(emptyJournal(), TODAY, 0)
    expect(week).toHaveLength(7)
    expect(week.every((d) => !d.logged)).toBe(true)
  })
})

describe('habitStreak counts scheduled days, with optional grace', () => {
  // 2026-12-07 is a Monday.
  const base = () => {
    const d = emptyJournal()
    d.habits = [{ id: 'h', name: 'Run', startedOn: '2026-11-01', activeDays: [1, 3, 5] } as Habit]
    return d
  }

  it('a Mon/Wed/Fri habit done all three is a streak of 3, not 1', () => {
    const d = base()
    d.habitLog = { '2026-12-07': ['h'], '2026-12-09': ['h'], '2026-12-11': ['h'] }
    expect(habitStreak(d, 'h', '2026-12-11')).toBe(3)
    // Saturday is unscheduled and unlogged: the run still stands.
    expect(habitStreak(d, 'h', '2026-12-12')).toBe(3)
  })

  it('without grace, one missed scheduled day ends it', () => {
    const d = base()
    d.habitLog = { '2026-12-07': ['h'], '2026-12-11': ['h'] }
    expect(habitStreak(d, 'h', '2026-12-11')).toBe(1)
  })

  it('with grace, one miss is bridged and does not count', () => {
    const d = base()
    d.habits[0].grace = true
    d.habitLog = { '2026-12-07': ['h'], '2026-12-11': ['h'] }
    expect(habitStreak(d, 'h', '2026-12-11')).toBe(2)
  })

  it('with grace, two misses in a row end it', () => {
    const d = base()
    d.habits[0].grace = true
    d.habitLog = { '2026-12-04': ['h'], '2026-12-11': ['h'] } // missed Mon and Wed
    expect(habitStreak(d, 'h', '2026-12-11')).toBe(1)
  })

  it('with grace, yesterday\'s miss keeps the run alive while today is open', () => {
    const d = base()
    d.habits[0].grace = true
    d.habitLog = { '2026-12-07': ['h'], '2026-12-09': ['h'] } // Fri 11th missed
    // Monday the 14th, unlogged: Friday is the forgiven miss.
    expect(habitStreak(d, 'h', '2026-12-14')).toBe(2)
  })
})
