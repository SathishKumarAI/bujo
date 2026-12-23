import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { JournalProvider } from '../../store'
import type { Habit, JournalData } from '../../lib/types'
import { activityForSplit } from '../../domain/activities'
import { emptyJournal } from '../../lib/storage'
import { habitDoneOn } from '../../lib/stats'
import { linkOffers, stampOn } from '../../lib/habitLink'
import { todayISO } from '../../lib/date'
import { useProgram } from './useProgram'
import { ExerciseList } from './ExerciseList'

const ex: Habit = { id: 'x', name: 'Exercise', category: 'movement', color: 'teal', startedOn: '2020-01-01', link: 'exercise' }
const today = todayISO()
const withWorkout = (activity: string): JournalData =>
  ({ ...emptyJournal(), habits: [ex], workouts: [{ id: 'w', date: today, activity, durationMin: 30, sets: [], notes: '' } as never] })

afterEach(() => { cleanup(); localStorage.clear() })

describe('finishing a session today stamps Exercise, page by page', () => {
  // Each page saves a Workout through addWorkout with these activity keys.
  it.each([
    ['Strength (Gym) and Program finish', activityForSplit('push')],
    ['Home workout', 'homeWorkout'],
    ['Pull-ups', 'pullups'],
  ])('%s', (_page, activity) => {
    expect(habitDoneOn(withWorkout(activity), ex, today)).toBe(true)
  })

  it('Program: ticking a lift by hand (no Workout written) stamps Exercise as "Program"', async () => {
    const user = userEvent.setup()
    function Day() { return <ExerciseList s={useProgram('hyper12')} /> }
    render(<JournalProvider><Day /></JournalProvider>)
    for (let k = 1; k <= 3; k++) await user.click(screen.getByRole('button', { name: `Set ${k} done` }))
    const saved = JSON.parse(localStorage.getItem('bujo:data')!) as JournalData
    expect(Object.values(saved.settings.programDoneOn ?? {})).toEqual([today])
    const data = { ...emptyJournal(), habits: [ex], settings: saved.settings }
    expect(stampOn(data, ex, today)).toBe('Program')
    // Unticking the lift takes the stamp with it.
    const off = { ...data, settings: { ...data.settings, programDone: [] } }
    expect(habitDoneOn(off, ex, today)).toBe(false)
  })
})

describe('the one-time offer', () => {
  const mk = (name: string, extra: Partial<Habit> = {}): Habit => ({ id: name, name, category: 'wellness', color: 'teal', startedOn: '2020-01-01', ...extra })
  it('matches names case-insensitively, skips linked habits, and never links by itself', () => {
    const data = { ...emptyJournal(), habits: [mk('EXERCISE'), mk('read'), mk('Vitamins', { link: 'x' }), mk('Run')] }
    expect(linkOffers(data).map((o) => o.link)).toEqual(['exercise', 'reading'])
    expect(data.habits[0].link).toBeUndefined()
  })
  it('offers Vitamins only when the Take vitamins task exists', () => {
    const rec = { id: 'r1', text: 'take vitamins', type: 'task' as const, important: false, freq: 'daily' as const, weekdays: [], startedOn: '2020-01-01' }
    const data = { ...emptyJournal(), habits: [mk('Vitamins')] }
    expect(linkOffers(data)).toHaveLength(0)
    expect(linkOffers({ ...data, recurrences: [rec] })[0].link).toBe('recurrence:r1')
  })
})
