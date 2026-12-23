import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor, configure } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { JournalProvider } from '../../store'
import { NavProvider } from '../shell/nav'
import { DeviceProvider } from '../shell/device'
import { ConfirmProvider } from '../ConfirmDialog'
import { STORAGE_KEY } from '../../lib/storage'
import { addDays, todayISO } from '../../lib/date'
import { Program } from '../../views/Program'
import { Pullups } from '../../views/Pullups'
import { HomeWorkout } from '../../views/HomeWorkout'
import { WORKOUT_KEY } from './resume'

/**
 * WORKOUT MODE ON PULL-UPS AND HOME WORKOUT, AND RESUME. The failures each
 * test catches: a day logged in the mode storing something other than what
 * the page's own Log stores; a countdown on a program that prescribes no
 * rest; a closed app losing the workout, or offering yesterday's; Finish or
 * Leave leaving it behind; and Add 30 seconds forgetting the longer rest.
 * Asserted on the journal in storage (COD-533).
 */
const media = (matches: (q: string) => boolean) => vi.stubGlobal('matchMedia', (q: string) => ({ matches: matches(q), media: q, addEventListener() {}, removeEventListener() {} }))
const phone = () => media((q) => !q.includes('coarse'))
const desktop = () => media(() => false)
const wrap = (ui: ReactNode) =>
  render(<DeviceProvider><ConfirmProvider><JournalProvider><NavProvider navigate={() => {}}>{ui}</NavProvider></JournalProvider></ConfirmProvider></DeviceProvider>)
const journal = () => JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')
const click = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }))
const withoutId = (w: Record<string, unknown>) => { const c = { ...w }; delete c.id; return c }
/** Set done until every set is done, skipping each rest. Returns the sets done. */
async function doEverySet() {
  let n = 0
  while (screen.queryByRole('button', { name: 'Set done' })) {
    await click('Set done')
    n++
    if (screen.queryByRole('button', { name: 'Skip rest' })) await click('Skip rest')
  }
  return n
}

afterEach(() => { cleanup(); localStorage.clear(); vi.unstubAllGlobals(); vi.useRealTimers() })

// The lazy-loaded buttons can take more than Testing Library's 1s to appear
// on a busy machine, so its find* calls wait up to 5s here.
configure({ asyncUtilTimeout: 5_000 })

// 20s, not vitest's 5s: each test mounts a whole page and walks a workout,
// and on a busy machine (several suites at once) they timed out while
// passing alone, 61 of 61. The assertions are unchanged.
describe('Pull-ups in workout mode', { timeout: 20_000 }, () => {
  it('stores exactly the day that the phone Log day stores, and offers a clock rather than a rest', async () => {
    // The page's own way: every set ticked, the max written, Log day.
    phone()
    wrap(<Pullups />)
    await click('Tick every set')
    await userEvent.click(screen.getAllByRole('button', { name: /^Max effort/i })[0])
    await userEvent.type(screen.getByLabelText('Pull-up assessment, what you did'), '3')
    await userEvent.keyboard('{Escape}')
    await click(/^Log day 1/)
    await waitFor(() => expect(journal().workouts ?? []).toHaveLength(1))
    const page = journal()
    cleanup()
    localStorage.clear()

    // Workout mode, on a desktop: the max typed, every set done.
    desktop()
    wrap(<Pullups />)
    await click('Start workout')
    expect(screen.getByRole('heading', { name: 'Pull-up assessment' })).toBeTruthy()
    await userEvent.type(screen.getByRole('spinbutton', { name: 'Reps' }), '3')
    await click('Set done')
    // Starting From Zero gives no rest: no countdown, a clock by hand.
    expect(screen.queryByRole('timer')).toBeNull()
    expect(screen.getByText(/gives no rest time/)).toBeTruthy()
    await click('Start rest timer')
    expect(screen.getByRole('timer')).toBeTruthy()
    expect(await doEverySet()).toBe(14)
    await click('Finish workout')
    await click('Save workout')
    await waitFor(() => expect(journal().workouts ?? []).toHaveLength(1))
    const mode = journal()
    expect(withoutId(mode.workouts[0])).toEqual(withoutId(page.workouts[0]))
    expect(page.workouts[0].sets).toEqual(['Pull-up 1x3 @ 0kg'])
    expect(mode.settings.programDone).toEqual(page.settings.programDone)
    expect(mode.settings.programActuals).toEqual(page.settings.programActuals)
    expect(localStorage.getItem(WORKOUT_KEY)).toBeNull()
  })
})

describe('Home workout in workout mode', { timeout: 20_000 }, () => {
  it('stores exactly the session that Log workout stores', async () => {
    desktop()
    wrap(<HomeWorkout />)
    await click('Start full body')
    // Log workout is a lazy button; a click on its stand-in can land while
    // the real one swaps in, so wait for the real one (`ui/stateful.tsx`).
    await waitFor(() => expect(screen.getByRole('button', { name: 'Log workout' }).dataset.state).toBe('idle'))
    await click('Log workout')
    await waitFor(() => expect(journal().workouts ?? []).toHaveLength(1))
    const page = withoutId(journal().workouts[0])
    cleanup()
    localStorage.clear()

    wrap(<HomeWorkout />)
    await click('Start full body')
    await click('Start workout')
    // A set is one tap: the page stores the plan, not per-set numbers.
    expect(screen.queryByRole('spinbutton')).toBeNull()
    await doEverySet()
    await click('Finish workout')
    await click('Save workout')
    await waitFor(() => expect(journal().workouts ?? []).toHaveLength(1))
    expect(withoutId(journal().workouts[0])).toEqual(page)
  })
})

describe('Resume workout', { timeout: 20_000 }, () => {
  it('comes back after the app closes, today only, with its set and its rest; Leave clears it', async () => {
    // Stop the clock: the rest shows end minus Date.now, and a real tick
    // before the read showed one second less on CI (COD-710). Only Date is
    // fake, so userEvent's own timers still run.
    vi.useFakeTimers({ toFake: ['Date'] })
    desktop()
    wrap(<Program />)
    expect(screen.queryByRole('button', { name: 'Resume workout' })).toBeNull()
    await click('Start workout')
    await click('Set done')
    expect(screen.getByRole('timer').textContent).toBe('0:30')
    cleanup() // the app closes

    wrap(<Program />)
    await click('Resume workout')
    expect(screen.getByRole('heading', { name: 'Machine chest press' })).toBeTruthy()
    // The rest kept its deadline rather than starting again.
    expect(screen.getByRole('timer').textContent).toMatch(/^0:(2\d|30)$/)
    await click('Skip rest')
    expect(screen.getByText('Set 2 of 3, aim for 12 reps')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Leave workout' }))
    expect(localStorage.getItem(WORKOUT_KEY)).toBeNull()
    expect(screen.queryByRole('button', { name: 'Resume workout' })).toBeNull()
    // Leave saved the one set, as Program's Leave does.
    await waitFor(() => expect(journal().workouts ?? []).toHaveLength(1))
  })

  it('does not offer yesterday’s workout', async () => {
    desktop()
    wrap(<Program />)
    await click('Start workout')
    await click('Set done')
    cleanup()
    const saved = JSON.parse(localStorage.getItem(WORKOUT_KEY)!)
    localStorage.setItem(WORKOUT_KEY, JSON.stringify({ ...saved, day: addDays(todayISO(), -1) }))
    wrap(<Program />)
    expect(screen.queryByRole('button', { name: 'Resume workout' })).toBeNull()
  })
})

describe('Add 30 seconds', { timeout: 20_000 }, () => {
  it('remembers the longer rest for that exercise, as Strength’s +30s does', async () => {
    // Stop the clock: the rest shows end minus Date.now, and a real tick
    // before the read showed one second less on CI (COD-710). Only Date is
    // fake, so userEvent's own timers still run.
    vi.useFakeTimers({ toFake: ['Date'] })
    desktop()
    wrap(<Program />)
    await click('Start workout')
    await click('Set done')
    await click('Add 30 seconds')
    expect(journal().settings.restByExercise).toEqual({ 'machine chest press': 60 })
    await click('Skip rest')
    await click('Set done')
    expect(screen.getByRole('timer').textContent).toBe('1:00')
  })
})
