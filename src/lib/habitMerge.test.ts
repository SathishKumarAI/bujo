import { describe, it, expect } from 'vitest'
import { emptyJournal, seedJournal } from './storage'
import { describeMerge, duplicateHabits, mergeHabits, mergeOfferKey, nameStem } from './habitMerge'
import { habitDoneOn, habitValueOn } from './stats'
import type { Habit, JournalData } from './types'

const h = (id: string, name: string, extra: Partial<Habit> = {}): Habit => ({
  id, name, category: 'food', color: 'sky', startedOn: '2026-01-01', ...extra,
})

/** Water 2L (a tick) and Water (a glass count), logged on overlapping days. */
function waterJournal(): JournalData {
  const j = emptyJournal()
  j.habits = [h('w2l', 'Water 2L', { startedOn: '2025-12-01' }), h('w', 'Water', { type: 'count', target: 8, unit: 'glasses' })]
  j.habitLog = { '2026-01-01': ['w2l'], '2026-01-02': ['w2l', 'x'], '2026-01-03': ['x'] }
  j.habitValues = { '2026-01-02': { w: 5 }, '2026-01-03': { w: 9 } }
  j.habitNotes = { '2026-01-01': { w2l: 'big bottle' }, '2026-01-02': { w: 'gym', w2l: 'office' } }
  j.habitSkips = { w2l: ['2026-01-05'], w: ['2026-01-06'] }
  return j
}

describe('nameStem and duplicateHabits', () => {
  it('reads "Water 2L" and "Water" as one stem', () => {
    expect(nameStem('Water 2L')).toBe(nameStem('Water'))
  })

  it('offers both starter look-alikes, and the numeric habit is the one that stays', () => {
    const j = seedJournal()
    j.habits.push(h('water', 'Water', { type: 'count', target: 8 }), h('coffee', 'Coffee', { category: 'stimulant', type: 'limit', target: 2 }))
    const pairs = duplicateHabits(j).map((p) => `${p.from.name}>${p.into.name}`)
    expect(pairs).toEqual(expect.arrayContaining(['Water 2L>Water', 'Caffeine>Coffee']))
    expect(pairs).toHaveLength(2)
  })

  it('never offers a pair that was declined, nor an archived habit', () => {
    const j = waterJournal()
    j.settings.declinedOffers = [mergeOfferKey('w', 'w2l')]
    expect(duplicateHabits(j)).toEqual([])
    const k = waterJournal()
    k.habits[0].archived = true
    expect(duplicateHabits(k)).toEqual([])
  })

  it('does not pair different habits', () => {
    const j = emptyJournal()
    j.habits = [h('a', 'Walk'), h('b', 'Water'), h('c', 'Sugar')]
    expect(duplicateHabits(j)).toEqual([])
  })
})

describe('mergeHabits', () => {
  it('keeps every logged day, on overlapping days too', () => {
    const before = waterJournal()
    const { data } = mergeHabits(before, 'w2l', 'w')
    const water = data.habits.find((x) => x.id === 'w')!
    // Jan 1: only the tick, so it becomes the target. Jan 2: both, the number stays.
    expect(habitValueOn(data, water, '2026-01-01')).toBe(8)
    expect(habitDoneOn(data, water, '2026-01-01')).toBe(true)
    expect(habitValueOn(data, water, '2026-01-02')).toBe(5)
    expect(habitValueOn(data, water, '2026-01-03')).toBe(9)
    // No record of the old id is left anywhere, and the other habit is untouched.
    expect(JSON.stringify(data.habitLog)).not.toContain('w2l')
    expect(JSON.stringify(data.habitValues)).not.toContain('w2l')
    expect(data.habitLog['2026-01-02']).toEqual(['x'])
  })

  it('joins notes, unions skips, takes the older start, and archives instead of deleting', () => {
    const { data } = mergeHabits(waterJournal(), 'w2l', 'w')
    expect(data.habitNotes?.['2026-01-01']).toEqual({ w: 'big bottle' })
    expect(data.habitNotes?.['2026-01-02']).toEqual({ w: 'gym\noffice' })
    expect(data.habitSkips).toEqual({ w: ['2026-01-05', '2026-01-06'] })
    expect(data.habits).toHaveLength(2)
    expect(data.habits.find((x) => x.id === 'w2l')?.archived).toBe(true)
    expect(data.habits.find((x) => x.id === 'w')?.startedOn).toBe('2025-12-01')
  })

  it('two numbers on one day keep the larger, and the conflict is counted', () => {
    const j = emptyJournal()
    j.habits = [h('a', 'Coffee', { type: 'limit', target: 2 }), h('b', 'Coffee cups', { type: 'count', target: 3 })]
    j.habitValues = { d1: { a: 1, b: 3 }, d2: { b: 2 }, d3: { a: 2, b: 2 } }
    const { data, conflicts } = mergeHabits(j, 'b', 'a')
    expect(data.habitValues).toEqual({ d1: { a: 3 }, d2: { a: 2 }, d3: { a: 2 } })
    expect(conflicts).toBe(1)
  })

  it('two ticks union per day', () => {
    const j = emptyJournal()
    j.habits = [h('a', 'Read'), h('b', 'Reading')]
    j.habitLog = { d1: ['a', 'b'], d2: ['b'], d3: ['a'] }
    const { data } = mergeHabits(j, 'b', 'a')
    expect(data.habitLog).toEqual({ d1: ['a'], d2: ['a'], d3: ['a'] })
  })

  it('says what happens to the history before anything is changed', () => {
    const j = waterJournal()
    const pair = duplicateHabits(j)[0]
    const lines = describeMerge(j, pair)
    expect(lines.join(' ')).toContain('A ticked day becomes 8 glasses on Water')
    expect(lines.join(' ')).toContain('archive')
    expect(j.habits.find((x) => x.id === 'w2l')?.archived).toBeUndefined()
  })
})

/**
 * Task 3 links meet a merge. A workout stamps "Exercise"; a stamp the person
 * removed stays removed. Both must survive the old habit being archived.
 */
describe('mergeHabits with a linked habit', () => {
  const run = (date: string) => ({ id: `w-${date}`, date, activity: 'run', durationMin: 30, sets: [], notes: '' })
  function linked(): JournalData {
    const j = emptyJournal()
    j.habits = [h('ex', 'Exercise', { category: 'movement', link: 'exercise' }), h('wk', 'Workout', { category: 'movement' })]
    j.workouts = [run('2026-01-01'), run('2026-01-02'), run('2026-01-03')] as JournalData['workouts']
    j.stampsRemoved = { ex: ['2026-01-02'] }
    return j
  }

  it('a kept habit with no link takes the link and the removed stamps', () => {
    const { data } = mergeHabits(linked(), 'ex', 'wk')
    const wk = data.habits.find((x) => x.id === 'wk')!
    expect(wk.link).toBe('exercise')
    expect(data.stampsRemoved).toEqual({ wk: ['2026-01-02'] })
    expect(habitDoneOn(data, wk, '2026-01-01')).toBe(true)
    expect(habitDoneOn(data, wk, '2026-01-02')).toBe(false) // removed stays removed
    expect(habitDoneOn(data, wk, '2026-01-03')).toBe(true)
  })

  it('a kept habit that has a number gets the stamped days as ticks, and a removed stamp is not one', () => {
    const j = linked()
    j.habits[1] = h('wk', 'Workout', { category: 'movement', type: 'count', target: 2 })
    const { data } = mergeHabits(j, 'ex', 'wk')
    const wk = data.habits.find((x) => x.id === 'wk')!
    expect(wk.link).toBeUndefined()
    expect(data.habitValues?.['2026-01-01']).toEqual({ wk: 2 })
    expect(data.habitValues?.['2026-01-02']).toBeUndefined()
    expect(data.habitValues?.['2026-01-03']).toEqual({ wk: 2 })
    // The archived habit keeps its own removals; nothing is deleted.
    expect(data.stampsRemoved).toEqual({ ex: ['2026-01-02'] })
  })

  it('says what happens to the link', () => {
    const j = linked()
    expect(describeMerge(j, { from: j.habits[0], into: j.habits[1] }).join(' ')).toContain('takes over the link')
  })
})
