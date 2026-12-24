import { afterEach, describe, expect, it } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import type { ReactNode } from 'react'
import { JournalProvider } from '../store'
import { ConfirmProvider } from '../components/ConfirmDialog'
import { NavProvider } from '../components/shell/nav'
import { CursorProvider } from '../components/shell/cursor'
import { Challenges } from './Challenges'
import { Goals } from './Goals'
import { emptyJournal } from '../lib/storage'
import { addDays, todayISO } from '../lib/date'

/**
 * Task 10 · Challenges and Goals must never disagree about one challenge.
 *
 * The reported case: ten days in, two missed, today open. The page said
 * "day 10 of 75" and Goals said "7 of 75". Both now read `daysCounted`, and
 * the person's "When I miss a day" setting decides it: 2 when a miss starts
 * again at day 1, 7 when the days done keep counting.
 */
function journal(strict: boolean) {
  const today = todayISO()
  const start = addDays(today, -9)
  const j = emptyJournal()
  j.challenges = [{ id: 'h75', name: 'Hard', durationDays: 75, startDate: start, rules: ['a', 'b'], strict }]
  const log: Record<string, number[]> = {}
  for (const i of [0, 1, 3, 4, 5, 7, 8]) log[addDays(start, i)] = [0, 1]
  j.challengeLog = { h75: log }
  return j
}

function mount(strict: boolean, view: ReactNode) {
  localStorage.setItem('bujo:data', JSON.stringify(journal(strict)))
  return render(
    <NavProvider navigate={() => {}}>
      <CursorProvider>
        <ConfirmProvider>
          <JournalProvider>{view}</JournalProvider>
        </ConfirmProvider>
      </CursorProvider>
    </NavProvider>,
  )
}

/** "Hard: 2 of 75 days." on Challenges, "2 of 75" on Goals. */
function challengesCount(strict: boolean): number {
  mount(strict, <Challenges />)
  const n = Number(/Hard: (\d+) of 75 days/.exec(document.body.textContent ?? '')?.[1])
  cleanup()
  return n
}
function goalsCount(strict: boolean): number {
  mount(strict, <Goals />)
  const row = screen.getByText('Hard').closest('button')!
  const n = Number(/(\d+) of 75/.exec(row.textContent ?? '')?.[1])
  cleanup()
  return n
}

afterEach(() => localStorage.clear())

describe('Challenges and Goals show the same count', () => {
  it.each([
    [true, 2],
    [false, 7],
  ])('strict=%s: both pages say %i of 75', (strict, expected) => {
    expect(challengesCount(strict)).toBe(expected)
    expect(goalsCount(strict)).toBe(expected)
  })

  it('the setting is on the page, with the 75 Hard hint', () => {
    mount(true, <Challenges />)
    expect(screen.getByText('When I miss a day')).toBeInTheDocument()
    // jsdom's name joins the painted and the screen-reader words without the
    // space a browser keeps, so match the words and read the text.
    const restart = screen.getByRole('radio', { name: /^Start again/ })
    expect(restart).toHaveAttribute('aria-checked', 'true')
    expect(restart.textContent).toBe('Start again at day 1')
    expect(screen.getByText(/the 75 Hard rule/)).toBeInTheDocument()
  })
})
