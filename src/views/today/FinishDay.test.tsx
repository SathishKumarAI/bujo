import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { JournalProvider } from '../../store'
import { ConfirmProvider } from '../../components/ConfirmDialog'
import { NavProvider } from '../../components/shell/nav'
import { CursorProvider } from '../../components/shell/cursor'
import { CaptureReceiptProvider } from '../../components/CaptureReceipt'
import { generateDemoData } from '../../lib/demo'
import { addDays, todayISO } from '../../lib/date'
import type { Habit, JournalData } from '../../lib/types'
import { Today } from '../Today'
import { finishShows, finishSteps } from './finishPlan'

/**
 * Finish the day (update document, Task 6). Asserted on the JOURNAL in
 * localStorage, not on the DOM: a control can read right and write nothing
 * (CLAUDE.md, COD-533).
 */
afterEach(() => { cleanup(); localStorage.clear(); window.history.replaceState(null, '', '/') })

const today = todayISO()
const start = addDays(today, -30)
const habit = (id: string, name: string, extra: Partial<Habit> = {}): Habit =>
  ({ id, name, category: 'wellness', color: 'mauve', startedOn: start, ...extra }) as Habit

/** Read, Walk (done already), Water (a count), and three that are never asked. */
function journal(): JournalData {
  const d = generateDemoData()
  d.habits = [
    habit('read', 'Read'),
    habit('walk', 'Walk'),
    habit('water', 'Water', { type: 'count', target: 8, unit: 'glasses' }),
    habit('coffee', 'Coffee', { type: 'limit', target: 2 }),
    habit('sugar', 'Sugar', { avoid: true }),
    habit('energy', 'Energy', { type: 'rating' }),
  ]
  d.habitLog = { [today]: ['walk'] }
  d.habitValues = {}
  d.metrics = d.metrics.filter((m) => m.date !== today).concat({ date: today, mood: 6 })
  d.memories = d.memories.filter((m) => m.date !== today)
  d.settings.layout = 'focused'
  return d
}

function mount(d: JournalData) {
  localStorage.setItem('bujo:data', JSON.stringify(d))
  localStorage.setItem('bujo:onboarded', '1')
  window.history.replaceState(null, '', '/?view=today&finish=1')
  render(
    <NavProvider navigate={() => {}}><CursorProvider><ConfirmProvider><JournalProvider><CaptureReceiptProvider>
      <Today tab="day" />
    </CaptureReceiptProvider></JournalProvider></ConfirmProvider></CursorProvider></NavProvider>,
  )
  return screen.getByRole('dialog', { name: 'Finish the day' })
}

/** `mount` without expecting the flow to open. */
function mountQuiet(d: JournalData) {
  localStorage.setItem('bujo:data', JSON.stringify(d))
  localStorage.setItem('bujo:onboarded', '1')
  window.history.replaceState(null, '', '/?view=today&finish=1')
  render(
    <NavProvider navigate={() => {}}><CursorProvider><ConfirmProvider><JournalProvider><CaptureReceiptProvider>
      <Today tab="day" />
    </CaptureReceiptProvider></JournalProvider></ConfirmProvider></CursorProvider></NavProvider>,
  )
}

const saved = (): JournalData => JSON.parse(localStorage.getItem('bujo:data')!)
const dayOf = (j: JournalData) => ({
  log: j.habitLog[today] ?? [],
  values: j.habitValues?.[today] ?? {},
  metric: j.metrics.find((m) => m.date === today),
  memory: j.memories.find((m) => m.date === today),
})

describe('Finish the day · only what is still blank', () => {
  it('asks the unmarked habits you do, the blank scales, sleep and the line, in that order', () => {
    const steps = finishSteps(journal(), today)
    expect(steps.map((s) => (s.kind === 'habit' ? s.habit.name : s.kind))).toEqual(['Read', 'Water', 'scales', 'sleep', 'line'])
    // Mood is answered, so only stress and energy are asked.
    expect(steps[2]).toEqual({ kind: 'scales', keys: ['stress', 'energy'] })
  })

  it('does not ask a linked habit that a workout already stamped', () => {
    const d = journal()
    d.habits.push(habit('ex', 'Exercise', { link: 'exercise' }))
    d.workouts = [{ id: 'w', date: today, activity: 'run', durationMin: 30 } as never]
    const names = finishSteps(d, today).flatMap((s) => (s.kind === 'habit' ? [s.habit.name] : []))
    expect(names).toEqual(['Read', 'Water'])
    d.workouts = []
    expect(finishSteps(d, today).flatMap((s) => (s.kind === 'habit' ? [s.habit.name] : []))).toEqual(['Read', 'Water', 'Exercise'])
  })

  it('does not ask a habit skipped for the day ("Skip this day" on its tile)', () => {
    const d = journal()
    d.habitSkips = { read: [today] }
    const names = finishSteps(d, today).flatMap((s) => (s.kind === 'habit' ? [s.habit.name] : []))
    expect(names).toEqual(['Water'])
  })

  it('asks nothing when the day is full, and ?finish=1 opens Today as it is', () => {
    const d = journal()
    d.habitLog[today] = ['read', 'walk']
    d.habitValues = { [today]: { water: 3 } }
    d.metrics = d.metrics.filter((m) => m.date !== today).concat({ date: today, mood: 6, stress: 3, energy: 5, sleep: 7 })
    d.memories.push({ date: today, text: 'A good walk' })
    expect(finishSteps(d, today)).toEqual([])
    mountQuiet(d)
    expect(screen.queryByRole('dialog', { name: 'Finish the day' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Finish the day' })).toBeNull()
  })
})

describe('Finish the day · Settings › What to track', () => {
  const kinds = (d: JournalData) => finishSteps(d, today).map((s) => (s.kind === 'habit' ? s.habit.name : s.kind))

  it('asks the habits only while Habits is on', () => {
    const d = journal()
    d.settings.tracks = ['mood']
    expect(kinds(d)).toEqual(['scales', 'sleep', 'line'])
  })

  it('asks the scales and sleep only while Mood is on', () => {
    const d = journal()
    d.settings.tracks = ['habits']
    expect(kinds(d)).toEqual(['Read', 'Water', 'line'])
  })

  it('always asks the line, which is Today Notes', () => {
    const d = journal()
    d.settings.tracks = []
    expect(kinds(d)).toEqual(['line'])
  })

  it('with no step left: no button and ?finish=1 opens Today', () => {
    const d = journal()
    d.settings.tracks = ['tasks']
    d.memories.push({ date: today, text: 'A good walk' })
    expect(finishSteps(d, today)).toEqual([])
    // Canary: the same day with every pick on still has questions.
    expect(finishSteps({ ...d, settings: { ...d.settings, tracks: undefined } }, today).length).toBeGreaterThan(0)
    mountQuiet(d)
    expect(screen.queryByRole('dialog', { name: 'Finish the day' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Finish the day' })).toBeNull()
  })

  it('draws one question at a time and never a Mood slider that is already answered', () => {
    const dialog = mount(journal())
    expect(within(dialog).getByText('Question 1 of 5')).toBeTruthy()
    expect(within(dialog).getByRole('heading', { name: 'Read' })).toBeTruthy()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Skip' }))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Skip' }))
    expect(within(dialog).getByRole('heading', { name: 'How was the day?' })).toBeTruthy()
    expect(within(dialog).queryByLabelText('Mood')).toBeNull()
    expect(within(dialog).getByLabelText('Stress')).toBeTruthy()
  })
})

describe('Finish the day · Skip costs nothing', () => {
  it('writes nothing to the journal when every question is skipped', () => {
    const dialog = mount(journal())
    const before = dayOf(saved())
    for (let i = 0; i < 5; i++) fireEvent.click(within(dialog).getByRole('button', { name: 'Skip' }))
    expect(within(dialog).getByRole('heading', { name: 'The day so far' })).toBeTruthy()
    expect(dayOf(saved())).toEqual(before)
  })

  it('writes exactly what was answered, through the same helpers as the tiles and the check-in', () => {
    const dialog = mount(journal())
    const btn = (name: string) => within(dialog).getByRole('button', { name })
    fireEvent.click(within(dialog).getByRole('button', { name: /: Done$/ })) // Read: a tile tap
    fireEvent.click(btn('Skip')) // Water: nothing
    fireEvent.change(within(dialog).getByLabelText('Stress'), { target: { value: '3' } })
    fireEvent.click(btn('Save')) // energy untouched: not written
    fireEvent.click(btn('Skip')) // sleep: nothing
    fireEvent.change(within(dialog).getByPlaceholderText('A few honest words'), { target: { value: 'Quiet day' } })
    fireEvent.click(btn('Save'))
    const day = dayOf(saved())
    expect(day.log.sort()).toEqual(['read', 'walk'])
    expect(day.values).toEqual({})
    expect(day.metric).toMatchObject({ mood: 6, stress: 3 })
    expect(day.metric?.energy).toBeUndefined()
    expect(day.metric?.sleep).toBeUndefined()
    expect(day.memory?.text).toBe('Quiet day')
  })

  it('marks a counted habit at its target, as a full tile would', () => {
    const dialog = mount(journal())
    fireEvent.click(within(dialog).getByRole('button', { name: 'Skip' }))
    fireEvent.click(within(dialog).getByRole('button', { name: /: Done$/ }))
    expect(dayOf(saved()).values).toEqual({ water: 8 })
  })
})

describe('Finish the day · the stamps', () => {
  it('says the same "N of M done" as the Habits card behind it', () => {
    const dialog = mount(journal())
    fireEvent.click(within(dialog).getByRole('button', { name: /: Done$/ }))
    for (let i = 0; i < 4; i++) fireEvent.click(within(dialog).getByRole('button', { name: 'Skip' }))
    // Read and Walk of Read, Walk, Water, Coffee, Energy (Sugar is an avoid
    // habit, counted only once its day is over: `dayHabitSummary`).
    expect(within(dialog).getByText('2 of 5 done')).toBeTruthy()
    expect(screen.getAllByText('2 of 5 done').length).toBe(2)
    // Read only: the tiles take no tap.
    expect(dialog.querySelector('[inert]')?.querySelector('button')).not.toBeNull()
  })
})

describe('Finish the day · a day-skipped habit', () => {
  it('the flow\'s Skip never writes habitSkips, and "N of M done" still equals the Habits card', () => {
    const d = journal()
    d.habitSkips = { read: [today] }
    const dialog = mount(d)
    for (let i = 0; i < 4; i++) fireEvent.click(within(dialog).getByRole('button', { name: 'Skip' }))
    expect(saved().habitSkips).toEqual({ read: [today] })
    // Walk of Walk, Water, Coffee, Energy: Read is skipped for the day, so not due.
    expect(within(dialog).getByText('1 of 4 done')).toBeTruthy()
    expect(screen.getAllByText('1 of 4 done').length).toBe(2)
  })
})

describe('Finish the day · one solid button in the header', () => {
  afterEach(() => vi.useRealTimers())
  const header = (hour: number, edit?: (j: JournalData) => void) => {
    const d = new Date(); d.setHours(hour, 0, 0, 0)
    vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(d)
    const j = journal()
    edit?.(j)
    localStorage.setItem('bujo:data', JSON.stringify(j))
    localStorage.setItem('bujo:onboarded', '1')
    window.history.replaceState(null, '', '/?view=today')
    render(
      <NavProvider navigate={() => {}}><CursorProvider><ConfirmProvider><JournalProvider><CaptureReceiptProvider>
        <Today tab="day" />
      </CaptureReceiptProvider></JournalProvider></ConfirmProvider></CursorProvider></NavProvider>,
    )
    // "Not now" sits beside Next up's action, in the header's action row.
    return screen.getByRole('button', { name: 'Not now' }).parentElement!
  }
  const solid = (row: HTMLElement) => [...row.querySelectorAll('[data-variant="primary"]')].map((b) => b.textContent)

  it('from 6 pm with nothing left to ask, no Finish the day and Next up stays solid', () => {
    const row = header(19, (j) => { j.settings.tracks = ['tasks']; j.memories.push({ date: today, text: 'A good walk' }) })
    expect(screen.queryByRole('button', { name: 'Finish the day' })).toBeNull()
    expect(solid(row)).toHaveLength(1)
  })

  it('before 6 pm, Next up is the solid button', () => {
    expect(solid(header(10))).toHaveLength(1)
    expect(screen.queryByRole('button', { name: 'Finish the day' })).toBeNull()
  })

  it('from 6 pm, Finish the day is the solid one and Next up is a link', () => {
    const row = header(19)
    expect(solid(row)).toEqual(['Finish the day'])
    expect(row.querySelectorAll('button.underline').length).toBe(2) // Next up and Not now
  })

  it('from 6 pm, the storage offer (Task 4) is a link too', () => {
    header(19, (j) => {
      j.settings.storageMode = 'local'
      j.settings.demoSeeded = false
      j.settings.startedOn = addDays(today, -10)
    })
    // Earlier Next ups (a due backup) come first; "Not now" walks past them.
    for (let i = 0; i < 4 && !screen.queryByRole('button', { name: 'Choose a folder' }); i++) {
      fireEvent.click(screen.getByRole('button', { name: 'Not now' }))
    }
    const offer = screen.getByRole('button', { name: 'Choose a folder' })
    expect(offer.dataset.variant).toBeUndefined()
    expect(offer.className).toContain('underline')
    expect(solid(offer.parentElement!)).toEqual(['Finish the day'])
  })
})

describe('Finish the day · when the button shows', () => {
  const at = (h: number) => { const d = new Date(); d.setHours(h, 0, 0, 0); return d }
  it('shows from 6 pm on today, any time on a past day, never on a future day', () => {
    expect(finishShows(today, at(17))).toBe(false)
    expect(finishShows(today, at(18))).toBe(true)
    expect(finishShows(addDays(today, -1), at(9))).toBe(true)
    expect(finishShows(addDays(today, 1), at(23))).toBe(false)
  })
})
