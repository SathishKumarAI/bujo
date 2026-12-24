import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PageHelp } from './PageHelp'
import { PHONE_NO_ROOM } from './pageHelpRoom'
import { SectionSheet } from './SectionSheet'
import { AsPhone } from './device'
import type { SectionGates } from './sections'
import type { ViewId } from './viewChrome'

const noop = () => {}
const gates: SectionGates = { cycle: true, nofap: true, focused: true }

afterEach(cleanup)

describe('PageHelp', () => {
  // The failure: a help panel that opens and cannot be shut by keyboard, or
  // that leaves focus on <body> so the next Tab starts from the page top.
  it.each<ViewId>(['today', 'nutrition'])(
    'opens on %s in the task’s order, and Escape closes it back onto the button',
    async (view) => {
      render(<PageHelp view={view} onNavigate={noop} />)
      const btn = screen.getByRole('button', { name: /^How this works/ })
      expect(btn.getAttribute('aria-haspopup')).toBe('dialog')
      await userEvent.click(btn)
      const dialog = screen.getByRole('dialog')
      const heads = within(dialog).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)
      expect(heads).toEqual(['What this page is for', 'How to use it', 'Words on this page'])
      expect(within(dialog).getByRole('link', { name: 'Read the full guide' }).getAttribute('href')).toContain(`topic=${view}`)
      // The old fourth list is gone (Task 14 has four sections, the link last).
      expect(within(dialog).queryByRole('heading', { name: /helps/ })).toBeNull()
      expect(dialog.contains(document.activeElement)).toBe(true)
      await userEvent.keyboard('{Escape}')
      expect(screen.queryByRole('dialog')).toBeNull()
      expect(document.activeElement).toBe(btn)
    },
  )

  it('a hidden Cycle page has no help button, since its words would name the page', () => {
    const { unmount } = render(<PageHelp view="cycle" onNavigate={noop} covered />)
    expect(screen.queryByRole('button', { name: /^How this works/ })).toBeNull()
    unmount()
    render(<PageHelp view="cycle" onNavigate={noop} />)
    expect(screen.getByRole('button', { name: /^How this works/ })).toBeTruthy()
  })

  it('draws each named control in bold, without the brackets, and Close puts focus back', async () => {
    render(<PageHelp view="today" onNavigate={noop} />)
    const btn = screen.getByRole('button', { name: /^How this works/ })
    await userEvent.click(btn)
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByText('Save check-in').tagName).toBe('STRONG')
    expect(dialog.textContent).not.toMatch(/[[\]]/)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(btn)
  })

  it('never opens by itself', () => {
    render(<PageHelp view="today" onNavigate={noop} />)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  // Phone bar: the icon alone, its words said in full.
  it('draws the icon alone on a phone, named "How this works"', () => {
    render(<PageHelp view="nutrition" onNavigate={noop} iconOnly />)
    const btn = screen.getByRole('button', { name: 'How this works' })
    expect(btn.textContent).toBe('')
  })

  it('speaks for a Today tab with Today’s entry, and draws nothing on an unguided page', () => {
    render(<><PageHelp view="today-tasks" onNavigate={noop} /><PageHelp view="kitchen-sink" onNavigate={noop} /></>)
    expect(screen.getAllByRole('button', { name: /^How this works/ })).toHaveLength(1)
  })

  // The three day pages with no room in the phone bar keep #674's row; the
  // rest do not, or the help would be in two places.
  it('puts the help first in the phone title sheet only where the bar has no room', async () => {
    render(<AsPhone><SectionSheet view={PHONE_NO_ROOM[0]} gates={gates} open onOpenChange={noop} onNavigate={noop} /></AsPhone>)
    const all = screen.getByRole('dialog', { name: 'All pages' })
    const row = within(all).getByRole('button', { name: /How this works/ })
    const grid = within(all).getByRole('navigation', { name: 'All pages' })
    expect(row.compareDocumentPosition(grid) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    await userEvent.click(row)
    const panel = screen.getByRole('dialog', { name: 'Pickleball' })
    expect(within(panel).getByRole('heading', { name: 'How to use it' })).toBeTruthy()
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: 'Pickleball' })).toBeNull()
    expect(document.activeElement).toBe(row)
    cleanup()
    render(<AsPhone><SectionSheet view="nutrition" gates={gates} open onOpenChange={noop} onNavigate={noop} /></AsPhone>)
    expect(within(screen.getByRole('dialog', { name: 'All pages' })).queryByRole('button', { name: /How this works/ })).toBeNull()
  })
})
