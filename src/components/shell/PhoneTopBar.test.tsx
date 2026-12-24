import { describe, expect, it, vi, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

/**
 * The phone ☰ is the only way to Settings, Help and feedback on a phone once
 * the account menu left the bar. These are the three ways it can quietly stop
 * being one: the sheet does not open, a row does not navigate, or Escape drops
 * focus on <body> (Radix returns it to a `DialogTrigger`, and `Sheet` has none
 * — measured in the browser before `Sheet` remembered its opener).
 */
vi.mock('../../lib/supabase', () => ({
  isConfigured: () => false,
  currentUser: async () => null,
  onAuthChange: () => () => {},
  signInGoogle: async () => {},
  signOut: async () => {},
}))

const { PhoneTopBar } = await import('./PhoneTopBar')
const { JournalProvider } = await import('../../store')
const { CursorProvider } = await import('./cursor')

function mount(onNavigate = vi.fn()) {
  render(
    <JournalProvider>
      <PhoneTopBar view="fitness" gates={{ cycle: true, nofap: true, focused: true }} onNavigate={onNavigate} onQuickAdd={() => {}} />
    </JournalProvider>,
  )
  return onNavigate
}

afterEach(cleanup)

describe('PhoneTopBar menu', () => {
  it('opens a Menu sheet and a row navigates', async () => {
    const nav = mount()
    const btn = screen.getByRole('button', { name: /^Menu/ })
    expect(btn.getAttribute('aria-expanded')).toBe('false')
    await userEvent.click(btn)
    expect(screen.getByRole('dialog', { name: 'Menu' })).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Settings' }))
    expect(nav).toHaveBeenCalledWith('settings')
  })

  it('returns focus to the ☰ on Escape', async () => {
    mount()
    const btn = screen.getByRole('button', { name: /^Menu/ })
    await userEvent.click(btn)
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(btn)
  })

  it('carries one Search or add door, and no separate search, microphone or logo', () => {
    mount()
    // One door since the cadence handoff's change 3: Quick add became Search
    // or add, so exactly one button may say "search".
    expect(screen.getAllByRole('button', { name: /search/i })).toHaveLength(1)
    expect(screen.getByRole('button', { name: 'Search or add' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /relay/i })).toBeNull()
    expect(screen.queryByText('Cadence')).toBeNull()
  })
})

const { emptyJournal, STORAGE_KEY } = await import('../../lib/storage')

describe('PhoneTopBar notifications', () => {
  afterEach(() => localStorage.clear())

  // The failure: the sample-data notice existing nowhere on a phone. It left
  // the page (152px over every view) for the ☰, so the ☰ has to count it, open
  // on it, and carry the actions the strip had.
  it('counts the sample-data notice, opens on it, and Keep takes it away', async () => {
    const d = emptyJournal()
    d.settings.demoSeeded = true
    localStorage.setItem(STORAGE_KEY, JSON.stringify(d))
    mount()
    await userEvent.click(screen.getByRole('button', { name: /^Menu · \d+ notifications$/ }))
    expect(screen.getByRole('radio', { name: /^Notifications \d+$/ }).getAttribute('aria-checked')).toBe('true')
    expect(screen.getByText('You’re exploring sample data')).toBeTruthy()
    expect(screen.getByRole('button', { name: /Clear the demo/ })).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: /Keep this as mine/ }))
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).settings.demoSeeded).toBe(false)
  })

  it('keeps Settings one tab away when there is nothing new', async () => {
    mount()
    await userEvent.click(screen.getByRole('button', { name: /^Menu/ }))
    await userEvent.click(screen.getByRole('radio', { name: 'Menu' }))
    expect(screen.getByRole('button', { name: 'Settings' })).toBeTruthy()
  })
})

describe('PhoneTopBar date picker', () => {
  // Today draws the shared DayStrip pinned under this bar, so a ‹ date ›
  // stepper here was a second picker for the same day, stacked on the first.
  // A month view keeps its stepper: nothing below it picks the month.
  const at = (view: 'today' | 'monthly') => render(
    <JournalProvider><CursorProvider>
      <PhoneTopBar view={view} gates={{ cycle: true, nofap: true, focused: true }} onNavigate={() => {}} onQuickAdd={() => {}} />
    </CursorProvider></JournalProvider>,
  )

  it('shows the title, not a day stepper, on Today', () => {
    at('today')
    expect(screen.queryByRole('button', { name: 'Previous' })).toBeNull()
    expect(screen.getByRole('heading', { name: 'Today' })).toBeTruthy()
  })

  it('gives Today the same "Page ⌄" switcher as every other page, not a grid icon', () => {
    at('today')
    expect(screen.getByRole('button', { name: /^Today.*all pages$/ })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'All pages' })).toBeNull()
  })

  it('keeps the month stepper on Monthly', () => {
    at('monthly')
    expect(screen.getByRole('button', { name: 'Previous' })).toBeTruthy()
  })
})

describe('PhoneTopBar "How this works"', () => {
  const at = (view: 'fitness' | 'settings' | 'pickleball') => render(
    <JournalProvider><CursorProvider>
      <PhoneTopBar view={view} gates={{ cycle: true, nofap: true, focused: true }} onNavigate={() => {}} onQuickAdd={() => {}} />
    </CursorProvider></JournalProvider>,
  )

  // Task 14: the icon right after the page's name, in the same place on a
  // page with a section (the name is a button) and one without (Settings).
  it.each(['fitness', 'settings'] as const)('puts the icon right after the page name on %s', (view) => {
    at(view)
    const help = screen.getByRole('button', { name: 'How this works' })
    const name = screen.getByRole('heading', { level: 1 })
    expect(name.compareDocumentPosition(help) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(help.className).toContain('size-11')
  })

  it('leaves it out of the bar on a page with no room (PHONE_NO_ROOM)', () => {
    at('pickleball')
    expect(screen.queryByRole('button', { name: 'How this works' })).toBeNull()
  })
})
