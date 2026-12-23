import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PageHelp } from './PageHelp'
import { SectionSheet } from './SectionSheet'
import { AsPhone } from './device'
import type { SectionGates } from './sections'
import type { ViewId } from './viewChrome'

const HEADINGS = ['What it is for', 'How to use it', 'How it helps you']
const noop = () => {}
const gates: SectionGates = { cycle: true, nofap: true, focused: true }

afterEach(cleanup)

describe('PageHelp', () => {
  // The failure: a help panel that opens and cannot be shut by keyboard, or
  // that leaves focus on <body> so the next Tab starts from the page top.
  it.each<ViewId>(['today', 'nutrition'])(
    'opens on %s with all three headings, and Escape closes it back onto the button',
    async (view) => {
      render(<PageHelp view={view} onNavigate={noop} />)
      const btn = screen.getByRole('button', { name: /^How this helps/ })
      expect(btn.getAttribute('aria-haspopup')).toBe('dialog')
      await userEvent.click(btn)
      const dialog = screen.getByRole('dialog')
      for (const h of HEADINGS) expect(screen.getByRole('heading', { name: h })).toBeTruthy()
      expect(screen.getByRole('link', { name: 'Open the full guide' }).getAttribute('href')).toContain(`topic=${view}`)
      expect(dialog.contains(document.activeElement)).toBe(true)
      await userEvent.keyboard('{Escape}')
      expect(screen.queryByRole('dialog')).toBeNull()
      expect(document.activeElement).toBe(btn)
    },
  )

  it('speaks for a Today tab with Today’s entry, and draws nothing on an unguided page', () => {
    render(<><PageHelp view="today-tasks" onNavigate={noop} /><PageHelp view="kitchen-sink" onNavigate={noop} /></>)
    expect(screen.getAllByRole('button', { name: /^How this helps/ })).toHaveLength(1)
  })

  // Phone: no button anywhere on the page (it must not gain height); the help
  // is the first row of the sheet the page title opens.
  it('opens from the first row of the phone title sheet, and Escape lands back on that row', async () => {
    render(<AsPhone><SectionSheet view="nutrition" gates={gates} open onOpenChange={noop} onNavigate={noop} /></AsPhone>)
    const all = screen.getByRole('dialog', { name: 'All pages' })
    const row = within(all).getByRole('button', { name: /How this page helps/ })
    // First in the sheet: before the page grid, not one more tile in it.
    const grid = within(all).getByRole('navigation', { name: 'All pages' })
    expect(row.compareDocumentPosition(grid) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(row.getAttribute('aria-haspopup')).toBe('dialog')
    await userEvent.click(row)
    const panel = screen.getByRole('dialog', { name: 'Nutrition' })
    for (const h of HEADINGS) expect(within(panel).getByRole('heading', { name: h })).toBeTruthy()
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: 'Nutrition' })).toBeNull()
    expect(screen.getByRole('dialog', { name: 'All pages' })).toBeTruthy()
    expect(document.activeElement).toBe(row)
  })
})
