import { describe, expect, it } from 'vitest'
import { dayCompletion } from './stats'
import { dayCoverage } from './coverage'
import { emptyJournal } from './storage'
import type { Habit } from './types'

const habit = (id: string, avoid = false): Habit => ({ id, name: id, category: 'wellness', color: 'mauve', startedOn: '2026-01-01', avoid })
const TODAY = '2026-06-11'

describe('dayCompletion · avoid habits (COD-692)', () => {
  it('does not count a logged slip as done', () => {
    const d = emptyJournal()
    d.habits = [habit('alcohol', true)]
    d.habitLog = { [TODAY]: ['alcohol'] }
    expect(dayCompletion(d, TODAY, TODAY)).toEqual({ done: 0, total: 1, ratio: 0 })
  })

  it('counts an avoid habit with no slip as kept, today and in the past', () => {
    const d = emptyJournal()
    d.habits = [habit('alcohol', true), habit('read')]
    d.habitLog = { '2026-06-10': ['read'] }
    expect(dayCompletion(d, TODAY, TODAY)).toMatchObject({ done: 1, total: 2 })
    expect(dayCompletion(d, '2026-06-10', TODAY)).toMatchObject({ done: 2, total: 2, ratio: 1 })
  })

  it('does not call a future day kept', () => {
    const d = emptyJournal()
    d.habits = [habit('alcohol', true)]
    expect(dayCompletion(d, '2026-06-12', TODAY)).toEqual({ done: 0, total: 0, ratio: null })
  })
})

describe('dayCoverage · a slipped avoid habit is not done (COD-692)', () => {
  it('counts the kept one and not the slipped one', () => {
    const d = emptyJournal()
    d.habits = [habit('alcohol', true), habit('sugar', true)]
    d.habitLog = { [TODAY]: ['alcohol'] }
    expect(dayCoverage(d, TODAY).habits).toMatchObject({ done: 1, total: 2 })
  })
})
