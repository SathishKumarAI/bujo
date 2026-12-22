import { afterEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { JournalProvider } from '../store'
import { NavProvider } from './shell/nav'
import { WeeklyReview } from './WeeklyReview'
import { emptyJournal } from '../lib/storage'
import { addDays, todayISO } from '../lib/date'
import { takeSortRequest } from './plan/overdue'
import type { Entry, Habit } from '../lib/types'

const today = todayISO()
const journal = () => JSON.parse(localStorage.getItem('bujo:data')!) as { entries: Entry[] }
const habit = (id: string, name: string, avoid = false) => ({ id, name, avoid, startedOn: addDays(today, -30) }) as unknown as Habit

function mount() {
  const d = emptyJournal()
  d.habits = [habit('h1', 'Read'), habit('h2', 'Exercise'), habit('h3', 'Caffeine', true)]
  d.entries = Array.from({ length: 2 }, (_, i) => ({ id: `old${i}`, text: `Old ${i}`, date: addDays(today, -20), type: 'task', status: 'open', important: false, memory: false, tags: [], createdAt: today }) as Entry)
  localStorage.setItem('bujo:data', JSON.stringify(d))
  const navigate = vi.fn()
  const onClose = vi.fn()
  render(<JournalProvider><NavProvider navigate={navigate}><WeeklyReview onClose={onClose} /></NavProvider></JournalProvider>)
  return { navigate, onClose }
}

afterEach(() => localStorage.clear())

describe('WeeklyReview, three short steps', () => {
  it('walks look back, pick one, one line, and files one #review note', async () => {
    const user = userEvent.setup()
    const { onClose } = mount()
    expect(screen.getByText('Step 1 of 3')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'How the week went' })).toBeInTheDocument()
    // A habit to avoid left at zero is a win, not a miss.
    expect(screen.getByText('Caffeine stayed at zero. That counts as a win.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByRole('heading', { name: 'Pick one thing for next week' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Caffeine' }), 'an avoid habit is not a focus').toBeNull()
    await user.click(screen.getByRole('button', { name: 'Read' }))
    expect(screen.getByRole('button', { name: 'Read' })).toHaveAttribute('aria-pressed', 'true')

    await user.click(screen.getByRole('button', { name: 'Next' }))
    await user.type(screen.getByRole('textbox', { name: 'What will you change?' }), 'Phone out of the bedroom')
    await user.click(screen.getByRole('button', { name: 'Save review' }))

    const note = journal().entries.find((e) => e.tags.includes('review'))!
    expect(note).toMatchObject({ date: today, type: 'note' })
    expect(note.text).toContain('Focus next week: Read.')
    expect(note.text).toContain('Phone out of the bedroom')
    expect(onClose).toHaveBeenCalled()
  })

  it('Back returns to the step before, keeping the pick', async () => {
    const user = userEvent.setup()
    mount()
    await user.click(screen.getByRole('button', { name: 'Next' }))
    await user.click(screen.getByRole('button', { name: 'Exercise' }))
    await user.click(screen.getByRole('button', { name: 'Next' }))
    await user.click(screen.getByRole('button', { name: 'Back' }))
    expect(screen.getByRole('button', { name: 'Exercise' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('Sort them opens Sort old tasks on Plan', async () => {
    const user = userEvent.setup()
    const { navigate } = mount()
    expect(screen.getByText(/2 old tasks are still open/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Sort them' }))
    expect(navigate).toHaveBeenCalledWith('plan')
    expect(takeSortRequest()).toBe(true)
  })
})
