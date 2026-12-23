import { describe, expect, it } from 'vitest'
import {
  bestWeeks, changeWord, closedShare, doneSentence, fromFirstData, kindName, minutesByWeek, rankKinds, shortDate, taskParts,
} from './insightsBodyTasks'
import type { JournalData } from './types'

const journal = (over: Partial<JournalData>) => ({ entries: [], workouts: [], pickleball: [], ...over }) as unknown as JournalData

describe('names and dates in words', () => {
  it('writes a date as "Nov 3", never "11-03"', () => {
    expect(shortDate('2026-11-03')).toBe('Nov 3')
    expect(shortDate('2026-12-22')).toBe('Dec 22')
  })

  it('names a split, an activity, and a key neither knows, never the code', () => {
    expect(kindName('full')).toBe('Full body')
    expect(kindName('push')).toBe('Push')
    expect(kindName('homeWorkout')).toBe('Home workout')
    expect(kindName('pullups')).toBe('Pull-ups')
    expect(kindName('kettleBell_swings')).toBe('Kettle bell swings')
  })
})

describe('rankKinds · one ranked list, small kinds as Other', () => {
  it('folds every kind with three sessions or fewer into one Other row, last', () => {
    const rows = rankKinds([
      { split: 'pullups', count: 29 }, { split: 'homeWorkout', count: 19 }, { split: 'push', count: 6 },
      { split: 'yoga', count: 3 }, { split: 'run', count: 2 }, { split: 'hike', count: 1 },
    ])
    expect(rows).toEqual([
      { name: 'Pull-ups', count: 29 }, { name: 'Home workout', count: 19 }, { name: 'Push', count: 6 },
      { name: 'Other', count: 6 },
    ])
  })

  it('keeps a lone small kind under its own name: an Other of one hides a name', () => {
    expect(rankKinds([{ split: 'run', count: 9 }, { split: 'yoga', count: 2 }]).map((r) => r.name)).toEqual(['Run', 'Yoga'])
  })

  it('puts a logged "other" kind in Other even when it is large, and counts every session once', () => {
    const input = [{ split: 'other', count: 7 }, { split: 'run', count: 5 }, { split: 'walk', count: 1 }]
    const rows = rankKinds(input)
    expect(rows).toEqual([{ name: 'Run', count: 5 }, { name: 'Other', count: 8 }])
    expect(rows.reduce((n, r) => n + r.count, 0)).toBe(13)
  })

  it('returns nothing for no sessions', () => {
    expect(rankKinds([])).toEqual([])
  })
})

describe('minutesByWeek and bestWeeks', () => {
  it('counts workouts and pickleball in seven-day windows ending today', () => {
    const data = journal({
      workouts: [{ date: '2026-12-22', durationMin: 30 }, { date: '2026-12-15', durationMin: 40 }] as JournalData['workouts'],
      pickleball: [{ date: '2026-12-20', durationMin: 60 }] as JournalData['pickleball'],
    })
    const weeks = minutesByWeek(data, '2026-12-22', 2)
    expect(weeks).toEqual([
      { start: '2026-12-09', end: '2026-12-15', minutes: 40 },
      { start: '2026-12-16', end: '2026-12-22', minutes: 90 },
    ])
  })

  it('marks the best week, every week on a tie, and none when nothing was logged', () => {
    expect(bestWeeks([10, 40, 20])).toEqual([1])
    expect(bestWeeks([40, 10, 40])).toEqual([0, 2])
    expect(bestWeeks([null, 30, null])).toEqual([1])
    expect(bestWeeks([0, 0])).toEqual([])
  })
})

describe('fromFirstData · the trend starts at the first week with data', () => {
  it('drops the empty lead and keeps a gap after it', () => {
    const rows = [{ pct: null }, { pct: null }, { pct: 40 }, { pct: null }, { pct: 60 }]
    expect(fromFirstData(rows, (r) => r.pct != null)).toEqual([{ pct: 40 }, { pct: null }, { pct: 60 }])
  })

  it('returns nothing when no week has data', () => {
    expect(fromFirstData([{ pct: null }], (r) => r.pct != null)).toEqual([])
  })
})

describe('taskParts and the words beside them', () => {
  it('splits tasks into done, open (started counts) and moved, dropped on its own', () => {
    const t = (status: string) => ({ type: 'task', status })
    const data = journal({ entries: [t('done'), t('open'), t('started'), t('migrated'), t('dropped'), { type: 'note', status: 'open' }] as unknown as JournalData['entries'] })
    expect(taskParts(data)).toEqual({ done: 1, open: 2, moved: 1, dropped: 1, total: 4 })
  })

  it('says the share done in one plain sentence', () => {
    expect(doneSentence(13, 41)).toBe('About one task in three gets done.')
    expect(doneSentence(1, 40)).toBe('About one task in 40 gets done.')
    expect(doneSentence(0, 5)).toBe('None of them are done yet.')
    expect(doneSentence(5, 5)).toBe('All of them are done.')
    expect(doneSentence(3, 5)).toBe('More than half of them are done.')
  })

  it('says a change as Up, Down or Same, and nothing without a base', () => {
    expect(changeWord(598, 555)).toEqual({ word: 'Up', pct: 8 })
    expect(changeWord(40, 50)).toEqual({ word: 'Down', pct: 20 })
    expect(changeWord(50, 50)).toEqual({ word: 'Same', pct: 0 })
    expect(changeWord(50, 0)).toBeNull()
  })
})

describe('closedShare', () => {
  it('reads this week last and the week before it, null for a week with no tasks', () => {
    expect(closedShare([{ pct: 43 }, { pct: 33 }])).toEqual({ now: 33, prev: 43 })
    expect(closedShare([{ pct: null }, { pct: 50 }])).toEqual({ now: 50, prev: null })
    expect(closedShare([])).toEqual({ now: null, prev: null })
  })
})
