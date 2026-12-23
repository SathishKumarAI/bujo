import { describe, expect, it } from 'vitest'
import { dayHabitSummary } from './streak'
import { emptyJournal } from './storage'
import { addDays, todayISO } from './date'
import type { Habit } from './types'

const read: Habit = { id: 'r', name: 'Read', category: 'wellness', color: 'blue', startedOn: '2020-01-01' }
const sugar: Habit = { id: 's', name: 'Sugar', category: 'food', color: 'red', startedOn: '2020-01-01', avoid: true }
const coffee: Habit = { id: 'c', name: 'Coffee', category: 'stimulant', color: 'red', startedOn: '2020-01-01', avoid: true, weeklyGoal: 2 }

describe('dayHabitSummary counts what the tiles stamp', () => {
  it('leaves avoid habits out today, before their day is over', () => {
    const today = todayISO()
    const data = { ...emptyJournal(), habits: [read, sugar, coffee], habitLog: { [today]: ['r'] } }
    expect(dayHabitSummary(data, today)).toMatchObject({ due: 1, done: 1 })
  })

  it('counts a kept avoid habit as done on a past day, and a slipped or over-cap one as not', () => {
    const y = addDays(todayISO(), -1)
    // Coffee: 3 in the week to yesterday against a cap of 2, so over. Sugar: kept.
    const data = { ...emptyJournal(), habits: [read, sugar, coffee], habitLog: { [y]: ['c'], [addDays(y, -1)]: ['c'], [addDays(y, -2)]: ['c'] } }
    expect(dayHabitSummary(data, y)).toMatchObject({ due: 3, done: 1 })
  })
})
