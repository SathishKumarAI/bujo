import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, screen, act } from '@testing-library/react'
import { JournalProvider, useJournal } from './store'

// Capture what the store hands sonner, without mounting a Toaster.
const toasts: { message: string; action?: { label: string; onClick: () => void } }[] = []
vi.mock('sonner', () => ({
  toast: Object.assign(
    (message: string, opts?: { action?: { label: string; onClick: () => void } }) => {
      toasts.push({ message, action: opts?.action })
      return 1
    },
    { success: () => 1, error: () => 1, promise: () => 1 },
  ),
}))

/**
 * Deleting is recoverable: the store keeps an undo stack, but for months only
 * `EntryRow` surfaced it — the other twenty-four `remove*` actions deleted in
 * silence and left ⌘Z as the only way back. `removeWithUndo` is the one place
 * that raises the toast, so this pins the behaviour at the store rather than at
 * twenty-five call sites.
 */
function Probe() {
  const { data, addHabit, removeHabit, addBook, removeBook } = useJournal()
  return (
    <div>
      <div data-testid="habits">{data.habits.length}</div>
      <div data-testid="books">{(data.books ?? []).length}</div>
      <button onClick={() => addHabit({ name: 'Read', emoji: '📖', color: 'blue', type: 'check', category: 'wellness' })}>add habit</button>
      <button onClick={() => removeHabit(data.habits[0]?.id)}>remove habit</button>
      <button onClick={() => addBook({ title: 'Dune', author: 'Herbert', status: 'reading' })}>add book</button>
      <button onClick={() => removeBook((data.books ?? [])[0]?.id)}>remove book</button>
    </div>
  )
}

const click = (name: string) => act(() => { screen.getByText(name).click() })

describe('delete raises an undo toast', () => {
  beforeEach(() => { toasts.length = 0; localStorage.clear() })

  it('toasts with a working Undo when a habit is removed', () => {
    render(<JournalProvider><Probe /></JournalProvider>)
    // A fresh journal ships with starter habits, so count relatively.
    const habits = () => Number(screen.getByTestId('habits').textContent)
    const before = habits()

    click('remove habit')
    expect(habits()).toBe(before - 1)
    expect(toasts.at(-1)?.message).toBe('Habit deleted')
    expect(toasts.at(-1)?.action?.label).toBe('Undo')

    act(() => toasts.at(-1)!.action!.onClick())
    expect(habits()).toBe(before)
  })

  it('names the thing deleted, not a generic "Item"', () => {
    render(<JournalProvider><Probe /></JournalProvider>)
    click('add book')
    click('remove book')
    expect(toasts.at(-1)?.message).toBe('Book deleted')
  })

  it('does not toast on a non-destructive edit', () => {
    render(<JournalProvider><Probe /></JournalProvider>)
    click('add habit')
    expect(toasts).toEqual([])
  })
})

/**
 * Phase 1 of the cadence handoff: a check, a new entry and a moved task each
 * say what happened and offer Undo, and Undo restores exactly what was there.
 */
function DayProbe() {
  const { data, addEntry, toggleHabit, migrateEntry } = useJournal()
  const task = data.entries.find((e) => e.type === 'task' && e.status === 'open')
  return (
    <div>
      <div data-testid="state">{JSON.stringify({ log: data.habitLog, entries: data.entries })}</div>
      <button onClick={() => toggleHabit('2026-12-22', data.habits[0].id)}>check</button>
      <button onClick={() => addEntry('2026-12-22', 't call mom')}>add task</button>
      <button onClick={() => addEntry('2026-12-22', '   ')}>add nothing</button>
      <button onClick={() => task && migrateEntry(task.id, '2026-12-25')}>move</button>
    </div>
  )
}

describe('a save, check or move raises an undo toast', () => {
  beforeEach(() => { toasts.length = 0; localStorage.clear() })
  const state = () => screen.getByTestId('state').textContent

  it.each([
    ['check', /^.+ (done|logged)$/],
    ['add task', /^Task added$/],
  ])('%s: says what happened, and Undo restores the journal exactly', (name, said) => {
    render(<JournalProvider><DayProbe /></JournalProvider>)
    const before = state()
    click(name)
    expect(state()).not.toBe(before)
    expect(toasts.at(-1)?.message).toMatch(said)
    act(() => toasts.at(-1)!.action!.onClick())
    expect(state()).toBe(before)
  })

  it('a moved task names the day, and Undo takes the copy back', () => {
    render(<JournalProvider><DayProbe /></JournalProvider>)
    click('add task')
    const before = state()
    click('move')
    expect(toasts.at(-1)?.message).toBe('Moved to Fri, Dec 25')
    act(() => toasts.at(-1)!.action!.onClick())
    expect(state()).toBe(before)
  })

  it('an empty capture saves nothing and announces nothing', () => {
    render(<JournalProvider><DayProbe /></JournalProvider>)
    click('add nothing')
    expect(toasts).toEqual([])
  })
})

/**
 * `applyDecisions` is the bulk path Plan's overdue decisions take. It must
 * write exactly what `migrateEntry` / `dropEntry` write one at a time, or the
 * journal diverges by which button was pressed.
 */
function BulkProbe() {
  const { data, addEntry, migrateEntry, dropEntry, applyDecisions } = useJournal()
  const open = data.entries.filter((e) => e.type === 'task' && e.status === 'open')
  return (
    <div>
      <div data-testid="bulk">{JSON.stringify(data.entries)}</div>
      <button onClick={() => addEntry('2026-12-20', 't one')}>seed one</button>
      <button onClick={() => addEntry('2026-12-20', 't two')}>seed two</button>
      <button onClick={() => migrateEntry(open[0].id, '2026-12-23')}>move one</button>
      <button onClick={() => dropEntry(open[0].id)}>drop one</button>
      <button onClick={() => applyDecisions([{ id: open[0].id, to: '2026-12-23' }, { id: open[1].id, to: null }], 'Decided 2 tasks')}>bulk</button>
    </div>
  )
}

describe('applyDecisions', () => {
  beforeEach(() => { toasts.length = 0; localStorage.clear() })
  // The new copy's id is random on both paths; everything else must match.
  const shape = () => (JSON.parse(screen.getByTestId('bulk').textContent!) as { id: string; type: string }[])
    .map((e) => ({ ...e, id: e.type === 'task' && !e.id.startsWith('seed') ? '' : e.id }))

  it('writes what migrateEntry and dropEntry write, as one undo step', () => {
    const { unmount } = render(<JournalProvider><BulkProbe /></JournalProvider>)
    click('seed one')
    click('seed two')
    const seeded = localStorage.getItem('bujo:data')!
    click('move one') // the first open task moves; the second becomes open[0]
    click('drop one')
    const singly = shape()
    unmount()

    localStorage.setItem('bujo:data', seeded)
    render(<JournalProvider><BulkProbe /></JournalProvider>)
    const before = screen.getByTestId('bulk').textContent
    click('bulk')
    expect(shape()).toEqual(singly)
    expect(toasts.at(-1)?.message).toBe('Decided 2 tasks')
    act(() => toasts.at(-1)!.action!.onClick())
    expect(screen.getByTestId('bulk').textContent).toBe(before)
  })
})

/** A habit merge is one undo step: Undo puts both habits and both histories back. */
function MergeProbe() {
  const { data, addHabit, mergeHabits, toggleHabit } = useJournal()
  const w2l = data.habits.find((x) => x.name === 'Water 2L')
  const water = data.habits.find((x) => x.name === 'Water')
  return (
    <div>
      <div data-testid="archived">{String(!!w2l?.archived)}</div>
      <div data-testid="log">{JSON.stringify(data.habitLog['2026-01-01'] ?? [])}</div>
      <button onClick={() => addHabit({ name: 'Water', color: 'sky', type: 'count', target: 8, category: 'food' })}>add water</button>
      <button onClick={() => w2l && toggleHabit('2026-01-01', w2l.id)}>tick</button>
      <button onClick={() => w2l && water && mergeHabits(w2l.id, water.id)}>merge</button>
    </div>
  )
}

describe('merging two habits', () => {
  beforeEach(() => { toasts.length = 0; localStorage.clear() })

  it('archives the old habit, moves its day, and Undo restores both', () => {
    render(<JournalProvider><MergeProbe /></JournalProvider>)
    click('add water')
    click('tick')
    const ticked = screen.getByTestId('log').textContent
    expect(ticked).not.toBe('[]')
    click('merge')
    expect(screen.getByTestId('archived').textContent).toBe('true')
    expect(screen.getByTestId('log').textContent).toBe('[]')
    expect(toasts.at(-1)?.message).toBe('Water 2L merged into Water')
    act(() => toasts.at(-1)!.action!.onClick())
    expect(screen.getByTestId('archived').textContent).toBe('false')
    expect(screen.getByTestId('log').textContent).toBe(ticked)
  })
})

/** Task 10: carrying a task forward moves it; it never makes a second open copy. */
function RepeatProbe() {
  const { data, addEntry, migrateEntry, tidyRepeats } = useJournal()
  const camp = data.entries.filter((e) => e.text === 'Get camp new food')
  return (
    <div>
      <div data-testid="camp">{JSON.stringify(camp.map((e) => `${e.date}:${e.status}`).sort())}</div>
      <button onClick={() => addEntry('2026-12-20', 't Get camp new food')}>on 20</button>
      <button onClick={() => addEntry('2026-12-21', 't Get camp new food')}>on 21</button>
      <button onClick={() => migrateEntry(camp.find((e) => e.date === '2026-12-20')!.id, '2026-12-21')}>carry</button>
      <button onClick={tidyRepeats}>tidy</button>
    </div>
  )
}

describe('repeated tasks', () => {
  beforeEach(() => { toasts.length = 0; localStorage.clear() })
  const camp = () => JSON.parse(screen.getByTestId('camp').textContent!)

  it('a carry onto a day that holds the task marks it moved and adds no copy', () => {
    render(<JournalProvider><RepeatProbe /></JournalProvider>)
    click('on 20')
    click('on 21')
    click('carry')
    expect(camp()).toEqual(['2026-12-20:migrated', '2026-12-21:open'])
  })

  it('tidy keeps the newest open, marks the older moved, and Undo restores both', () => {
    render(<JournalProvider><RepeatProbe /></JournalProvider>)
    click('on 20')
    click('on 21')
    const before = camp()
    click('tidy')
    expect(camp()).toEqual(['2026-12-20:migrated', '2026-12-21:open'])
    expect(toasts.at(-1)?.message).toBe('1 repeated task marked moved')
    act(() => toasts.at(-1)!.action!.onClick())
    expect(camp()).toEqual(before)
  })
})
