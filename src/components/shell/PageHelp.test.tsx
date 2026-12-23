import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PageHelp } from './PageHelp'
import { AsPhone } from './device'
import type { ViewId } from './viewChrome'

const HEADINGS = ['What it is for', 'How to use it', 'How it helps you']
const noop = () => {}

afterEach(cleanup)

describe('PageHelp', () => {
  // The failure: a help panel that opens and cannot be shut by keyboard, or
  // that leaves focus on <body> so the next Tab starts from the page top.
  it.each<[ViewId, string]>([['today', 'desktop'], ['nutrition', 'desktop'], ['today', 'phone']])(
    'opens on %s (%s) with all three headings, and Escape closes it back onto the button',
    async (view, device) => {
      render(device === 'phone' ? <AsPhone><PageHelp view={view} onNavigate={noop} compact /></AsPhone> : <PageHelp view={view} onNavigate={noop} />)
      // The visible words come first in the name (axe 2.5.3).
      const btn = screen.getByRole('button', { name: device === 'phone' ? /^Help, how this page helps$/ : /^How this helps$/ })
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
    expect(screen.getAllByRole('button', { name: 'How this helps' })).toHaveLength(1)
  })
})
