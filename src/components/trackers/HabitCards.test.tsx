import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HabitCards } from './HabitCards'
import { HabitRows } from './HabitRows'
import { emptyJournal } from '../../lib/storage'
import { addDays, todayISO } from '../../lib/date'
import type { Habit } from '../../lib/types'

afterEach(cleanup)

const read: Habit = { id: 'h1', name: 'Read', category: 'custom', color: 'mauve', startedOn: '2020-01-01' }
const water: Habit = { id: 'h2', name: 'Water', category: 'custom', color: 'blue', startedOn: '2020-01-01', type: 'count', target: 8 }

describe('HabitCards, today as tiles', () => {
  it('is one tile you tap anywhere for a yes/no habit, and − + for a counted one, with no bullet', async () => {
    const onToggle = vi.fn()
    const onSetValue = vi.fn()
    const today = todayISO()
    const { container } = render(<HabitCards habits={[read, water]} data={{ ...emptyJournal(), habits: [read, water] }} today={today} onToggle={onToggle} onSetValue={onSetValue} />)
    const tile = screen.getByRole('button', { name: /^Read .*, today$/ })
    expect(tile.getAttribute('aria-pressed')).toBe('false')
    await userEvent.click(tile)
    expect(onToggle).toHaveBeenCalledWith(today, 'h1')
    await userEvent.click(screen.getByRole('button', { name: 'Increase Water' }))
    expect(onSetValue).toHaveBeenCalledWith(today, 'h2', 1)
    expect(container.textContent).not.toContain('●')
  })

  // The failure: a week coming back onto the daily checklist, or a count
  // drawn as "0/8".
  it('draws no week squares and says a count in words', () => {
    const { container } = render(<HabitCards habits={[read, water]} data={{ ...emptyJournal(), habits: [read, water] }} today={todayISO()} onToggle={() => {}} onSetValue={() => {}} />)
    expect(container.querySelector('[class*="rounded-[3px]"]')).toBeNull()
    expect(container.textContent).toContain('0 of 8')
    expect(container.textContent).not.toMatch(/\d\/\d/)
  })

  // Color is never the only sign: a done tile says so in words.
  it('says Done in words on a done tile, and Slipped on an avoid habit that was logged', () => {
    const today = todayISO()
    const sugar: Habit = { id: 'h3', name: 'Sugar', category: 'food', color: 'red', startedOn: '2020-01-01', avoid: true }
    const data = { ...emptyJournal(), habits: [read, sugar], habitLog: { [today]: ['h1', 'h3'] } }
    render(<HabitCards habits={[read, sugar]} data={data} today={today} onToggle={() => {}} onSetValue={() => {}} />)
    expect(screen.getByRole('button', { name: /^Read .*, today$/ }).textContent).toContain('Done')
    expect(screen.getByRole('button', { name: /^No sugar .*, today$/ }).textContent).toContain('Slipped')
  })

  // The failure: a check that meant "you slipped", and a clean day that read
  // as nothing done. An avoid habit is worded as the win.
  it('names an avoid habit as the win, and keeps its stamp until the day is over', async () => {
    const today = todayISO()
    const sugar: Habit = { id: 'h3', name: 'Sugar', category: 'food', color: 'red', startedOn: '2020-01-01', avoid: true }
    const onToggle = vi.fn()
    const { container } = render(<HabitCards habits={[sugar]} data={{ ...emptyJournal(), habits: [sugar] }} today={today} onToggle={onToggle} onSetValue={() => {}} />)
    const tile = screen.getByRole('button', { name: /^No sugar Kept so far, tap if you had some, today$/ })
    // Not done yet: the counter leaves it out today, so the tile must too (Day ink, item 1).
    expect(tile.getAttribute('data-on')).toBeNull()
    await userEvent.click(tile)
    expect(onToggle).toHaveBeenCalledWith(today, 'h3')
    expect(container.textContent).not.toContain('Tap if you slipped')
  })

  it('stamps a kept avoid habit on a past day, and not a slipped one', () => {
    const yesterday = addDays(todayISO(), -1)
    const sugar: Habit = { id: 'h3', name: 'Sugar', category: 'food', color: 'red', startedOn: '2020-01-01', avoid: true }
    const coffee: Habit = { id: 'h5', name: 'Coffee', category: 'stimulant', color: 'red', startedOn: '2020-01-01', avoid: true }
    const data = { ...emptyJournal(), habits: [sugar, coffee], habitLog: { [yesterday]: ['h5'] } }
    render(<HabitCards habits={[sugar, coffee]} data={data} today={yesterday} onToggle={() => {}} onSetValue={() => {}} />)
    const kept = screen.getByRole('button', { name: /^No sugar Kept,/ })
    expect(kept.getAttribute('data-on')).toBe('true')
    expect(screen.getByRole('button', { name: /^No coffee Slipped/ }).getAttribute('data-on')).toBeNull()
  })

  it('never calls a future day kept', () => {
    const tomorrow = addDays(todayISO(), 1)
    const sugar: Habit = { id: 'h3', name: 'Sugar', category: 'food', color: 'red', startedOn: '2020-01-01', avoid: true }
    render(<HabitCards habits={[sugar]} data={{ ...emptyJournal(), habits: [sugar] }} today={tomorrow} onToggle={() => {}} onSetValue={() => {}} />)
    const tile = screen.getByRole('button', { name: /^No sugar/ })
    expect(tile.textContent).toContain('Not yet')
    expect(tile.textContent).not.toContain('Kept')
    expect(tile.getAttribute('data-on')).toBeNull()
  })

  it('keeps the weekly count on a capped avoid habit', () => {
    const today = todayISO()
    const caffeine: Habit = { id: 'h4', name: 'Caffeine', category: 'stimulant', color: 'peach', startedOn: '2020-01-01', avoid: true, weeklyGoal: 3 }
    const data = { ...emptyJournal(), habits: [caffeine], habitLog: { [today]: ['h4'] } }
    render(<HabitCards habits={[caffeine]} data={data} today={today} onToggle={() => {}} onSetValue={() => {}} />)
    expect(screen.getByRole('button', { name: /^Caffeine/ }).textContent).toContain('1 of 3 this week')
  })
})

describe('HabitCards, typing a count', () => {
  const mount = (onSetValue = vi.fn()) => {
    render(<HabitCards habits={[water]} data={{ ...emptyJournal(), habits: [water] }} today={todayISO()} onToggle={() => {}} onSetValue={onSetValue} />)
    return onSetValue
  }

  // The failure: holding + to type 12 also added one, or a short tap stopped adding.
  it('opens a number field on press and hold of +, without adding one', () => {
    vi.useFakeTimers()
    try {
      const onSetValue = mount()
      const plus = screen.getByRole('button', { name: 'Increase Water' })
      fireEvent.pointerDown(plus)
      act(() => { vi.advanceTimersByTime(600) })
      fireEvent.pointerUp(plus)
      fireEvent.click(plus)
      const field = screen.getByRole('spinbutton', { name: 'Water amount' })
      expect(onSetValue).not.toHaveBeenCalled()
      fireEvent.change(field, { target: { value: '12' } })
      fireEvent.keyDown(field, { key: 'Enter' })
      expect(onSetValue).toHaveBeenCalledWith(todayISO(), 'h2', 12)
      expect(onSetValue).toHaveBeenCalledTimes(1)
    } finally {
      vi.useRealTimers()
    }
  })

  it('a short tap on + still adds one', async () => {
    const onSetValue = mount()
    await userEvent.click(screen.getByRole('button', { name: 'Increase Water' }))
    expect(onSetValue).toHaveBeenCalledWith(todayISO(), 'h2', 1)
    expect(screen.queryByRole('spinbutton')).toBeNull()
  })

  // The keyboard path: the count line is a button that opens the same field.
  it('opens the field from the keyboard, and Escape keeps the old value', async () => {
    const onSetValue = mount()
    screen.getByRole('button', { name: /^Set Water: 0 of 8/ }).focus()
    await userEvent.keyboard('{Enter}')
    const field = screen.getByRole('spinbutton', { name: 'Water amount' })
    await userEvent.type(field, '5{Escape}')
    expect(onSetValue).not.toHaveBeenCalled()
    expect(screen.queryByRole('spinbutton')).toBeNull()
  })
})

describe('HabitRows, the cap', () => {
  // The brief: eight habits, the rest behind "Show N more", none lost.
  it('shows eight tiles and reveals the rest in place', async () => {
    const many: Habit[] = Array.from({ length: 11 }, (_, i) => ({ id: `m${i}`, name: `Habit ${i}`, category: 'custom', color: 'mauve', startedOn: '2020-01-01' }))
    render(<HabitRows habits={many} data={{ ...emptyJournal(), habits: many }} today={todayISO()} onToggle={() => {}} onSetValue={() => {}} />)
    expect(screen.getAllByRole('button', { name: /^Habit \d+ .*, today$/ })).toHaveLength(8)
    await userEvent.click(screen.getByRole('button', { name: 'Show 3 more' }))
    expect(screen.getAllByRole('button', { name: /^Habit \d+ .*, today$/ })).toHaveLength(11)
  })
})
