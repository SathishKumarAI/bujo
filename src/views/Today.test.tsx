import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { JournalProvider } from '../store'
import { ConfirmProvider } from '../components/ConfirmDialog'
import { NavProvider } from '../components/shell/nav'
import { CursorProvider } from '../components/shell/cursor'
import { CaptureReceiptProvider } from '../components/CaptureReceipt'
import { AsPhone } from '../components/shell/device'
import { generateDemoData } from '../lib/demo'
import { addDays, todayISO } from '../lib/date'
import { Today, type TodayTab } from './Today'

/**
 * Today's tabs (2026-12-22): each tab draws its own cards and none of the
 * others', so a card dropped in a move, or drawn on two tabs, fails here.
 * Keyed on card titles because a title is what the tab promises.
 */
afterEach(() => { cleanup(); localStorage.clear() })

function mount(tab: TodayTab, layout: 'focused' | 'classic' = 'focused', phone = false, edit?: (d: ReturnType<typeof generateDemoData>) => void) {
  const d = generateDemoData()
  edit?.(d)
  d.settings.layout = layout
  localStorage.setItem('bujo:data', JSON.stringify(d))
  localStorage.setItem('bujo:onboarded', '1')
  const page = <Today tab={tab} />
  render(
    <NavProvider navigate={() => {}}><CursorProvider><ConfirmProvider><JournalProvider><CaptureReceiptProvider>
      {phone ? <AsPhone>{page}</AsPhone> : page}
    </CaptureReceiptProvider></JournalProvider></ConfirmProvider></CursorProvider></NavProvider>,
  )
}

// The desktop tabs. Check-in is a phone's tab (below); a desktop draws Day.
const CARDS: Record<Exclude<TodayTab, 'checkin'>, string[]> = {
  day: ['Habits', 'How are you?'],
  tasks: ['Today’s log', 'Today’s plan'],
  notes: ['One line', 'Fasting'],
  trends: ['Month & archive'],
}
const has = (title: string) => screen.queryAllByText(title).length > 0

describe('Today · one tab, its own cards', () => {
  for (const [tab, mine] of Object.entries(CARDS) as [keyof typeof CARDS, string[]][]) {
    it(`the ${tab} tab draws ${mine.join(', ')} and no other tab's card`, () => {
      mount(tab)
      for (const t of mine) expect(has(t), t).toBe(true)
      for (const [other, theirs] of Object.entries(CARDS)) {
        if (other === tab) continue
        for (const t of theirs) expect(has(t), `${t} on ${tab}`).toBe(false)
      }
    })
  }

  it('keeps #today-log on the Tasks tab, for Next up\'s "See the log"', () => {
    mount('tasks')
    expect(document.getElementById('today-log')).not.toBeNull()
  })

  it('on a desktop, the Check-in address draws the Day tab', () => {
    mount('checkin')
    expect(has('Habits')).toBe(true)
    expect(has('How are you?')).toBe(true)
  })

  it('names each category in the Add a habit select, and keeps the code as the value', () => {
    mount('day')
    fireEvent.click(screen.getByRole('button', { name: 'Add a habit' }))
    const select = screen.getByRole('combobox', { name: 'Category for the new habit' }) as HTMLSelectElement
    const options = [...select.options].map((o) => [o.value, o.text])
    expect(options).toContainEqual(['stimulant', 'Stimulants'])
    expect(options).toContainEqual(['custom', 'Other'])
    expect(options.every(([value, text]) => value !== text)).toBe(true)
  })

  it('on a phone, Day is Habits only and Check-in is How are you? only', () => {
    mount('day', 'focused', true)
    expect(has('Habits')).toBe(true)
    expect(has('How are you?')).toBe(false)
    cleanup()
    mount('checkin', 'focused', true)
    expect(has('How are you?')).toBe(true)
    expect(has('Habits')).toBe(false)
  })

  it('draws the classic page whatever the tab says', () => {
    mount('notes', 'classic')
    expect(has('One line')).toBe(true)
    expect(has('How are you?')).toBe(true)
  })
})

// Owner, 2026-12-22: "move the reminder into the header too". A due backup is
// the header's Next up, not a row that makes the page scroll.
describe('Today · a due backup is Next up', () => {
  const due = (d: ReturnType<typeof generateDemoData>) => { delete d.settings.lastBackup; delete d.settings.fastActiveStart }

  it('asks in the header and draws no backup row', () => {
    mount('day', 'focused', false, due)
    expect(screen.getByRole('button', { name: 'Save a copy' })).toBeTruthy()
    expect(screen.queryByRole('region', { name: 'Backup' })).toBeNull()
  })

  it('"Not now" snoozes it a week, as the row’s Later did', () => {
    mount('day', 'focused', false, due)
    fireEvent.click(screen.getByRole('button', { name: 'Not now' }))
    expect(localStorage.getItem('bujo.ui.backup.snooze')).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(screen.queryByRole('button', { name: 'Save a copy' })).toBeNull()
  })

  it('the classic layout keeps its row', () => {
    mount('day', 'classic', false, due)
    expect(screen.getByRole('region', { name: 'Backup' })).toBeTruthy()
  })
})


// Task 4: the journal starts on this device, and other storage is offered
// once, a week later, as Next up. The failure: an offer on day one, or one
// that comes back after "Not now".
describe('Today · other storage, offered once after a week', () => {
  const local = (age: number) => (d: ReturnType<typeof generateDemoData>) => {
    d.settings.lastBackup = todayISO()
    delete d.settings.fastActiveStart
    d.settings.demoSeeded = false
    d.settings.storageMode = 'local'
    d.settings.startedOn = addDays(todayISO(), -age)
  }

  it('is not offered before day seven', () => {
    mount('day', 'focused', false, local(6))
    expect(screen.queryByRole('button', { name: 'Choose a folder' })).toBeNull()
  })

  it('is offered on day seven, and "Not now" ends it on this device', () => {
    mount('day', 'focused', false, local(7))
    expect(screen.getByRole('button', { name: 'Choose a folder' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Not now' }))
    expect(localStorage.getItem('bujo.ui.today.storageOffer')).toBe('done')
    expect(screen.queryByRole('button', { name: 'Choose a folder' })).toBeNull()
  })
})

describe('Today · Add a habit', () => {
  // Day ink prompt, item 3: the form opens with the cursor in the name field,
  // and the name comes before the suggestions.
  it('puts the cursor in the name field, above the quick-add suggestions', () => {
    mount('day')
    fireEvent.click(screen.getByRole('button', { name: 'Add a habit' }))
    const name = screen.getByLabelText('Habit name')
    expect(document.activeElement).toBe(name)
    const quick = screen.getByText('Quick add:')
    expect(name.compareDocumentPosition(quick) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })
})
