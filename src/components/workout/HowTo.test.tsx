import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { JournalProvider } from '../../store'
import { NavProvider } from '../shell/nav'
import { DeviceProvider } from '../shell/device'
import { ConfirmProvider } from '../ConfirmDialog'
import { HomeWorkout } from '../../views/HomeWorkout'
import { SAFETY_LINE } from '../../lib/howTo'

/**
 * HOW TO DO IT IN WORKOUT MODE (Task 13), on Home workout's full body. The
 * failures: the card shut on the first set of a movement never logged, or
 * open on every set after; the safety line missing before the first set or
 * left on screen after it; Swap changing nothing.
 */
const media = (matches: (q: string) => boolean) => vi.stubGlobal('matchMedia', (q: string) => ({ matches: matches(q), media: q, addEventListener() {}, removeEventListener() {} }))
const wrap = (ui: ReactNode) =>
  render(<DeviceProvider><ConfirmProvider><JournalProvider><NavProvider navigate={() => {}}>{ui}</NavProvider></JournalProvider></ConfirmProvider></DeviceProvider>)
const click = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }))
const howTo = () => screen.getByRole('button', { name: 'How to do it' })

afterEach(() => { cleanup(); localStorage.clear(); vi.unstubAllGlobals() })

describe('How to do it in workout mode', () => {
  it('opens on a first set, shows the safety line, then is one line after the set', async () => {
    media(() => false)
    wrap(<HomeWorkout />)
    await click('Start full body')
    await click('Start workout')
    expect(howTo()).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText('Common mistake.')).toBeInTheDocument()
    expect(screen.getAllByText(SAFETY_LINE).length).toBeGreaterThanOrEqual(2) // the note, and the card's last line
    await click('Set done')
    await click('Skip rest')
    expect(howTo()).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByText(SAFETY_LINE)).toBeNull()
  })

  it('Swap puts the easier movement in the workout', async () => {
    media(() => false)
    wrap(<HomeWorkout />)
    await click('Start full body')
    await click('Start workout')
    expect(screen.getByRole('heading', { name: 'Push-ups', level: 2 })).toBeInTheDocument()
    await click('Swap for Knee push-ups')
    expect(screen.getByRole('heading', { name: 'Knee push-ups', level: 2 })).toBeInTheDocument()
  })
})
