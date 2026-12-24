import { afterEach, describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { JournalProvider, useJournal } from '../../store'
import { OverdueCard } from './OverdueCard'
import { generateDemoData } from '../../lib/demo'
import { addDays, todayISO } from '../../lib/date'
import type { Entry, JournalData } from '../../lib/types'
import { taskParts } from '../../lib/insightsBodyTasks'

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
  // COD-715: a move is a move. The older copies are marked moved and threaded
  // to the first, as the tidy step does, so history and stats never read a
  // carried-forward task as one the person gave up on.
  it('moves a pile of copies to today ONCE and marks the rest moved, not dropped', async () => {
    const user = userEvent.setup()
    mount()
    const droppedBefore = taskParts(journal() as JournalData).dropped
    expect(screen.getByRole('heading', { name: 'Decide on 3 overdue tasks' })).toBeInTheDocument()
    await user.click(screen.getByRole('checkbox', { name: /Water the ferns/ }))
    await user.click(screen.getByRole('button', { name: 'Move to today' }))

    const vit = journal().entries.filter((e) => e.text === 'Water the ferns')
    const open = vit.filter((e) => e.date === today && e.status === 'open')
    expect(open, 'one copy on today, not three').toHaveLength(1)
    expect(open[0].originId).toBe('vit3')
    expect(['vit3', 'vit2', 'vit1'].map((id) => vit.find((e) => e.id === id)!.status)).toEqual(['migrated', 'migrated', 'migrated'])
    expect(['vit2', 'vit1'].map((id) => vit.find((e) => e.id === id)!.originId)).toEqual(['vit3', 'vit3'])
    expect(vit.some((e) => e.status === 'dropped')).toBe(false)
    expect(taskParts(journal() as JournalData).dropped, 'a move adds nothing to the dropped count').toBe(droppedBefore)
  })

  it('is undone in ONE step, so Undo restores the pile', async () => {
    const user = userEvent.setup()
    mount()
    const before = localStorage.getItem('bujo:data')
    await user.click(screen.getByRole('checkbox', { name: /Water the ferns/ }))
    await user.click(screen.getByRole('button', { name: 'Drop selected' }))
    expect(journal().entries.filter((e) => e.text === 'Water the ferns' && e.status === 'dropped')).toHaveLength(3)
    await user.click(screen.getByRole('button', { name: 'step back' }))
    expect(localStorage.getItem('bujo:data')).toBe(before)
  })

  // History keeps 80 steps; one step a task would have lost the first 40.
  it('moves 120 selected tasks and one Undo restores all 120 byte-identical', async () => {
    const user = userEvent.setup()
    const d = generateDemoData()
    d.entries = d.entries.filter((e) => !(e.type === 'task' && e.status === 'open' && e.date < today))
    for (let n = 0; n < 120; n++) {
      d.entries.push({ id: `t${n}`, text: `Task number ${n}`, date: addDays(today, -1 - (n % 40)), type: 'task', status: 'open', important: false, tags: [], createdAt: today } as unknown as Entry)
    }
    localStorage.setItem('bujo:data', JSON.stringify(d))
    render(<JournalProvider><OverdueCard today={today} /><Undo /></JournalProvider>)
    const before = localStorage.getItem('bujo:data')
    await user.click(screen.getByRole('checkbox', { name: 'Select all 120' }))
    await user.click(screen.getByRole('button', { name: 'Move to today' }))
    const after = journal().entries
    expect(after.filter((e) => /^t\d+$/.test(e.id) && e.status === 'migrated')).toHaveLength(120)
    expect(after.filter((e) => e.date === today && e.status === 'open' && e.text.startsWith('Task number'))).toHaveLength(120)
    await user.click(screen.getByRole('button', { name: 'step back' }))
    expect(localStorage.getItem('bujo:data')).toBe(before)
  })
})
