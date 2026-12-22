import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { JournalProvider } from '../store'
import { NavProvider } from '../components/shell/nav'
import { GUIDES, guidesFor } from '../lib/guides'
import { readDeepLink } from '../lib/deepLink'
import { Guides } from './Guides'

afterEach(() => { cleanup(); localStorage.clear(); window.history.replaceState(null, '', '/') })

function setup() {
  const nav = vi.fn()
  render(<NavProvider navigate={nav}><JournalProvider><Guides /></JournalProvider></NavProvider>)
  return nav
}
const tiles = () => within(screen.getByRole('list', { name: 'Guides' })).getAllByRole('button')

describe('Guides', () => {
  it('lists every guide this journal has turned on', () => {
    setup()
    // A fresh journal has both opt-in pages on (`storage.ts` defaults).
    const want = guidesFor({ cycle: true, nofap: true })
    expect(want).toHaveLength(GUIDES.length)
    expect(tiles().map((t) => t.textContent)).toEqual(want.map((g) => `${g.title}${g.blurb}`))
  })

  it('opens a guide where it lives, at its chapter, with its fold open', async () => {
    const nav = setup()
    await userEvent.click(tiles().find((t) => t.textContent?.startsWith('Pull-ups'))!)
    expect(nav).toHaveBeenCalledWith('pullups')
    expect(localStorage.getItem('bujo.ui.pullups.chapter')).toBe('form')
    expect(readDeepLink()).toMatchObject({ view: 'pullups', guide: true })
  })

  it('search narrows the shelf', async () => {
    setup()
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search' }), 'dink')
    expect(tiles().map((t) => t.textContent)).toEqual([expect.stringMatching(/^Pickleball/)])
  })

  it('"Help with this page" leads with that page', () => {
    window.history.replaceState(null, '', '/?view=guides&topic=pullups')
    setup()
    expect(tiles()[0].textContent).toMatch(/^Pull-ups/)
    expect(screen.getByRole('heading', { name: 'Help with Pull-ups' })).toBeTruthy()
  })
})
