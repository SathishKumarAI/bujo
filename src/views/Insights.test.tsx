import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import { JournalProvider } from '../store'
import { ConfirmProvider } from '../components/ConfirmDialog'
import { NavProvider } from '../components/shell/nav'
import { CursorProvider } from '../components/shell/cursor'
import { Insights } from './Insights'
import { CARDS, DOMAINS, type Domain } from '../lib/insightsFilter'
import { generateDemoData } from '../lib/demo'

/**
 * The registry and the page must hold the same cards.
 *
 * `lib/insightsFilter.ts` said in its own docstring that "a test asserts every
 * id here is rendered and every rendered id is here". **That test did not
 * exist** — the only one there checked the registry against itself. And the
 * gap it was supposed to close was already open: `TrackerVisuals` rendered
 * five habit grids from a `CollapsibleSection` with no id and no `show()`
 * gate, so the chip row could not filter it, the search could not find it, and
 * nothing counted it.
 *
 * This is the version that runs. It reads `data-card` off the rendered page,
 * so it fails when a card is dropped in a move, when one is added without a
 * registry row, and when a domain heading ends up over nothing.
 */
/* Seeded through storage, not through an effect. `replaceAll` is a fresh
   identity each render, so `useEffect(…, [replaceAll])` re-seeds forever —
   the first version of this file hung the runner rather than failing it. */
function mount(tab?: Domain) {
  localStorage.setItem('bujo:data', JSON.stringify(generateDemoData()))
  return render(
    <NavProvider navigate={() => {}}>
      <CursorProvider>
        <ConfirmProvider>
          <JournalProvider>
            <Insights tab={tab} />
          </JournalProvider>
        </ConfirmProvider>
      </CursorProvider>
    </NavProvider>,
  )
}

afterEach(() => localStorage.clear())

/** Open every group row on the tab: a card in a shut row is not in the DOM. */
function openGroups(container: HTMLElement) {
  for (const b of container.querySelectorAll<HTMLElement>('[data-domain] [aria-expanded="false"]')) act(() => b.click())
}

describe('Insights · the registry is the page', () => {
  /**
   * Each category is a header tab since the round two redesign, so "every
   * card renders" is true of the six tabs together: the UNION of what each
   * tab shows must be exactly the registry. A card in no reachable tab fails.
   */
  it('reaches every registered card through the tabs, and no unregistered one', () => {
    const seen = new Set<string>()
    for (const d of DOMAINS) {
      const { container, unmount } = mount(d)
      openGroups(container)
      for (const el of container.querySelectorAll('[data-card]')) seen.add(el.getAttribute('data-card')!)
      unmount()
      localStorage.clear()
    }
    const registered = CARDS.map((c) => c.id).sort()
    expect([...seen].sort().filter((id) => !registered.includes(id))).toEqual([])
    expect(registered.filter((id) => !seen.has(id))).toEqual([])
  })

  it('shows one category per tab, never an empty one', () => {
    for (const d of DOMAINS) {
      const { container, unmount } = mount(d)
      const groups = [...container.querySelectorAll('[data-domain]')]
      expect(groups).toHaveLength(1)
      expect(groups[0].getAttribute('data-domain')).toBe(d)
      expect(groups[0].querySelectorAll('[data-card]').length, d).toBeGreaterThan(0)
      unmount()
      localStorage.clear()
    }
  })

  it('opens on Overview: findings first, then This week and Do next, and no second search box', () => {
    const { container } = mount()
    const ids = [...container.querySelectorAll('[data-card]')].map((e) => e.getAttribute('data-card'))
    expect(ids[0]).toBe('findings')
    expect(ids).toEqual(expect.arrayContaining(['entryvolume', 'thisweek', 'donext']))
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(screen.getByRole('heading', { name: 'Do next' })).toBeTruthy()
  })

  /**
   * The four mood/recovery panels, by name: each is gated on an observation
   * floor, so a card that silently fell to its empty state on the demo
   * journal would still satisfy the union above.
   */
  it('groups Mood and sleep under three rows, only the first open', () => {
    const names = ['Mood', 'Sleep', 'What moves them']
    const { container } = mount('mood')
    const rows = [...container.querySelectorAll('[data-domain] button[aria-controls]')]
    expect(rows.map((r) => r.querySelector('span span')!.textContent)).toEqual(names)
    expect(rows.map((r) => r.getAttribute('aria-expanded'))).toEqual(names.map((_, i) => String(i === 0)))
  })

  /**
   * Sub-screen review, December 22: Habits is seven cards and Records five,
   * the answer first, no folds. Read off the page in order, because the order
   * IS the design (At a glance first; bests across the top of Records).
   */
  it('draws Habits as cards with At a glance first, the mood panel split in two, and no folds', () => {
    const { container } = mount('habits')
    const ids = [...container.querySelectorAll('[data-card]')].map((e) => e.getAttribute('data-card'))
    expect(ids).toEqual(['habitglance', 'consistency', 'streaks', 'activity', 'weekday', 'moodhabits', 'moodlimits', 'checkin'])
    expect(container.querySelectorAll('[data-domain] button[aria-controls]')).toHaveLength(0)
    const text = container.querySelector('[data-domain="habits"]')!.textContent!
    expect(text).not.toContain('Habit mood impact')
    expect(text).toContain('These go together. One does not prove the other.')
    // A limit habit is never in the per-habit consistency list.
    const each = container.querySelector('[data-card="consistency"]')!.textContent!
    for (const limit of ['Coffee', 'Caffeine', 'Sugar', 'Doomscrolling']) expect(each, limit).not.toContain(limit)
    expect(each).toMatch(/\d+%\s(Steady|Okay|Low)/)
  })

  it('draws Records with the bests across the top and no month after this one', () => {
    const { container } = mount('records')
    const ids = [...container.querySelectorAll('[data-card]')].map((e) => e.getAttribute('data-card'))
    expect(ids).toEqual(['bests', 'achievements', 'pace', 'yearsofar', 'months'])
    const now = new Date()
    const next = new Date(now.getFullYear(), now.getMonth() + 1, 1).toLocaleString('en-US', { month: 'long', year: 'numeric' })
    expect(container.querySelector('[data-card="months"]')!.textContent).not.toContain(next)
    expect(container.querySelector('[data-card="pace"]')!.textContent).toMatch(/Logged on (all )?\d+ (of \d+ )?days? so far\./)
  })

  it('renders all four mood-pattern panels with data, not with their empty states', () => {
    const { container } = mount('mood')
    openGroups(container)
    for (const id of ['moodreasons', 'moodswing', 'lapselag', 'moodrisk']) {
      expect(container.querySelector(`[data-card="${id}"]`), `${id} is not on the page`).not.toBeNull()
    }
    const text = container.querySelector('[data-domain="mood"]')!.textContent!
    expect(text).not.toContain('This needs four lapse days')
    expect(text).not.toContain('Tick what shaped a day')
    expect(text).not.toContain('this needs three weeks')
    expect(text).toMatch(/lapse days logged, mood\s*averaged/)
  })
})

describe('Insights on a phone', () => {
  // The failure: the same three figures twice, a screen apart — the top
  // strip's streak / tasks / mood are the Weekly digest's first three rows.
  // DeviceProvider decides by matchMedia, which jsdom lacks; stub a phone.
  afterEach(() => vi.unstubAllGlobals())

  it('keeps the streak on a phone, in This week', async () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: !q.includes('coarse'), media: q, addEventListener() {}, removeEventListener() {} }))
    const { DeviceProvider } = await import('../components/shell/device')
    localStorage.setItem('bujo:data', JSON.stringify(generateDemoData()))
    render(
      <DeviceProvider><NavProvider navigate={() => {}}><CursorProvider><ConfirmProvider><JournalProvider>
        <Insights />
      </JournalProvider></ConfirmProvider></CursorProvider></NavProvider></DeviceProvider>,
    )
    expect(screen.queryByText('current streak')).toBeNull()
    expect(screen.getByText('Logging streak')).toBeTruthy()
  })
})
