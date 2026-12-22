import { describe, expect, it } from 'vitest'
import { generateDemoData } from './demo'
import { KINDS, kindOf, trainingHistory } from './trainingHistory'
import { addDays } from './date'

const TODAY = '2026-12-22'
const demo = generateDemoData(TODAY)

describe('one training history', () => {
  it('holds every kind the demo seeds, newest first', () => {
    const rows = trainingHistory(demo, 'all', 'all', TODAY)
    expect(new Set(rows.map((r) => r.kind))).toEqual(new Set(KINDS.map((k) => k.id)))
    const dates = rows.map((r) => r.date)
    expect(dates).toEqual([...dates].sort().reverse())
    // Nothing dropped: every workout and every pickleball session is a row.
    expect(rows).toHaveLength(demo.workouts.length + (demo.pickleball ?? []).length)
  })

  it('a kind filter keeps only that kind', () => {
    for (const k of KINDS) {
      const rows = trainingHistory(demo, k.id, 'all', TODAY)
      expect(rows.length, k.id).toBeGreaterThan(0)
      expect(rows.every((r) => r.kind === k.id)).toBe(true)
    }
  })

  it('a window counts today as its first day and drops what is older', () => {
    const rows = trainingHistory(demo, 'all', '30', TODAY)
    const from = addDays(TODAY, -29)
    expect(rows.every((r) => r.date >= from)).toBe(true)
    expect(rows.length).toBeLessThan(trainingHistory(demo, 'all', 'all', TODAY).length)
  })

  it('names a kind the way its own page does', () => {
    const base = { id: 'w', date: TODAY, sets: [], notes: '' }
    expect(kindOf({ ...base, activity: 'pullups' })).toBe('pullups')
    expect(kindOf({ ...base, activity: 'homeWorkout' })).toBe('home')
    expect(kindOf({ ...base, activity: 'push', split: 'push' })).toBe('strength')
    expect(kindOf({ ...base, activity: 'run' })).toBe('cardio')
  })
})
