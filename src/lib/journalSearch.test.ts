import { describe, expect, it } from 'vitest'
import { searchJournal } from './journalSearch'
import { emptyJournal } from './storage'

describe('searchJournal', () => {
  const d = emptyJournal()
  d.workouts.push(
    { id: 'a', date: '2026-12-05', activity: 'push', sets: [], notes: '', setRows: Array(13).fill({ exercise: 'Bench press' }) },
    { id: 'b', date: '2026-12-11', activity: 'push', sets: [], notes: '', setRows: Array(13).fill({ exercise: 'Bench press' }) },
    { id: 'c', date: '2026-12-12', activity: 'run', sets: [], notes: '', durationMin: 30 },
    // Newer, but only CONTAINS push-ups: must rank below the named sessions.
    { id: 'h', date: '2026-12-20', activity: 'homeWorkout', sets: [], notes: '', setRows: [{ exercise: 'Push-up' }] },
  )
  d.entries.push({ id: 'e', date: '2026-12-01', type: 'note', text: 'push harder on sleep', status: 'open', important: false, memory: false, tags: [], createdAt: '2026-12-01' })

  it('push: the program day first, then past sessions newest first, then lines', () => {
    const hits = searchJournal(d, 'push')
    expect(hits[0]).toMatchObject({ label: 'Push, day 1', view: 'program' })
    const sessions = hits.filter((h) => h.id.startsWith('w-'))
    expect(sessions.map((h) => h.day)).toEqual(['2026-12-11', '2026-12-05', '2026-12-20'])
    expect(sessions[0].label).toBe('Push day, 13 sets')
    expect(hits.at(-1)).toMatchObject({ label: 'push harder on sleep', view: 'today', day: '2026-12-01' })
  })

  it('finds nothing for one character, and nothing for a miss', () => {
    expect(searchJournal(d, 'p')).toEqual([])
    expect(searchJournal(d, 'zzzz')).toEqual([])
  })
})
