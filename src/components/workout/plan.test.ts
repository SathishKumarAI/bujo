import { describe, expect, it } from 'vitest'
import { countsOf, nextOpen, restAfter, restWords, strengthPlan, type WorkoutExercise } from './plan'
import { fillSet, newSetRow, unfillSet } from '../gym/setRow'
import type { JournalData } from '../../lib/types'

const ex = (name: string, sets: number, done = 0): WorkoutExercise => ({ name, sets, done, weight: '', reps: '' })

describe('restAfter follows the rest rule in lib/rest.ts', () => {
  it.each([
    ['12', 30, 'You did 12 reps, so rest 30 seconds'],
    ['15', 30, 'You did 15 reps, so rest 30 seconds'],
    ['10', 120, 'You did 10 reps, so rest 2 minutes'],
    ['11', 120, 'You did 11 reps, so rest 2 minutes'],
    ['7', 180, 'You did 7 reps, so rest 3 minutes'],
  ])('%s reps rest %i seconds', (reps, seconds, why) => {
    expect(restAfter('Bench press', reps)).toEqual({ seconds, why })
  })

  it('exactly 11 reps takes the Settings choice', () => {
    expect(restAfter('Bench press', '11', { restAfter11: 30 }).seconds).toBe(30)
  })

  it('a rest set for the exercise wins, and says so without a rep reason', () => {
    expect(restAfter('Deadlift', '12', { restByExercise: { deadlift: 150 } })).toEqual({ seconds: 150, why: 'Rest 2 minutes 30 seconds after Deadlift' })
  })

  it('words', () => {
    expect([restWords(30), restWords(60), restWords(150)]).toEqual(['30 seconds', '1 minute', '2 minutes 30 seconds'])
  })
})

describe('which exercise is next', () => {
  const plan = [ex('A', 2), ex('B', 3, 3), ex('C', 1)]
  it('skips a finished one and wraps', () => {
    expect(nextOpen(plan, [2, 3, 0], 0)).toBe(2)
    expect(nextOpen(plan, [1, 3, 1], 2)).toBe(0)
    expect(nextOpen(plan, [2, 3, 1])).toBe(-1)
  })
  it('counts what was done before plus this visit', () => {
    expect(countsOf(plan, [{ i: 0, weight: '5', reps: '5' }, { i: 0, weight: '5', reps: '5' }])).toEqual([2, 3, 0])
  })
})

describe('Strength rows', () => {
  const data = { workouts: [] } as unknown as JournalData
  it('a loaded routine is three sets per lift, and filled rows count as done', () => {
    const rows = [newSetRow({ exercise: 'Squat', weight: '100', reps: '5' }), newSetRow({ exercise: 'Lunge' })]
    expect(strengthPlan(rows, data).map((e) => [e.name, e.sets, e.done])).toEqual([['Squat', 3, 1], ['Lunge', 3, 0]])
  })

  it('fillSet then unfillSet gives back the rows it started from', () => {
    const planned = [newSetRow({ exercise: 'Squat' })]
    const a = fillSet(planned, { exercise: 'Squat', weight: '100', reps: '5' })
    expect(a.planned).toBe(true)
    expect(unfillSet(a.rows, a)).toEqual(planned)
    const b = fillSet(a.rows, { exercise: 'Squat', weight: '100', reps: '5' })
    expect(b.planned).toBe(false)
    expect(b.rows).toHaveLength(2)
    expect(unfillSet(b.rows, b)).toEqual(a.rows)
  })
})
