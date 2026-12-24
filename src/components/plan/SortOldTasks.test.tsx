import { afterEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { JournalProvider } from '../../store'
import { SortOldTasks } from './SortOldTasks'
import { emptyJournal } from '../../lib/storage'
import { addDays, todayISO, weekDaysOf } from '../../lib/date'
import type { Entry } from '../../lib/types'

const today = todayISO()
const journal = () => JSON.parse(localStorage.getItem('bujo:data')!) as { entries: Entry[] }
const task = (id: string, text: string, ago: number, extra: Partial<Entry> = {}): Entry =>
  ({ id, text, date: addDays(today, -ago), type: 'task', status: 'open', important: false, memory: false, tags: [], createdAt: addDays(today, -ago), ...extra })

/** Three copies of a missed repeat (oldest), then one single task. */
function mount(extra: Entry[] = []) {
  const d = emptyJournal()
  d.entries = [task('f3', 'Water the ferns', 3), task('f2', 'Water the ferns', 2), task('f1', 'Water the ferns', 1), task('call', 'Call mom', 1), ...extra]
  localStorage.setItem('bujo:data', JSON.stringify(d))
  const onClose = vi.fn()
  render(<JournalProvider><SortOldTasks today={today} onClose={onClose} /></JournalProvider>)
  return { onClose, before: journal().entries }
}
const byId = (id: string) => journal().entries.find((e) => e.id === id)!
const ferns = () => journal().entries.filter((e) => e.text === 'Water the ferns')

afterEach(() => localStorage.clear())

describe('SortOldTasks, one at a time', () => {
  it('shows the oldest task first, its copies as one, and the progress', () => {
    mount()
    expect(screen.getByRole('heading', { level: 2, name: 'Water the ferns' })).toBeInTheDocument()
    expect(screen.getByText('1 of 2')).toBeInTheDocument()
    expect(screen.getByText(/3 copies, handled together/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Make it smaller' }), 'only after three moves').toBeNull()
  })

  // A move is a move (COD-715): every older copy is marked moved and threaded
  // to the first, as the tidy step does, and one open copy lands on the day.
  it.each([
    ['Do it today', today],
    ['Tomorrow', addDays(today, 1)],
    ['Next week', weekDaysOf(addDays(today, 7), 0)[0]],
  ])('%s moves the newest copy and marks the older ones moved, not dropped', async (label, to) => {
    const user = userEvent.setup()
    mount()
    await user.click(screen.getByRole('button', { name: label }))
    expect(['f3', 'f2', 'f1'].map((id) => byId(id).status)).toEqual(['migrated', 'migrated', 'migrated'])
    expect(['f2', 'f1'].map((id) => byId(id).originId)).toEqual(['f3', 'f3'])
    const moved = ferns().filter((e) => e.status === 'open')
    expect(moved).toHaveLength(1)
    expect(moved[0].date).toBe(to)
    expect(moved[0].originId).toBe('f3')
    expect(screen.getByRole('heading', { level: 2, name: 'Call mom' })).toBeInTheDocument()
    expect(screen.getByText('2 of 2')).toBeInTheDocument()
  })

  it('Pick a day moves it to the day picked', async () => {
    const user = userEvent.setup()
    mount()
    await user.click(screen.getByRole('button', { name: 'Pick a day' }))
    const field = screen.getByLabelText('Day')
    await user.clear(field)
    await user.type(field, addDays(today, 5))
    await user.click(screen.getByRole('button', { name: 'Move it' }))
    expect(ferns().find((e) => e.status === 'open')!.date).toBe(addDays(today, 5))
  })

  it('Let it go drops every copy and deletes nothing', async () => {
    const user = userEvent.setup()
    const { before } = mount()
    await user.click(screen.getByRole('button', { name: 'Let it go' }))
    expect(journal().entries).toHaveLength(before.length)
    expect(ferns().map((e) => e.status)).toEqual(['dropped', 'dropped', 'dropped'])
  })

  it('Undo puts the journal and the task back exactly', async () => {
    const user = userEvent.setup()
    const { before } = mount()
    await user.click(screen.getByRole('button', { name: 'Tomorrow' }))
    await user.click(screen.getByRole('button', { name: 'Undo' }))
    expect(journal().entries).toEqual(before)
    expect(screen.getByRole('heading', { level: 2, name: 'Water the ferns' })).toBeInTheDocument()
    expect(screen.getByText('1 of 2')).toBeInTheDocument()
  })

  it('Keep for later changes nothing and moves on', async () => {
    const user = userEvent.setup()
    const { before } = mount()
    await user.click(screen.getByRole('button', { name: 'Keep for later' }))
    expect(journal().entries).toEqual(before)
    expect(screen.getByRole('heading', { level: 2, name: 'Call mom' })).toBeInTheDocument()
  })

  it('offers Make it smaller only after three moves, and adds the first step to today', async () => {
    const user = userEvent.setup()
    // A thread moved three times: three migrated copies before the open one.
    const thread = [
      task('s0', 'Sort the photo backlog', 9, { status: 'migrated' }),
      task('s1', 'Sort the photo backlog', 8, { status: 'migrated', originId: 's0' }),
      task('s2', 'Sort the photo backlog', 7, { status: 'migrated', originId: 's0' }),
      task('s3', 'Sort the photo backlog', 6, { originId: 's0' }),
    ]
    mount(thread)
    expect(screen.getByRole('heading', { level: 2, name: 'Sort the photo backlog' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Make it smaller' }))
    await user.type(screen.getByLabelText(/A first step/), 'Pick ten photos')
    await user.click(screen.getByRole('button', { name: 'Add to today' }))
    expect(byId('s3').status).toBe('dropped')
    expect(journal().entries.find((e) => e.text === 'Pick ten photos')).toMatchObject({ date: today, type: 'task', status: 'open' })
  })

  it('ends with a done state that says what happened', async () => {
    const user = userEvent.setup()
    const { onClose } = mount()
    await user.click(screen.getByRole('button', { name: 'Do it today' }))
    await user.click(screen.getByRole('button', { name: 'Let it go' }))
    expect(screen.getByRole('heading', { level: 2, name: 'All sorted' })).toBeInTheDocument()
    expect(screen.getByText('1 for today, 1 let go.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Back to the week' }))
    expect(onClose).toHaveBeenCalled()
  })
})
