import { describe, expect, it } from 'vitest'
import { searchJournal, searchLeads } from './journalSearch'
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
    expect(hits.at(-1)).toMatchObject({ label: 'push harder on sleep', view: 'today-tasks', day: '2026-12-01' })
  })

  it('finds nothing for one character, and nothing for a miss', () => {
    expect(searchJournal(d, 'p')).toEqual([])
    expect(searchJournal(d, 'zzzz')).toEqual([])
  })
})

describe('searchLeads', () => {
  it('a word or two with hits searches: "push"', () => {
    expect(searchLeads('push', true, 5, 0)).toBe(true)
    expect(searchLeads('push day', true, 5, 0)).toBe(true)
  })
  it('a sentence saves even when it was written before', () => {
    expect(searchLeads('called mum about the weekend', true, 1, 0)).toBe(false)
  })
  it('a matching command leads at any length', () => {
    expect(searchLeads('go to today', true, 0, 1)).toBe(true)
  })
  it('anything the parser read (a run, a mood) saves', () => {
    expect(searchLeads('mood 7', false, 3, 1)).toBe(false)
  })
  it('nothing to find or run saves the note', () => {
    expect(searchLeads('push', true, 0, 0)).toBe(false)
  })
})
