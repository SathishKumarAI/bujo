import { describe, expect, it } from 'vitest'
import { dayStep, habitWord } from './insightsHabits'
import { consistency } from './habitStats'
import { moodImpactSplit } from './correlations'
import { emptyJournal } from './storage'
import type { JournalData } from './types'

const DAYS = ['2026-06-01', '2026-06-02', '2026-06-03', '2026-06-04', '2026-06-05', '2026-06-06', '2026-06-07', '2026-06-08']

/** Mood 8 on the first four days, 3 on the last four. */
function journal(): JournalData {
  const d = emptyJournal()
  DAYS.forEach((day, i) => d.metrics.push({ date: day, mood: i < 4 ? 8 : 3 }))
  return d
}

describe('habitWord: Steady, Okay or Low', () => {
  it('cuts at 60 and 40, the edges inclusive upward', () => {
    expect([100, 60, 59, 40, 39, 0].map(habitWord)).toEqual(['Steady', 'Steady', 'Okay', 'Okay', 'Low', 'Low'])
  })
})

describe('dayStep: the activity grid key', () => {
  it('reads nothing scheduled as None, never as a missed day of its own colour', () => {
    expect([null, 0, 0.2, 0.5, 0.99, 1].map(dayStep)).toEqual([0, 0, 1, 2, 2, 3])
  })
})

describe('moodImpactSplit: a limit counts the days you stayed under', () => {
  it('puts an avoid habit in limits and pairs mood with its CLEAN days, not its slips', () => {
    const d = journal()
    d.habits.push({ id: 'beer', name: 'Alcohol', category: 'wellness', color: 'red', startedOn: '2026-01-01', avoid: true })
    // Slips on the four low-mood days. Read as "done", the old ranking said
    // drinking lifts mood by -5; kept days are the high-mood ones.
    for (const day of DAYS.slice(4)) d.habitLog[day] = ['beer']
    const { does, limits } = moodImpactSplit(d)
    expect(does).toEqual([])
    expect(limits).toHaveLength(1)
    expect(limits[0]).toMatchObject({ name: 'Alcohol', doneDays: 4, lift: 5 })
  })

  it('counts a limit-type day as kept only when it was recorded at or under the cap', () => {
    const d = journal()
    d.habits.push({ id: 'cof', name: 'Coffee', category: 'stimulant', color: 'peach', startedOn: '2026-01-01', type: 'limit', target: 2 })
    d.habitValues = {}
    // Under on the high days, over on three low days, one low day unrecorded.
    DAYS.forEach((day, i) => { if (i !== 7) d.habitValues![day] = { cof: i < 4 ? 1 : 4 } })
    const { does, limits } = moodImpactSplit(d)
    expect(does).toEqual([])
    // The unrecorded day is on neither side: 4 kept, 3 over.
    expect(limits[0]).toMatchObject({ name: 'Coffee', doneDays: 4, skipMood: 3, lift: 5 })
  })

  it('keeps a habit you do in does, on the days you did it', () => {
    const d = journal()
    d.habits.push({ id: 'walk', name: 'Walk', category: 'movement', color: 'green', startedOn: '2026-01-01' })
    for (const day of DAYS.slice(0, 4)) d.habitLog[day] = ['walk']
    const { does, limits } = moodImpactSplit(d)
    expect(limits).toEqual([])
    expect(does[0]).toMatchObject({ name: 'Walk', doneDays: 4, lift: 5 })
  })
})

describe('consistency over all habits', () => {
  const allHabitsConsistency = (d: JournalData, today: string, window: number) => consistency(d, d.habits, today, window)
  it('scores all habits together, a limit kept on a clean day, and is null with nothing scheduled', () => {
    const d = emptyJournal()
    expect(allHabitsConsistency(d, '2026-06-08', 7)).toBeNull()
    d.habits.push({ id: 'walk', name: 'Walk', category: 'movement', color: 'green', startedOn: '2026-06-02' })
    d.habits.push({ id: 'beer', name: 'Alcohol', category: 'wellness', color: 'red', startedOn: '2026-06-02', avoid: true })
    // Walk every day, no slip: every scheduled day is complete.
    for (const day of DAYS.slice(1)) d.habitLog[day] = ['walk']
    expect(allHabitsConsistency(d, '2026-06-08', 7)).toBe(100)
    // A slip today halves today's day, the heaviest one.
    d.habitLog['2026-06-08'] = ['walk', 'beer']
    expect(allHabitsConsistency(d, '2026-06-08', 7)).toBeLessThan(100)
  })
})
