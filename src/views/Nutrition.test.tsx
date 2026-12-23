import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { JournalProvider } from '../store'
import { NavProvider } from '../components/shell/nav'
import { DeviceProvider } from '../components/shell/device'
import { ConfirmProvider } from '../components/ConfirmDialog'
import { generateDemoData } from '../lib/demo'
import { Nutrition } from './Nutrition'

/**
 * Nutrition, desktop: the card is named for what you came to do, and the
 * search box is the first field in it, in the MARKUP, so Tab reaches it first
 * (Day ink prompt, items 4 and 5; a stylesheet reorder moved it only on screen).
 */
afterEach(() => { cleanup(); localStorage.clear(); vi.unstubAllGlobals() })

describe('Nutrition, Add food', () => {
  it('is titled Add food, with the search before the day and Your usual', () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} }))
    localStorage.setItem('bujo:data', JSON.stringify(generateDemoData()))
    localStorage.setItem('bujo:onboarded', '1')
    render(<DeviceProvider><ConfirmProvider><JournalProvider><NavProvider navigate={() => {}}><Nutrition /></NavProvider></JournalProvider></ConfirmProvider></DeviceProvider>)
    const card = screen.getByRole('heading', { name: 'Add food' }).closest('section')!
    const search = card.querySelector('.search-field input')!
    const day = screen.getByRole('radiogroup', { name: 'Day to log' })
    const usual = screen.getByRole('heading', { name: 'Your usual' })
    expect(search.compareDocumentPosition(day) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(day.compareDocumentPosition(usual) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })
})
