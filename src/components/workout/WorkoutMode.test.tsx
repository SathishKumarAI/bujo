import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, screen, waitFor, configure } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { JournalProvider } from '../../store'
import { NavProvider } from '../shell/nav'
import { DeviceProvider } from '../shell/device'
import { ConfirmProvider } from '../ConfirmDialog'
import { STORAGE_KEY } from '../../lib/storage'
import { todayISO } from '../../lib/date'
import { HYPERTROPHY_PROGRAM, exerciseKey } from '../../lib/programs'
import { loadRoutine, seedRoutine } from '../../test/gymRoutine'
import { Gym } from '../../views/Gym'
import { Program } from '../../views/Program'
import { programSession } from '../program/phone/programLog'
import { newSetRow } from '../gym/setRow'

// Capture the Undo toasts, without mounting a Toaster (store.undo.test.tsx).
const toasts: { message: string; action?: { label: string; onClick: () => void } }[] = []
vi.mock('sonner', () => ({
  toast: Object.assign(
    (message: string, opts?: { action?: { label: string; onClick: () => void } }) => { toasts.push({ message, action: opts?.action }); return 1 },
    { success: () => 1, error: () => 1, info: () => 1, promise: () => 1 },
  ),
}))

/**
 * WORKOUT MODE stores what the page stores. The failures each test catches:
 * a set logged in the mode saving a different session from the page's own
 * buttons, a rest that does not follow the program's rule, and an Undo that
 * leaves the stored tick behind. Asserted on the journal in storage (COD-533).
 */
const desktop = () => vi.stubGlobal('matchMedia', (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} }))
const wrap = (ui: ReactNode) =>
  render(<DeviceProvider><ConfirmProvider><JournalProvider><NavProvider navigate={() => {}}>{ui}</NavProvider></JournalProvider></ConfirmProvider></DeviceProvider>)
const journal = () => JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')
const click = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }))
const withoutId = (w: Record<string, unknown>) => { const c = { ...w }; delete c.id; return c }

afterEach(() => { cleanup(); localStorage.clear(); vi.unstubAllGlobals(); vi.useRealTimers(); toasts.length = 0 })

// The lazy-loaded buttons can take more than Testing Library's 1s to appear
// on a busy machine, so its find* calls wait up to 5s here.
configure({ asyncUtilTimeout: 5_000 })

// 20s, not vitest's 5s: each test mounts a whole page and walks a workout,
// and on a busy machine (several suites at once) they timed out while
// passing alone, 61 of 61. The assertions are unchanged.
describe('Strength in workout mode', { timeout: 20_000 }, () => {
  it('stores exactly the session that Save set and Finish session store', async () => {
    desktop()
    // The page's own way.
    seedRoutine(['Deadlift'])
    wrap(<Gym />)
    await loadRoutine('desktop')
    await click('Increase Pounds')
    await click('Increase Reps')
    await click('Save set')
    await click('Finish session')
    await waitFor(() => expect(journal().workouts ?? []).toHaveLength(1))
    const page = withoutId(journal().workouts[0])
    cleanup()
    localStorage.clear()

    // Workout mode, same lift, same numbers.
    seedRoutine(['Deadlift'])
    wrap(<Gym />)
    await loadRoutine('desktop')
    await click('Start workout')
    expect(screen.getByRole('heading', { name: 'Deadlift' })).toBeTruthy()
    await click('Increase Pounds')
    await click('Increase Reps')
    await click('Set done')
    await click('Finish workout')
    await click('Save workout')
    await waitFor(() => expect(journal().workouts ?? []).toHaveLength(1))
    expect(withoutId(journal().workouts[0])).toEqual(page)
    expect(page.setRows).toEqual([expect.objectContaining({ exercise: 'Deadlift', weight: 5, reps: 1 })])
  })
})

describe('Program in workout mode', { timeout: 20_000 }, () => {
  const day = HYPERTROPHY_PROGRAM.weeks[0].days[0]
  const key = exerciseKey('hyper12', 1, 1, 0)

  it('rests by the rep rule, ticks the lift on its last set, undoes, and saves what the phone Log saves', async () => {
    desktop()
    wrap(<Program />)
    await click('Start workout')
    expect(screen.getByRole('heading', { name: 'Machine chest press' })).toBeTruthy()
    expect(screen.getByText('Set 1 of 3, aim for 12 reps')).toBeTruthy()

    // 12 reps (the plan's target) rest 30 seconds, by the program's rule.
    await click('Increase Pounds')
    await click('Set done')
    expect(screen.getByRole('timer').textContent).toBe('0:30')
    expect(screen.getByText('You did 12 reps, so rest 30 seconds')).toBeTruthy()
    expect(journal().settings.programDone ?? []).not.toContain(key)

    await click('Skip rest')
    await click('Set done')
    await click('Skip rest')
    await click('Set done')
    // The third of three sets ticks the lift, as Log set does on the page.
    expect(journal().settings.programDone).toContain(key)

    // Undo the last set: the tick goes, and the set is back on screen.
    expect(toasts.at(-1)?.message).toBe('Set saved')
    act(() => toasts.at(-1)!.action!.onClick())
    expect(journal().settings.programDone).not.toContain(key)
    expect(screen.getByText('Set 3 of 3, aim for 12 reps')).toBeTruthy()

    await click('Set done')
    expect(journal().settings.programDone).toContain(key)
    await click('Finish workout')
    await click('Save workout')
    await waitFor(() => expect(journal().workouts ?? []).toHaveLength(1))

    const sets = Array.from({ length: 3 }, () => newSetRow({ exercise: 'Machine chest press', weight: '5', reps: '12', kind: 'working' }))
    const expected = programSession({ p: HYPERTROPHY_PROGRAM, unit: 'Block', week: 1, cur: day }, sets, { unit: 'lb', settings: {}, date: todayISO() })!
    expect(withoutId(journal().workouts[0])).toEqual(expected.workout)
    expect(journal().settings.programActuals[key]).toBe(expected.results[0].actual)
  })

  it('a rep count of 9 rests two minutes, and 5 rests three', async () => {
    // Stop the clock: the countdown reads Date.now, and a real tick between
    // Set done and the read showed 1:59 on CI (COD-710). Only Date is fake,
    // so userEvent's own timers still run.
    vi.useFakeTimers({ toFake: ['Date'] })
    desktop()
    wrap(<Program />)
    await click('Start workout')
    for (const [n, clock] of [[9, '2:00'], [5, '3:00']] as const) {
      const reps = screen.getByRole('spinbutton', { name: 'Reps' })
      await userEvent.clear(reps)
      await userEvent.type(reps, String(n))
      await click('Set done')
      expect(screen.getByRole('timer').textContent).toBe(clock)
      await click('Skip rest')
    }
  })
})
