import { describe, expect, it } from 'vitest'
import { answer, FLOORS } from './historyAnswers'
import { emptyJournal } from './storage'
import { generateDemoData } from './demo'
import { addDays } from './date'
import type { JournalData, PickleballSession, Workout } from './types'

const TODAY = '2026-12-22'

const run = (i: number, extra: Partial<Workout> = {}): Workout =>
  ({ id: `w${i}`, date: addDays(TODAY, -i), activity: 'run', sets: [], notes: '', durationMin: 30, ...extra })
const bench = (i: number, weight: number): Workout => run(i, {
  activity: 'push', split: 'push',
  setRows: [{ exercise: 'Bench press', weight, reps: 5 } as NonNullable<Workout['setRows']>[number]],
})
const game = (i: number, won: number, lost: number): PickleballSession =>
  ({ id: `p${i}`, date: addDays(TODAY, -i), gamesWon: won, gamesLost: lost } as PickleballSession)

function journal(patch: Partial<JournalData>): JournalData {
  return { ...emptyJournal(), ...patch }
}

describe('Ask your data: one sentence, its sample, and a floor', () => {
  it('says "not enough data yet" with the count one under every floor', () => {
    expect(answer('training', journal({ workouts: [run(1), run(2)] }), TODAY))
      .toBe(`Not enough data yet: 2 sessions in the last 4 weeks, ${FLOORS.training} needed.`)
    expect(answer('stronger', journal({ workouts: [bench(1, 60), bench(3, 60), bench(5, 60)] }), TODAY))
      .toBe(`Not enough data yet: Bench press has 3 sessions, ${FLOORS.stronger} needed.`)
    expect(answer('neglect', journal({ workouts: [bench(1, 60), bench(3, 60)] }), TODAY))
      .toBe(`Not enough data yet: 2 strength sessions in the last 30 days, ${FLOORS.neglect} needed.`)
    expect(answer('play', journal({ pickleball: [game(1, 10, 9)] }), TODAY))
      .toBe(`Not enough data yet: 19 games scored, ${FLOORS.playGames} needed.`)
    expect(answer('milestone', journal({}), TODAY)).toBe('Not enough data yet: no session logged.')
  })

  it('answers at the floor, with the sample in the sentence', () => {
    expect(answer('training', journal({ workouts: [run(1), run(2), run(3)] }), TODAY))
      .toBe('3 sessions in the last 4 weeks, about 0.8 a week and 23 minutes a week.')
    expect(answer('stronger', journal({ workouts: [bench(1, 70), bench(3, 65), bench(5, 60), bench(7, 55)] }), TODAY))
      .toMatch(/^Bench press: estimated best single \d+(\.5)? (kg|lb) in your last 3 sessions, up from \d+(\.5)? (kg|lb) in your first 3, over 4 sessions\.$/)
    expect(answer('neglect', journal({ workouts: [bench(1, 60), bench(3, 60), bench(5, 60)] }), TODAY))
      .toMatch(/no work in 10 days .*from 3 strength sessions in 30\.$/)
    expect(answer('milestone', journal({ workouts: [run(1)] }), TODAY))
      .toBe('1 session logged; the next milestone, 10, is 9 away.')
  })

  it('wants enough games on the best weekday, not only enough games', () => {
    // 21 games over seven weekdays, three each: past the total floor and
    // under the per-weekday one, so no weekday can be called best.
    const spread = Array.from({ length: 7 }, (_, i) => game(i, 2, 1)) // 3 games a weekday, 21 in all
    expect(answer('play', journal({ pickleball: spread }), TODAY))
      .toBe(`Not enough data yet: no weekday has ${FLOORS.playDay} games of your 21.`)
    const sameDay = [game(0, 4, 2), game(7, 3, 3), game(14, 5, 3)] // 20 games, all Tuesdays
    expect(answer('play', journal({ pickleball: sameDay }), TODAY))
      .toBe('Tue: 60% of 20 games won, against 60% over all 20.')
  })

  it('answers the demo journal, and says the demo has too few games to rank a weekday', () => {
    const demo = generateDemoData(TODAY)
    for (const id of ['training', 'stronger', 'neglect', 'milestone'] as const) {
      expect(answer(id, demo, TODAY), id).not.toMatch(/^Not enough data yet/)
    }
    // About ten sessions of one to six games: under the 20-game floor.
    expect(answer('play', demo, TODAY)).toMatch(/^Not enough data yet: \d+ games scored, 20 needed\.$/)
  })
})
