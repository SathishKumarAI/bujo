import { afterEach, describe, expect, it } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import { JournalProvider } from '../store'
import { AchievementsCard } from './AchievementsCard'
import { ACHIEVEMENTS } from '../lib/achievements'
import { generateDemoData } from '../lib/demo'

/**
 * The failure this catches: an achievement's locked/earned state going back to
 * being carried by `opacity-50` and a tint alone. The padlock has always been
 * drawn, but as an unnamed `<svg>` — so the two states were announced
 * identically, and the audit that called this "styling-only" was reading the
 * rendered page correctly.
 *
 * Counting is the point. Asserting "a Locked label exists" would still pass if
 * thirteen of fourteen badges lost theirs. Since the Records review only six
 * earned badges show before "Show N more earned", so the count is taken with
 * that open: every badge is still one click away.
 */
describe('AchievementsCard lock state', () => {
  afterEach(() => localStorage.clear())

  function openAll() {
    const more = screen.queryByRole('button', { name: /^Show \d+ more earned$/ })
    if (more) act(() => more.click())
  }

  it('names every badge Locked or Unlocked, one per achievement', () => {
    localStorage.setItem('bujo:data', JSON.stringify(generateDemoData()))
    render(<JournalProvider><AchievementsCard /></JournalProvider>)
    openAll()
    const locked = screen.queryAllByLabelText('Locked')
    const unlocked = screen.queryAllByLabelText('Unlocked')
    expect(locked.length + unlocked.length).toBe(ACHIEVEMENTS.length)
  })

  it('renders the badges as lists, so the count is announced', () => {
    render(<JournalProvider><AchievementsCard /></JournalProvider>)
    openAll()
    expect(screen.getAllByRole('listitem')).toHaveLength(ACHIEVEMENTS.length)
  })

  it('shows six earned, hides the rest behind "Show N more earned", and says the count', () => {
    localStorage.setItem('bujo:data', JSON.stringify(generateDemoData()))
    render(<JournalProvider><AchievementsCard /></JournalProvider>)
    const earned = screen.getByRole('heading', { name: 'Earned' }).nextElementSibling!.querySelectorAll('li')
    expect(earned.length).toBeLessThanOrEqual(6)
    const total = Number(screen.getByText(/ of \d+ earned$/).textContent!.match(/^\d+/)![0])
    const more = screen.queryByRole('button', { name: /^Show (\d+) more earned$/ })
    expect(!!more, `${total} earned`).toBe(total > 6)
    if (more) {
      const n = Number(more.textContent!.match(/\d+/)![0])
      act(() => more.click())
      expect(screen.getByRole('heading', { name: 'Earned' }).nextElementSibling!.querySelectorAll('li').length).toBe(6 + n)
    }
  })

  it('puts Next to earn first, with a count for a badge that is a count', () => {
    // A new journal: Centurion at 0 of 100 entries.
    render(<JournalProvider><AchievementsCard /></JournalProvider>)
    const heads = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)
    expect(heads[0]).toBe('Next to earn')
    expect(screen.getByText('0 of 100 entries')).toBeTruthy()
  })
})
