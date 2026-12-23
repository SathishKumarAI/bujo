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

  it('lists the other logs read only, each row opening its own page on the record', async () => {
    const { demo, nav } = setup()
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'When' }), 'all')
    const before = localStorage.getItem('bujo:data')

    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Show' }), 'nutrition')
    const nutrition = within(screen.getByRole('list', { name: 'Nutrition entries, newest first' })).getAllByRole('button')
    const day = trainingHistory(demo, 'nutrition', 'all', todayISO())[0].date
    await userEvent.click(nutrition[0])
    expect(nav).toHaveBeenLastCalledWith('nutrition')
    expect(new URLSearchParams(window.location.search).get('on')).toBe(day)

    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Show' }), 'cycle')
    await userEvent.click(within(screen.getByRole('list', { name: 'Cycle entries, newest first' })).getAllByRole('button')[0])
    expect(nav).toHaveBeenLastCalledWith('cycle')

    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Show' }), 'recovery')
    const resets = within(screen.getByRole('list', { name: 'Recovery entries, newest first' })).getAllByRole('button')
    await userEvent.click(resets.find((b) => b.textContent?.startsWith('Reset'))!)
    expect(nav).toHaveBeenLastCalledWith('recovery')
    expect(localStorage.getItem('bujo.ui.recovery.group')).toBe('reference')
    expect(new URLSearchParams(window.location.search).get('guide')).toBe('1')

    // Nothing here wrote to the journal: no row has an editor of its own.
    expect(localStorage.getItem('bujo:data')).toBe(before)
    expect(screen.queryByRole('button', { name: /Delete/ })).toBeNull()
  })

  it('answers each question in one sentence beside its link', () => {
    setup()
    const ask = screen.getByRole('heading', { name: 'Ask your data' }).closest('section') as HTMLElement
    const items = within(ask).getAllByRole('listitem')
    expect(items).toHaveLength(5)
    for (const li of items) expect(li.querySelector('p')?.textContent).toMatch(/\.$/)
    // The demo's games are under the floor, so that answer says so with its count.
    expect(ask.textContent).toMatch(/Not enough data yet: \d+ games scored, 20 needed\./)
  })

  it('opens one row at a time, in a panel beside the list, so the list does not grow', async () => {
    setup()
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'When' }), 'all')
    const before = list().querySelectorAll('*').length
    await userEvent.click(rowButtons()[0])
    await userEvent.click(rowButtons()[1])
    expect(rowButtons().filter((b) => b.getAttribute('aria-expanded') === 'true')).toEqual([rowButtons()[1]])
    expect(list().querySelectorAll('*').length).toBe(before)
    const panel = screen.getByRole('region', { name: 'Edit session' })
    expect(within(panel).getByRole('button', { name: /^Delete session/ })).toBeTruthy()
    // Tapping the open row again shuts it.
    await userEvent.click(rowButtons()[1])
    expect(screen.queryByRole('region', { name: 'Edit session' })).toBeNull()
  })

  it('with Cardio picked, names Cardio’s other record panels, each opened where it lives', async () => {
    const { nav } = setup()
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Show' }), 'cardio')
    const more = screen.getByRole('heading', { name: 'More on Cardio' }).closest('section') as HTMLElement
    expect(within(more).getAllByRole('button').map((b) => b.textContent)).toEqual(['Volume', 'Bests', 'Mix'])
    await userEvent.click(within(more).getByRole('button', { name: 'Bests' }))
    expect(nav).toHaveBeenLastCalledWith('fitness')
    expect(localStorage.getItem('bujo.ui.fitness.group')).toBe('bests')
    expect(new URLSearchParams(window.location.search).get('guide')).toBe('1')
  })

  it('arrives filtered from ?kind=', () => {
    window.history.replaceState(null, '', '/?view=history&kind=pullups')
    setup()
    expect((screen.getByRole('combobox', { name: 'Show' }) as HTMLSelectElement).value).toBe('pullups')
  })
})
