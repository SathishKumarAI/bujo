import { describe, expect, it } from 'vitest'
import { emptyJournal, migrate } from './storage'
import { habitDoneOn } from './stats'
import { dayHabitSummary } from './streak'
import { mergeJournals } from './conflict'
import { stampOn, toggleHabitIn } from './habitLink'
import { generateDemoData } from './demo'
import { addDays, todayISO } from './date'
import type { Habit, JournalData } from './types'

const D = '2026-12-01'
const exercise: Habit = { id: 'x', name: 'Exercise', category: 'movement', color: 'teal', startedOn: '2020-01-01', link: 'exercise' }
const base = (over: Partial<JournalData> = {}): JournalData => ({ ...emptyJournal(), habits: [exercise], ...over })
const pb = { id: 'p1', date: D, format: 'singles' as const, gamesWon: 1, gamesLost: 0, durationMin: 45 }

describe('a logged workout fills the linked Exercise habit', () => {
  it('stamps from a pickleball session and says why', () => {
    const data = base({ pickleball: [pb] })
    expect(habitDoneOn(data, exercise, D)).toBe(true)
    expect(stampOn(data, exercise, D)).toBe('Pickleball, 45 min')
    expect(habitDoneOn(data, exercise, addDays(D, 1))).toBe(false)
  })
  it('stamps from a Workout record', () => {
    const data = base({ workouts: [{ id: 'w', date: D, activity: 'run', durationMin: 30 } as never] })
    expect(habitDoneOn(data, exercise, D)).toBe(true)
  })
  it('deleting the workout removes the stamp, but a hand tick stays', () => {
    expect(habitDoneOn(base({ pickleball: [] }), exercise, D)).toBe(false)
    expect(habitDoneOn(base({ habitLog: { [D]: ['x'] } }), exercise, D)).toBe(true)
  })
  it('a stamp the person removed stays removed', () => {
    const data = base({ pickleball: [pb], stampsRemoved: { x: [D] } })
    expect(habitDoneOn(data, exercise, D)).toBe(false)
  })
  it('link off, or no link, stamps nothing', () => {
    const off = { ...exercise, linkOff: true }
    expect(habitDoneOn(base({ pickleball: [pb], habits: [off] }), off, D)).toBe(false)
    const none = { ...exercise, link: undefined }
    expect(habitDoneOn(base({ pickleball: [pb], habits: [none] }), none, D)).toBe(false)
  })
  it('linkFrom keeps earlier days untouched', () => {
    const h = { ...exercise, linkFrom: addDays(D, 1) }
    expect(habitDoneOn(base({ pickleball: [pb], habits: [h] }), h, D)).toBe(false)
  })
  it('stamps equal the N of M done line', () => {
    const data = base({ pickleball: [pb] })
    expect(dayHabitSummary(data, D)).toMatchObject({ due: 1, done: 1 })
  })
})

describe('the other links', () => {
  it('reading: a page update fills Read', () => {
    const h: Habit = { ...exercise, id: 'r', link: 'reading' }
    const data = base({ habits: [h], books: [{ id: 'b', title: 'Deep Work', status: 'reading', currentPage: 120, pageOn: D, createdAt: D }] })
    expect(stampOn(data, h, D)).toBe('Deep Work, page 120')
  })
  it('daily task: a done task fills Vitamins', () => {
    const h: Habit = { ...exercise, id: 'v', link: 'recurrence:rec1' }
    const e = { id: 'e', date: D, type: 'task' as const, text: 'Take vitamins', status: 'done' as const, important: false, memory: false, tags: [], recurringId: 'rec1', createdAt: D }
    expect(habitDoneOn(base({ habits: [h], entries: [e] }), h, D)).toBe(true)
    expect(habitDoneOn(base({ habits: [h], entries: [{ ...e, status: 'open' }] }), h, D)).toBe(false)
  })
  it('challenge rule: one answer', () => {
    const h: Habit = { ...exercise, id: 'c', link: 'challenge:ch1:3' }
    expect(habitDoneOn(base({ habits: [h], challengeLog: { ch1: { [D]: [3] } } }), h, D)).toBe(true)
    expect(habitDoneOn(base({ habits: [h], challengeLog: { ch1: { [D]: [2] } } }), h, D)).toBe(false)
  })
})

describe('merge keeps both new records', () => {
  it('unions removed stamps from both devices and keeps link fields on a habit', () => {
    const a = base({ stampsRemoved: { x: ['2026-12-01'] } })
    const b = base({ stampsRemoved: { x: ['2026-12-02'], y: ['2026-12-03'] }, habits: [{ ...exercise, linkOff: true, linkFrom: D }] })
    expect(mergeJournals(a, b).stampsRemoved).toEqual({ x: ['2026-12-01', '2026-12-02'], y: ['2026-12-03'] })
    expect(mergeJournals(b, a).habits[0]).toMatchObject({ link: 'exercise', linkOff: true, linkFrom: D })
  })
  it('does not invent stampsRemoved', () => {
    expect('stampsRemoved' in mergeJournals(base(), base())).toBe(false)
  })
  it('round-trips through JSON', () => {
    const d = base({ stampsRemoved: { x: [D] }, habits: [{ ...exercise, linkOff: true }] })
    expect(JSON.parse(JSON.stringify(d))).toEqual(d)
  })
})

describe('tapping a stamped tile', () => {
  it('removes the stamp and it stays removed; a second tap brings it back', () => {
    const data = base({ pickleball: [pb] })
    const off = toggleHabitIn(data, 'x', D)
    expect(habitDoneOn(off, exercise, D)).toBe(false)
    expect(off.stampsRemoved).toEqual({ x: [D] })
    const on = toggleHabitIn(off, 'x', D)
    expect(habitDoneOn(on, exercise, D)).toBe(true)
    expect(on.stampsRemoved).toBeUndefined()
    expect(on.habitLog[D] ?? []).not.toContain('x') // still derived, so deleting the workout clears it
  })
  it('a tap with no source is a hand tick that survives', () => {
    expect(toggleHabitIn(base(), 'x', D).habitLog[D]).toEqual(['x'])
  })
  it('a challenge habit and its rule share one answer', () => {
    const h: Habit = { ...exercise, id: 'c', link: 'challenge:ch1:3' }
    const on = toggleHabitIn(base({ habits: [h] }), 'c', D)
    expect(on.challengeLog).toEqual({ ch1: { [D]: [3] } })
    expect(toggleHabitIn(on, 'c', D).challengeLog?.ch1?.[D]).toBeUndefined()
  })
  it('a vitamins habit and its daily task are one thing', () => {
    const h: Habit = { ...exercise, id: 'v', link: 'recurrence:rec1' }
    const e = { id: 'e', date: D, type: 'task' as const, text: 'Take vitamins', status: 'open' as const, important: false, memory: false, tags: [], recurringId: 'rec1', createdAt: D }
    const on = toggleHabitIn(base({ habits: [h], entries: [e] }), 'v', D)
    expect(on.entries[0].status).toBe('done')
    expect(toggleHabitIn(on, 'v', D).entries[0].status).toBe('open')
  })
})

describe('old and new journals load', () => {
  it('keeps the new fields through migrate and leaves old journals unchanged', () => {
    const d = base({ stampsRemoved: { x: [D] }, habits: [{ ...exercise, linkOff: true, linkFrom: D }] })
    const m = migrate(JSON.parse(JSON.stringify(d)))
    expect(m.stampsRemoved).toEqual({ x: [D] })
    expect(m.habits[0]).toMatchObject({ link: 'exercise', linkOff: true, linkFrom: D })
    expect(migrate(JSON.parse(JSON.stringify(emptyJournal()))).stampsRemoved).toBeUndefined()
  })
})

describe('demo journal: no workout day leaves Exercise empty', () => {
  it('over 90 days', () => {
    const data = generateDemoData()
    const ex = data.habits.find((h) => h.name === 'Exercise')!
    expect(ex.link).toBe('exercise')
    const today = todayISO()
    let withWorkout = 0
    for (let i = 0; i < 90; i++) {
      const day = addDays(today, -i)
      const has = data.workouts.some((w) => w.date === day) || (data.pickleball ?? []).some((p) => p.date === day)
      if (!has) continue
      withWorkout += 1
      expect(habitDoneOn(data, ex, day), day).toBe(true)
    }
    expect(withWorkout).toBeGreaterThan(10)
  })
})
