import { afterEach, describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { JournalProvider, useJournal } from '../../store'
import { OverdueCard } from './OverdueCard'
import { generateDemoData } from '../../lib/demo'
import { addDays, todayISO } from '../../lib/date'
import type { Entry } from '../../lib/types'

const today = todayISO()
const journal = () => JSON.parse(localStorage.getItem('bujo:data')!) as { entries: Entry[] }

function Undo() {
  const { undo } = useJournal()
  return <button onClick={undo}>step back</button>
}

function mount() {
  const d = generateDemoData()
  // Three copies of one missed repeat, as a recurrence leaves them.
  d.entries = d.entries.filter((e) => !(e.type === 'task' && e.status === 'open' && e.date < today))
  for (const n of [3, 2, 1]) {
    d.entries.push({ id: `vit${n}`, text: 'Water the ferns', date: addDays(today, -n), type: 'task', status: 'open', important: false, tags: [], createdAt: addDays(today, -n) } as unknown as Entry)
  }
  localStorage.setItem('bujo:data', JSON.stringify(d))
  return render(<JournalProvider><OverdueCard today={today} /><Undo /></JournalProvider>)
}

afterEach(() => localStorage.clear())

describe('OverdueCard', () => {
  it('moves a pile of copies to today ONCE and closes the rest', async () => {
    const user = userEvent.setup()
    mount()
    expect(screen.getByRole('heading', { name: 'Decide on 3 overdue tasks' })).toBeInTheDocument()
    await user.click(screen.getByRole('checkbox', { name: /Water the ferns/ }))
    await user.click(screen.getByRole('button', { name: 'Move to today' }))

    const vit = journal().entries.filter((e) => e.text === 'Water the ferns')
    expect(vit.filter((e) => e.date === today && e.status === 'open'), 'one copy on today, not three').toHaveLength(1)
    expect(vit.find((e) => e.id === 'vit1')!.status).toBe('migrated')
    expect(['vit3', 'vit2'].map((id) => vit.find((e) => e.id === id)!.status)).toEqual(['dropped', 'dropped'])
  })

  it('is undone in as many steps as it changed, so Undo restores the pile', async () => {
    const user = userEvent.setup()
    mount()
    const before = journal().entries.length
    await user.click(screen.getByRole('checkbox', { name: /Water the ferns/ }))
    await user.click(screen.getByRole('button', { name: 'Drop selected' }))
    expect(journal().entries.filter((e) => e.text === 'Water the ferns' && e.status === 'dropped')).toHaveLength(3)
    // The toast's Undo steps back once per change; three changes here.
    for (let i = 0; i < 3; i++) await user.click(screen.getByRole('button', { name: 'step back' }))
    const after = journal().entries
    expect(after).toHaveLength(before)
    expect(after.filter((e) => e.text === 'Water the ferns' && e.status === 'open')).toHaveLength(3)
  })
})
