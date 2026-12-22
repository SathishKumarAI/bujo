import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { JournalProvider, useJournal } from '../store'
import { NavProvider } from './shell/nav'
import { CaptureBar } from './CaptureBar'
import { CaptureReceiptProvider } from './CaptureReceipt'
import { EntryRow } from './EntryRow'
import { Stepper } from './fields/Stepper'

function Entries() {
  const { data } = useJournal()
  return <ul>{data.entries.map((e) => <EntryRow key={e.id} entry={e} />)}</ul>
}

describe('EntryRow, delete lives inside the opened line', () => {
  // The failure: a trash icon on the row, one stray tap from losing a line.
  it('has no Delete until the line is opened, then deletes it', async () => {
    const user = userEvent.setup()
    render(
      <JournalProvider>
        <NavProvider navigate={() => {}}>
          <CaptureReceiptProvider>
            <CaptureBar date="2026-06-10" />
            <Entries />
          </CaptureReceiptProvider>
        </NavProvider>
      </JournalProvider>,
    )
    await user.type(screen.getByLabelText('Smart capture'), 'n buy oat milk')
    await user.click(screen.getByRole('button', { name: 'Add' }))
    expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull()

    const line = screen.getAllByRole('button', { name: /buy oat milk/ }).find((b) => b.hasAttribute('aria-expanded'))!
    await user.click(line)
    expect(line.getAttribute('aria-expanded')).toBe('true')
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    expect(screen.queryAllByRole('button', { name: /buy oat milk/ }).filter((b) => b.hasAttribute('aria-expanded'))).toHaveLength(0)
  })
})

describe('Stepper from a keyboard', () => {
  // The failure: ± listened to pointer events only, so Enter did nothing.
  it('steps on Enter, not only on a press', async () => {
    const user = userEvent.setup()
    let v: number | undefined = 7
    const { rerender } = render(<Stepper value={v} onChange={(n) => { v = n }} aria-label="Hours slept" />)
    screen.getByRole('button', { name: 'Increase Hours slept' }).focus()
    await user.keyboard('{Enter}')
    rerender(<Stepper value={v} onChange={(n) => { v = n }} aria-label="Hours slept" />)
    expect(v).toBe(8)
  })
})
