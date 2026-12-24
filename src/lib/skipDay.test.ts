import { describe, expect, it } from 'vitest'
import { dayHabitSummary } from './streak'
import { emptyJournal, migrate, seedJournal } from './storage'
import { addDays, todayISO } from './date'
import { habitConsistency, habitSkippedOn, habitStreak } from './stats'
import { consistencyScore } from './habitStats'
import type { Habit, JournalData } from './types'

// Task 7: a skipped day counts neither as done nor as missed.
const read: Habit = { id: 'r', name: 'Read', category: 'wellness', color: 'blue', startedOn: '2020-01-01' }
const walk: Habit = { id: 'w', name: 'Walk', category: 'movement', color: 'green', startedOn: '2020-01-01' }
const today = todayISO()
const y = addDays(today, -1)
const y2 = addDays(today, -2)

const journal = (extra: Partial<JournalData> = {}): JournalData => ({ ...emptyJournal(), habits: [read, walk], ...extra })

describe('a skipped day is neither done nor missed', () => {
  it('dayHabitSummary leaves a skipped habit out of "N of M done"', () => {
    const data = journal({ habitLog: { [y]: ['w'] }, habitSkips: { r: [y] } })
    // Without the skip this is 1 of 2. With it, Read is not due that day.
    expect(dayHabitSummary(data, y)).toMatchObject({ due: 1, done: 1, pct: 100 })
  })

  it('a done day wins over a skip on the same day', () => {
    const data = journal({ habitLog: { [y]: ['r', 'w'] }, habitSkips: { r: [y] } })
    expect(habitSkippedOn(data, read, y)).toBe(false)
    expect(dayHabitSummary(data, y)).toMatchObject({ due: 2, done: 2 })
  })

  it('habitStreak passes over a skipped day without breaking or adding to it', () => {
    const log = { [today]: ['r'], [y2]: ['r'] }
    expect(habitStreak(journal({ habitLog: log }), 'r', today)).toBe(1)
    expect(habitStreak(journal({ habitLog: log, habitSkips: { r: [y] } }), 'r', today)).toBe(2)
  })

  it('habitConsistency and consistencyScore leave a skipped day out of the total', () => {
    const start = addDays(today, -1)
    const h = { ...read, startedOn: start }
    const data = { ...emptyJournal(), habits: [h], habitLog: { [today]: ['r'] } }
    expect(habitConsistency(data, 'r', start, 30, today)).toBe(50)
    expect(consistencyScore(data, h, today, 2)).toBe(67)
    const skipped = { ...data, habitSkips: { r: [y] } }
    expect(habitConsistency(skipped, 'r', start, 30, today)).toBe(100)
    expect(consistencyScore(skipped, h, today, 2)).toBe(100)
  })

  it('a quit habit is not skippable: its day is kept or slipped', () => {
    const sugar: Habit = { ...read, id: 's', avoid: true }
    expect(habitSkippedOn({ ...emptyJournal(), habits: [sugar], habitSkips: { s: [y] } }, sugar, y)).toBe(false)
  })
})

describe('defaults for a new journal', () => {
  it('turns Make-up work off', () => {
    expect(emptyJournal().settings.hideToday).toContain('penalty')
  })

  it('leaves Make-up work on for a journal saved before the default changed', () => {
    const old = { ...emptyJournal(), settings: { theme: 'mocha' } }
    expect(migrate(old).settings.hideToday ?? []).not.toContain('penalty')
  })

  it('turns Never miss twice on for the starter habits you build, not the ones you quit', () => {
    const habits = seedJournal().habits
    expect(habits.filter((h) => !h.avoid).every((h) => h.grace)).toBe(true)
    expect(habits.filter((h) => h.avoid).some((h) => h.grace)).toBe(false)
  })
})
