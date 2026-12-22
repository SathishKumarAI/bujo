import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { JournalProvider } from '../store'
import { ConfirmProvider } from '../components/ConfirmDialog'
import { NavProvider } from '../components/shell/nav'
import { generateDemoData } from '../lib/demo'
import { trainingHistory } from '../lib/trainingHistory'
import { prettyDay, todayISO } from '../lib/date'
import type { JournalData } from '../lib/types'
import { History } from './History'

afterEach(() => { cleanup(); localStorage.clear(); window.history.replaceState(null, '', '/') })

const journal = () => JSON.parse(localStorage.getItem('bujo:data')!) as JournalData

function setup() {
  const demo = generateDemoData()
  localStorage.setItem('bujo:data', JSON.stringify(demo))
  const nav = vi.fn()
  render(<NavProvider navigate={nav}><ConfirmProvider><JournalProvider><History /></JournalProvider></ConfirmProvider></NavProvider>)
  return { demo, nav }
}
const list = () => screen.getByRole('list', { name: 'Training sessions, newest first' })
const rowButtons = () => within(list()).getAllByRole('button')

describe('History', () => {
  it('lists every session of every kind, newest first, once the window is all time', async () => {
    const { demo } = setup()
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'When' }), 'all')
    const want = trainingHistory(demo, 'all', 'all', todayISO())
    // Paged by twenty: open every page, then count.
    while (screen.queryByRole('button', { name: 'Show older' })) await userEvent.click(screen.getByRole('button', { name: 'Show older' }))
    expect(list().children).toHaveLength(want.length)
    // The first row is the newest session, whatever its kind.
    expect(within(list().children[0] as HTMLElement).getByText(prettyDay(want[0].date))).toBeTruthy()
  })

  it('opens a home workout in Home workout’s own editor, and the edit lands in the journal', async () => {
    setup()
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Show' }), 'home')
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'When' }), 'all')
    const first = rowButtons()[0]
    await userEvent.click(first)
    expect(first.getAttribute('aria-expanded')).toBe('true')
    const minutes = screen.getByRole('spinbutton', { name: /Minutes, optional/ })
    await userEvent.clear(minutes)
    await userEvent.type(minutes, '77')
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(journal().workouts.some((w) => w.activity === 'homeWorkout' && w.durationMin === 77)).toBe(true)
  })

  it('opens strength in Strength’s set editor and cardio in Cardio’s form', async () => {
    setup()
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'When' }), 'all')
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Show' }), 'strength')
    await userEvent.click(rowButtons()[0])
    expect(screen.getAllByRole('spinbutton', { name: /weight in/ }).length).toBeGreaterThan(0)
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Show' }), 'cardio')
    await userEvent.click(rowButtons()[0])
    expect(screen.getByText('Edit this session')).toBeTruthy()
  })

  it('opens pickleball in Pickleball’s own row and form', async () => {
    setup()
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'When' }), 'all')
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Show' }), 'pickleball')
    await userEvent.click(rowButtons()[0])
    expect(screen.getByRole('button', { name: 'Save' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Delete' })).toBeTruthy()
  })

  it('arrives filtered from ?kind=', () => {
    window.history.replaceState(null, '', '/?view=history&kind=pullups')
    setup()
    expect((screen.getByRole('combobox', { name: 'Show' }) as HTMLSelectElement).value).toBe('pullups')
  })
})
