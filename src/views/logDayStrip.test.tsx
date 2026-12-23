import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { JournalProvider } from '../store'
import { NavProvider } from '../components/shell/nav'
import { DeviceProvider } from '../components/shell/device'
import { ConfirmProvider } from '../components/ConfirmDialog'
import { STORAGE_KEY } from '../lib/storage'
import { addDays, todayISO } from '../lib/date'
import { Pickleball } from './Pickleball'
import { Fitness } from './Fitness'
import { Gym } from './Gym'
import { loadRoutine, seedRoutine } from '../test/gymRoutine'

/**
 * THE LOG WRITES TO THE DAY THE STRIP SHOWS — on every session page, both
 * devices. The failure each test catches: the shared `DayStrip` drawn beside a
 * form that still files the record under its own (old) date, or the page's old
 * date control left in place as a second picker for the same day.
 *
 * The day picked is YESTERDAY, never today: the draft already holds today, so
 * a strip that wrote nothing would still pass a today assertion. Asserted on
 * the journal in storage, not on a field (CLAUDE.md, COD-533).
 */
const media = (matches: (q: string) => boolean) => vi.stubGlobal('matchMedia', (q: string) => ({ matches: matches(q), media: q, addEventListener() {}, removeEventListener() {} }))
const phone = () => media((q) => !q.includes('coarse'))
const desktop = () => media(() => false)
const wrap = (ui: ReactNode) =>
  render(<DeviceProvider><ConfirmProvider><JournalProvider><NavProvider navigate={() => {}}>{ui}</NavProvider></JournalProvider></ConfirmProvider></DeviceProvider>)
const journal = () => JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')
const yesterday = () => addDays(todayISO(), -1)

/** Picks yesterday in the strip: a trailing strip ends on today, so it is the
 *  sixth of seven chips. */
async function pickYesterday() {
  const radios = within(screen.getByRole('radiogroup', { name: 'Day to log' })).getAllByRole('radio')
  expect(radios).toHaveLength(7)
  await userEvent.click(radios[5])
  expect(radios[5].getAttribute('aria-checked')).toBe('true')
}

/** jsdom's 0px shell is the stacked layout, where the act starts shut. */
async function openAct(name: RegExp) {
  await userEvent.click(screen.getAllByRole('button', { expanded: false }).find((b) => name.test(b.textContent ?? ''))!)
}

afterEach(() => { cleanup(); localStorage.clear(); vi.unstubAllGlobals() })

describe('Pickleball logs on the strip’s day', () => {
  it('phone: no date pill, and the session lands on the picked day', async () => {
    phone()
    wrap(<Pickleball />)
    expect(screen.queryByLabelText(/^Date/)).toBeNull()
    await pickYesterday()
    await userEvent.click(screen.getByRole('button', { name: 'One more game won' }))
    await userEvent.click(screen.getByRole('button', { name: /Log session/ }))
    await waitFor(() => expect(journal().pickleball ?? []).toHaveLength(1))
    expect(journal().pickleball[0].date).toBe(yesterday())
  })

  it('desktop: no Today/Yesterday chips, and the session lands on the picked day', async () => {
    desktop()
    wrap(<Pickleball />)
    // Day ink prompt, item 2: the day, partner and notes are on the page, no link.
    expect(screen.queryByRole('button', { name: /^Add partner, place or notes/ })).toBeNull()
    expect(screen.getByLabelText('Notes')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Yesterday' })).toBeNull()
    expect(screen.queryByLabelText('Another date')).toBeNull()
    await pickYesterday()
    await userEvent.click(screen.getByRole('button', { name: 'Increase Games won' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save session' }))
    await waitFor(() => expect(journal().pickleball ?? []).toHaveLength(1))
    expect(journal().pickleball[0].date).toBe(yesterday())
  })
})

describe('Fitness logs on the strip’s day', () => {
  // The phone's activity row scrolls the chosen tile into view; jsdom has no
  // `Element.scrollTo`.
  beforeEach(() => { Element.prototype.scrollTo = () => {} })

  it('phone: no date pill, and the workout lands on the picked day', async () => {
    phone()
    wrap(<Fitness />)
    expect(screen.queryByLabelText(/^Date/)).toBeNull()
    await pickYesterday()
    await userEvent.click(screen.getByRole('button', { name: 'More minutes' }))
    await userEvent.click(screen.getByRole('button', { name: /^Log / }))
    await waitFor(() => expect(journal().workouts ?? []).toHaveLength(1))
    expect(journal().workouts[0].date).toBe(yesterday())
  })

  it('desktop: no Date field, and the workout lands on the picked day', async () => {
    desktop()
    wrap(<Fitness />)
    await openAct(/effort or notes$/)
    expect(screen.queryByLabelText('Date')).toBeNull()
    await pickYesterday()
    await userEvent.click(screen.getByRole('button', { name: 'Increase Minutes' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save session' }))
    await waitFor(() => expect(journal().workouts ?? []).toHaveLength(1))
    expect(journal().workouts[0].date).toBe(yesterday())
  })
})

describe('Strength logs on the strip’s day', () => {
  // One lift, loaded from a saved routine, so the logger has a row to fill.
  beforeEach(() => seedRoutine(['Deadlift']))

  it('phone: no date pill, and the session lands on the picked day', async () => {
    phone()
    wrap(<Gym />)
    await loadRoutine('phone')
    expect(screen.queryByLabelText(/^Date/)).toBeNull()
    await pickYesterday()
    await userEvent.type(screen.getByLabelText(/Deadlift set 1 weight/), '100')
    await userEvent.type(screen.getByLabelText('Deadlift set 1 reps'), '5')
    await userEvent.click(screen.getByRole('button', { name: /Finish workout/ }))
    await waitFor(() => expect(journal().workouts ?? []).toHaveLength(1))
    expect(journal().workouts[0].date).toBe(yesterday())
  })

  it('desktop: no Today/Yesterday chips, and the session lands on the picked day', async () => {
    desktop()
    wrap(<Gym />)
    await loadRoutine('desktop')
    await openAct(/All sets, warm-ups and the day/)
    expect(screen.queryByRole('button', { name: 'Yesterday' })).toBeNull()
    expect(screen.queryByLabelText('Another date')).toBeNull()
    await pickYesterday()
    // The loaded lift is already chosen in "Log a set".
    await userEvent.click(screen.getByRole('button', { name: 'Increase Pounds' }))
    await userEvent.click(screen.getByRole('button', { name: 'Increase Reps' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save set' }))
    await userEvent.click(screen.getByRole('button', { name: 'Finish session' }))
    await waitFor(() => expect(journal().workouts ?? []).toHaveLength(1))
    expect(journal().workouts[0].date).toBe(yesterday())
  })
})
