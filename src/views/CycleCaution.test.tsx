/**
 * THE CAUTION GATE ("Before you use this page").
 *
 * Covered here rather than by the browser gates on purpose: `a11y-axe`,
 * `space-audit` and `clipped-text` load `?demo=1`, and the demo journal seeds
 * the acceptance so those gates keep grading the page. The failure mode here
 * is STATE (an estimate drawn before the caution is accepted), not pixels.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { JournalProvider } from '../store'
import { ConfirmProvider } from '../components/ConfirmDialog'
import { NavProvider } from '../components/shell/nav'
import { CursorProvider } from '../components/shell/cursor'
import { Cycle } from './Cycle'
import { CYCLE_CAUTION, CYCLE_CAUTION_VERSION } from '../lib/cycleGuide'
import { generateDemoData } from '../lib/demo'
import { todayISO } from '../lib/date'

function mount(caution?: { version: number; on: string }) {
  const d = generateDemoData()
  d.settings.cycleCaution = caution
  localStorage.setItem('bujo:data', JSON.stringify(d))
  return render(
    <NavProvider navigate={() => {}}>
      <CursorProvider>
        <ConfirmProvider>
          <JournalProvider>
            <Cycle />
          </JournalProvider>
        </ConfirmProvider>
      </CursorProvider>
    </NavProvider>,
  )
}

afterEach(() => localStorage.clear())

/** Any wording the page uses for an estimate: a next period, a phase, a fertile day. */
const ESTIMATE = /next period|likely between|fertile|ovulat|Day \d+ of|estimate/i

describe('Cycle · the caution comes first', () => {
  it('puts focus on the caution line after I understand, first time and after a reread', async () => {
    mount(undefined)
    await userEvent.click(screen.getByRole('button', { name: 'I understand' }))
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Read the full caution' })))
    await userEvent.click(screen.getByRole('button', { name: 'Read the full caution' }))
    await userEvent.click(screen.getByRole('button', { name: 'I understand' }))
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Read the full caution' })))
  })

  it('draws only the caution, with every point, and no estimate, calendar or question', () => {
    const { container } = mount(undefined)
    expect(screen.getByRole('heading', { name: 'Before you use this page' })).toBeInTheDocument()
    for (const p of CYCLE_CAUTION) expect(screen.getByText(p.text)).toBeInTheDocument()
    expect(screen.getByText('No medical professional has checked these estimates yet.')).toBeInTheDocument()
    const text = container.textContent ?? ''
    // The caution itself says "these estimates"; nothing else may name one.
    const outside = text.replace(/No medical professional has checked these estimates yet\./, '')
    expect(outside).not.toMatch(ESTIMATE)
    expect(screen.queryByRole('grid')).toBeNull()
    expect(screen.queryByRole('group', { name: /bleeding/i })).toBeNull()
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toContain('I understand')
  })

  it('stores the text version and the day, then shows the page with the one-line caution', async () => {
    mount(undefined)
    await userEvent.click(screen.getByRole('button', { name: 'I understand' }))
    const saved = JSON.parse(localStorage.getItem('bujo:data')!)
    expect(saved.settings.cycleCaution).toEqual({ version: CYCLE_CAUTION_VERSION, on: todayISO() })
    expect(screen.queryByRole('heading', { name: 'Before you use this page' })).toBeNull()
    expect(screen.getAllByText('Estimates only.').length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Not medical advice\. Do not use as birth control\./).length).toBeGreaterThan(0)
  })

  it('does not ask again for the same version', () => {
    mount({ version: CYCLE_CAUTION_VERSION, on: '2026-01-01' })
    expect(screen.queryByRole('heading', { name: 'Before you use this page' })).toBeNull()
  })

  it('asks again when the text version changes', () => {
    mount({ version: CYCLE_CAUTION_VERSION - 1, on: '2026-01-01' })
    expect(screen.getByRole('heading', { name: 'Before you use this page' })).toBeInTheDocument()
  })

  it('opens the full caution again from the line, and keeps the first acceptance date', async () => {
    mount({ version: CYCLE_CAUTION_VERSION, on: '2026-01-01' })
    await userEvent.click(screen.getByRole('button', { name: 'Read the full caution' }))
    expect(screen.getByRole('heading', { name: 'Before you use this page' })).toHaveFocus()
    await userEvent.click(screen.getByRole('button', { name: 'I understand' }))
    expect(screen.getAllByText('Estimates only.').length).toBeGreaterThan(0)
    const saved = JSON.parse(localStorage.getItem('bujo:data')!)
    expect(saved.settings.cycleCaution.on).toBe('2026-01-01')
  })
})
