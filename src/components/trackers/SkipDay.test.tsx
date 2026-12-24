import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { JournalProvider, useJournal } from '../../store'
import { HabitRows } from './HabitRows'
import { GraceOffer } from './GraceOffer'
import { emptyJournal } from '../../lib/storage'
import { addDays, todayISO } from '../../lib/date'
import type { Habit, JournalData } from '../../lib/types'

// Task 7: on a missed day, "Skip this day" is on the habit tile itself, one
// press to skip and one press to undo. The proof is the journal, not the DOM.
const read: Habit = { id: 'r', name: 'Read', category: 'wellness', color: 'blue', startedOn: '2020-01-01' }
const walk: Habit = { id: 'w', name: 'Walk', category: 'movement', color: 'green', startedOn: '2020-01-01' }
const y = addDays(todayISO(), -1)
const saved = () => JSON.parse(localStorage.getItem('bujo:data')!) as JournalData

function Day({ day }: { day: string }) {
  const { data, toggleHabit, setHabitValue, toggleHabitSkip } = useJournal()
  return <HabitRows habits={data.habits} data={data} today={day} onToggle={toggleHabit} onSetValue={setHabitValue} onSkip={toggleHabitSkip} />
}

function mount(day: string, extra: Partial<JournalData> = {}) {
  localStorage.setItem('bujo:data', JSON.stringify({ ...emptyJournal(), habits: [read, walk], habitLog: { [y]: ['w'] }, ...extra }))
  return render(<JournalProvider><Day day={day} /></JournalProvider>)
}

afterEach(() => { cleanup(); localStorage.clear() })

describe('Skip this day, on the tile', () => {
  it('skips a missed day in one press and undoes it in one press', async () => {
    const user = userEvent.setup()
    mount(y)
    await user.click(screen.getByRole('button', { name: /^Skip this day, Read/ }))
    expect(saved().habitSkips?.r).toEqual([y])
    expect(screen.getByText('Skipped')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /^Undo skip, Read/ }))
    expect(saved().habitSkips?.r).toBeUndefined()
    expect(screen.getByRole('button', { name: /^Skip this day, Read/ })).toBeInTheDocument()
  })

  it('offers no skip on a done day, or today before it is over', () => {
    mount(y)
    expect(screen.queryByRole('button', { name: /^Skip this day, Walk/ })).toBeNull()
    cleanup()
    mount(todayISO())
    expect(screen.queryByRole('button', { name: /Skip this day/ })).toBeNull()
  })

  it('draws no stamp on a skipped day', () => {
    mount(y, { habitSkips: { r: [y] } })
    const tile = screen.getByRole('button', { name: /^Read .*, on / })
    expect(tile.getAttribute('data-on')).toBeNull()
    expect(tile.getAttribute('aria-pressed')).toBe('false')
  })
})

describe('the one-time Never miss twice offer', () => {
  it('turns it on for existing habits in one press, keeps quit habits out, and does not ask again', async () => {
    const user = userEvent.setup()
    const sugar: Habit = { ...read, id: 's', name: 'Sugar', avoid: true }
    localStorage.setItem('bujo:data', JSON.stringify({ ...emptyJournal(), habits: [read, walk, sugar] }))
    const { unmount } = render(<JournalProvider><GraceOffer /></JournalProvider>)
    await user.click(screen.getByRole('button', { name: 'Turn on for all' }))
    expect(saved().habits.map((h) => [h.id, !!h.grace])).toEqual([['r', true], ['w', true], ['s', false]])
    expect(localStorage.getItem('bujo.ui.habits.graceOffer')).toBe('done')
    unmount()
    // A habit with the rule off again is not asked about twice.
    localStorage.setItem('bujo:data', JSON.stringify({ ...emptyJournal(), habits: [read] }))
    render(<JournalProvider><GraceOffer /></JournalProvider>)
    expect(screen.queryByRole('button', { name: 'Turn on for all' })).toBeNull()
  })

  it('"No, thanks" changes no habit', async () => {
    const user = userEvent.setup()
    localStorage.setItem('bujo:data', JSON.stringify({ ...emptyJournal(), habits: [read] }))
    render(<JournalProvider><GraceOffer /></JournalProvider>)
    await user.click(screen.getByRole('button', { name: 'No, thanks' }))
    expect(saved().habits[0].grace).toBeUndefined()
    expect(screen.queryByRole('button', { name: 'Turn on for all' })).toBeNull()
  })
})
