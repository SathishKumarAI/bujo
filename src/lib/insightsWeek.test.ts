import { describe, expect, it } from 'vitest'
import { emptyJournal } from './storage'
import { addDays } from './date'
import { biggestHabitChange, findings, MIN_PAIRS } from './insightsWeek'
import type { Habit, JournalData } from './types'

const TODAY = '2026-12-20'

function habit(id: string, extra: Partial<Habit> = {}): Habit {
  return { id, name: id, category: 'health', color: 'mauve', startedOn: '2026-01-01', ...extra } as Habit
}

/** Tick `id` on `n` days of this week and `m` days of the week before. */
function tick(d: JournalData, id: string, n: number, m: number) {
  for (let i = 0; i < n; i++) (d.habitLog[addDays(TODAY, -i)] ??= []).push(id)
  for (let i = 0; i < m; i++) (d.habitLog[addDays(TODAY, -7 - i)] ??= []).push(id)
}

describe('biggestHabitChange judges a change by the habit goal', () => {
  it('reads fewer of a habit you limit as good', () => {
    const d = emptyJournal()
    d.habits = [habit('Coffee', { avoid: true })]
    tick(d, 'Coffee', 2, 6)
    expect(biggestHabitChange(d, TODAY)).toEqual({ name: 'Coffee', delta: -4, good: true })
  })

  it('reads fewer of a habit you build as not good', () => {
    const d = emptyJournal()
    d.habits = [habit('Walk')]
    tick(d, 'Walk', 1, 5)
    expect(biggestHabitChange(d, TODAY)?.good).toBe(false)
  })

  it('names no winner on a tie, and nothing when nothing moved', () => {
    const d = emptyJournal()
    d.habits = [habit('A'), habit('B'), habit('C')]
    tick(d, 'A', 4, 1)
    tick(d, 'B', 1, 4)
    tick(d, 'C', 3, 3)
    expect(biggestHabitChange(d, TODAY)).toBeNull()
    const still = emptyJournal()
    still.habits = [habit('C')]
    tick(still, 'C', 3, 3)
    expect(biggestHabitChange(still, TODAY)).toBeNull()
  })
})

describe('findings', () => {
  function rated(days: number): JournalData {
    const d = emptyJournal()
    for (let i = 0; i < days; i++) {
      const mood = 2 + (i % 7)
      d.metrics.push({ date: addDays(TODAY, -i), mood, stress: 10 - mood, sleep: mood } as JournalData['metrics'][number])
    }
    return d
  }

  it('says "goes with" and a strength in words, strongest first, at most three', () => {
    const f = findings(rated(14))
    expect(f.length).toBeGreaterThan(0)
    expect(f.length).toBeLessThanOrEqual(3)
    for (const x of f) {
      expect(x.text).toContain('goes with')
      expect(['strong', 'moderate']).toContain(x.strength)
    }
    expect(f.map((x) => Math.abs(x.r))).toEqual([...f.map((x) => Math.abs(x.r))].sort((a, b) => b - a))
  })

  it('says nothing below the floor of paired days', () => {
    expect(findings(rated(MIN_PAIRS - 1))).toEqual([])
  })
})
