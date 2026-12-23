import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { JournalProvider } from '../store'
import { ConfirmProvider } from '../components/ConfirmDialog'
import { NavProvider } from '../components/shell/nav'
import { CursorProvider } from '../components/shell/cursor'
import { CaptureReceiptProvider } from '../components/CaptureReceipt'
import { generateDemoData } from '../lib/demo'
import { Today, type TodayTab } from './Today'

/**
 * Today's tabs (2026-12-22): each tab draws its own cards and none of the
 * others', so a card dropped in a move, or drawn on two tabs, fails here.
 * Keyed on card titles because a title is what the tab promises.
 */
afterEach(() => { cleanup(); localStorage.clear() })

function mount(tab: TodayTab, layout: 'focused' | 'classic' = 'focused') {
  const d = generateDemoData()
  d.settings.layout = layout
  localStorage.setItem('bujo:data', JSON.stringify(d))
  localStorage.setItem('bujo:onboarded', '1')
  render(
    <NavProvider navigate={() => {}}><CursorProvider><ConfirmProvider><JournalProvider><CaptureReceiptProvider>
      <Today tab={tab} />
    </CaptureReceiptProvider></JournalProvider></ConfirmProvider></CursorProvider></NavProvider>,
  )
}

const CARDS: Record<TodayTab, string[]> = {
  day: ['Habits', 'How are you?'],
  tasks: ['Today’s log', 'Today’s plan'],
  notes: ['One line', 'Fasting'],
  trends: ['Month & archive'],
}
const has = (title: string) => screen.queryAllByText(title).length > 0

describe('Today · one tab, its own cards', () => {
  for (const [tab, mine] of Object.entries(CARDS) as [TodayTab, string[]][]) {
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

  it('draws the classic page whatever the tab says', () => {
    mount('notes', 'classic')
    expect(has('One line')).toBe(true)
    expect(has('How are you?')).toBe(true)
  })
})
