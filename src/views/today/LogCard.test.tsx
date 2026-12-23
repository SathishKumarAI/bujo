import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { JournalProvider } from '../../store'
import { ConfirmProvider } from '../../components/ConfirmDialog'
import { NavProvider } from '../../components/shell/nav'
import { emptyJournal } from '../../lib/storage'
import { todayISO } from '../../lib/date'
import type { Entry } from '../../lib/types'
import { LogCard } from './LogCard'

/**
 * The Started state on Today's task, asserted on the JOURNAL (the COD-533
 * trap): a button that redraws and writes nothing must fail here.
 */
afterEach(() => { cleanup(); localStorage.clear() })

const stored = () => (JSON.parse(localStorage.getItem('bujo:data')!) as { entries: Entry[] }).entries[0].status

function mount(status: Entry['status'], more: string[] = []) {
  const day = todayISO()
  const j = emptyJournal()
  for (const [i, text] of ['Write the report', ...more].entries()) {
    j.entries.push({ id: `t${i + 1}`, date: day, type: 'task', text, status, important: false, memory: false, tags: [], createdAt: day })
  }
  localStorage.setItem('bujo:data', JSON.stringify(j))
  localStorage.setItem('bujo:onboarded', '1')
  render(
    <NavProvider navigate={() => {}}><ConfirmProvider><JournalProvider>
      <LogCard date={day} />
    </JournalProvider></ConfirmProvider></NavProvider>,
  )
}

describe("Today's task form: Started", () => {
  it('Mark started writes started, the row says it in words, and Not started undoes it', async () => {
    mount('open')
    expect(screen.queryByText('Started')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: /Write the report/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Mark started' }))
    expect(stored()).toBe('started')
    // Words beside the checkbox, not a colour: the row stays unticked.
    expect(screen.getByText('Started')).toBeTruthy()
    expect((screen.getByRole('checkbox', { name: 'Done: Write the report' }) as HTMLInputElement).checked).toBe(false)
    // Still counted as open.
    expect(screen.getByText('1 open')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Not started' }))
    expect(stored()).toBe('open')
  })

  it('ticking a started task marks it done', async () => {
    mount('started')
    await userEvent.click(screen.getByRole('checkbox', { name: 'Done: Write the report' }))
    expect(stored()).toBe('done')
  })
})

describe("Today's task form: one at a time", () => {
  it('opening a second task shuts the first, and Delete is not a red control', async () => {
    mount('open', ['Call the bank'])
    const first = screen.getByRole('button', { name: /Write the report/ })
    const second = screen.getByRole('button', { name: /Call the bank/ })
    await userEvent.click(first)
    expect(first.getAttribute('aria-expanded')).toBe('true')
    await userEvent.click(second)
    expect(first.getAttribute('aria-expanded')).toBe('false')
    expect(second.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getAllByRole('button', { name: 'Delete' })).toHaveLength(1)
    expect(screen.getByRole('button', { name: 'Delete' }).className).not.toMatch(/danger/)
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
    const left = (JSON.parse(localStorage.getItem('bujo:data')!) as { entries: Entry[] }).entries.map((e) => e.text)
    expect(left).toEqual(['Write the report'])
  })
})
