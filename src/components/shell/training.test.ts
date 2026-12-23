import { describe, expect, it } from 'vitest'
import { TRAIN, topTrain } from './training'

/** Day ink prompt, item 8: the row shows the three kinds used most. */
describe('topTrain', () => {
  it('ranks by use, most first', () => {
    expect(topTrain({ pickleball: 9, pullups: 4, fitness: 6, gym: 1 }).map((t) => t.id)).toEqual(['pickleball', 'fitness', 'pullups'])
  })
  it('breaks a tie, and a new journal, by the row order', () => {
    expect(topTrain({}).map((t) => t.id)).toEqual(TRAIN.slice(0, 3).map((t) => t.id))
    expect(topTrain({ gym: 2, fitness: 2 }).map((t) => t.id)).toEqual(['gym', 'fitness', 'hyper12'])
  })
})
