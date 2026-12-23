import { afterEach, describe, expect, it, vi } from 'vitest'
import { render, screen, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { JournalProvider } from '../../store'
import { ConfirmProvider } from '../ConfirmDialog'
import { People } from './People'

// Capture the toasts, so the test can press the Undo a person would.
const toasts: { message: string; action?: { onClick: () => void } }[] = []
vi.mock('sonner', () => ({
  toast: Object.assign(
    (message: string, opts?: { action?: { onClick: () => void } }) => { toasts.push({ message, action: opts?.action }); return 1 },
    { success: () => 1, error: () => 1, info: () => 1, promise: () => 1, dismiss: () => {} },
  ),
}))

type Saved = { friends?: Record<string, unknown>[]; birthdays: Record<string, unknown>[] }
const journal = () => JSON.parse(localStorage.getItem('bujo:data')!) as Saved
const strip = (r: Record<string, unknown>) => Object.fromEntries(Object.entries(r).filter(([k]) => k !== 'id' && k !== 'createdAt'))

function mount() {
  return render(<JournalProvider><ConfirmProvider><People /></ConfirmProvider></JournalProvider>)
}

afterEach(() => { localStorage.clear(); toasts.length = 0 })

describe('People: one Add a person form', () => {
  it('writes the friend record and the birthday record the two old forms wrote', async () => {
    const user = userEvent.setup()
    mount()
    await user.type(screen.getByLabelText('Name'), '  Asha ')
    await user.selectOptions(screen.getByLabelText(/Birthday month/), 'March')
    const day = screen.getByLabelText('Day')
    await user.clear(day)
    await user.type(day, '7')
    await user.type(screen.getByLabelText(/Notes/), 'Met at the climbing gym')
    await user.click(screen.getByRole('button', { name: 'Add person' }))

    const j = journal()
    // Old "Add friend": addFriend({ name, github, birthday, ...enrich }); notes is an existing Friend field.
    expect(j.friends!.map(strip)).toEqual([{ name: 'Asha', birthday: '03-07', notes: 'Met at the climbing gym' }])
    // Old "Add birthday": addBirthday({ name, month, day }).
    expect(j.birthdays.map(strip)).toEqual([{ name: 'Asha', month: 3, day: 7 }])
    // The pair is drawn once in Birthdays, as the friend's.
    expect(screen.getAllByText('Asha')).toHaveLength(2) // the friend row and one birthday row
  })

  it('with no birthday writes only the friend record', async () => {
    const user = userEvent.setup()
    mount()
    await user.type(screen.getByLabelText('Name'), 'Ravi')
    await user.click(screen.getByRole('button', { name: 'Add person' }))
    const j = journal()
    expect(j.friends!.map(strip)).toEqual([{ name: 'Ravi' }])
    expect(j.birthdays).toEqual([])
  })

  it('Undo on add and on delete restores the journal byte-identical', async () => {
    const user = userEvent.setup()
    mount()
    await user.type(screen.getByLabelText('Name'), 'Asha') // flush the first save
    const empty = journal()
    await user.selectOptions(screen.getByLabelText(/Birthday month/), 'March')
    await user.click(screen.getByRole('button', { name: 'Add person' }))
    expect(toasts.at(-1)?.message).toBe('Asha added')
    act(() => toasts.at(-1)!.action!.onClick())
    expect({ f: journal().friends, b: journal().birthdays }).toEqual({ f: empty.friends, b: empty.birthdays })

    await user.type(screen.getByLabelText('Name'), 'Asha')
    await user.selectOptions(screen.getByLabelText(/Birthday month/), 'March')
    await user.click(screen.getByRole('button', { name: 'Add person' }))
    const added = localStorage.getItem('bujo:data')
    await user.click(screen.getByRole('button', { name: 'Delete Asha' }))
    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    expect(journal().friends).toEqual([])
    expect(journal().birthdays, 'the paired birthday goes with them').toEqual([])
    act(() => toasts.at(-1)!.action!.onClick())
    expect(localStorage.getItem('bujo:data')).toBe(added)
  })
})
