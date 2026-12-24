import { afterEach, describe, expect, it } from 'vitest'
import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { JournalProvider } from '../store'
import { ConfirmProvider } from '../components/ConfirmDialog'
import { NavProvider } from '../components/shell/nav'
import { CursorProvider } from '../components/shell/cursor'
import { Cycle } from './Cycle'
import { CYCLE_CARDS, CYCLE_GROUPS, GROUP_LABEL, panelsIn, type CycleGroup } from '../lib/cycleCards'
import { CYCLE_DOCTOR } from '../lib/cycleGuide'
import { generateDemoData } from '../lib/demo'
import { addDays, todayISO } from '../lib/date'
import { longDay } from '../lib/cycleDay'
import type { JournalData } from '../lib/types'
import { SECTIONS } from '../components/shell/sections'
import { VIEW_CHROME } from '../components/shell/viewChrome'

/**
 * THE CYCLE PAGE, as a person meets it: the brief's Part 2 list, top to
 * bottom, plus the leftover panels under "Cycle details", whose rail is still
 * bound to `lib/cycleCards.ts` in both directions.
 */
function mount(edit?: (d: JournalData) => void) {
  const d = generateDemoData()
  edit?.(d)
  localStorage.setItem('bujo:data', JSON.stringify(d))
  return render(
    <NavProvider navigate={() => {}}>
      <CursorProvider>
        <ConfirmProvider>
          <JournalProvider>
            <Cycle />
          </JournalProvider>
        </ConfirmProvider>
      </CursorProvider>
    </NavProvider>,
  )
}
afterEach(() => localStorage.clear())

const saved = (): JournalData => JSON.parse(localStorage.getItem('bujo:data')!)
const day = () => screen.getByRole('heading', { level: 2, name: /^Today, |^\w+day, / }).closest('section') as HTMLElement
const railRow = (label: string) => screen.getByRole('button', { name: (n) => n.startsWith(`${label} `) })
const openDetails = async () => userEvent.click(screen.getByRole('button', { name: 'Cycle details' }))

describe('Cycle · the page, top to bottom', () => {
  it('says the next period as a range, never one date', () => {
    mount()
    expect(document.body.textContent).toMatch(/Day \d+\. Your next period (is|was) likely between \w+ \d+ and \w+ \d+\./)
  })

  it('puts the sections in the brief\'s order', () => {
    const { container } = mount()
    const text = container.textContent ?? ''
    const order = ['I am tracking', `Today, ${longDay(todayISO())}`, 'Are you bleeding today?', 'Temperature this cycle', 'When to talk to a doctor', 'Cycle details']
    const at = order.map((t) => text.indexOf(t))
    for (const [i, n] of at.entries()) expect(n, order[i]).toBeGreaterThanOrEqual(0)
    expect([...at].sort((a, b) => a - b)).toEqual(at)
  })

  it('has no phase bar, no Learn more and none of its three boxes', () => {
    const { container } = mount()
    const text = container.textContent ?? ''
    for (const gone of ['Learn more', 'Cycles logged', 'Avg period', 'Temp shift', 'Open cycle details']) expect(text).not.toContain(gone)
    expect(container.querySelector('[role="progressbar"]')).toBeNull()
  })

  it('lists When to talk to a doctor word for word', () => {
    mount()
    for (const p of CYCLE_DOCTOR) expect(screen.getByText(p)).toBeInTheDocument()
    expect(screen.getByText(/These estimates are a guide, not medical advice\./)).toBeInTheDocument()
    expect(screen.getByText('Do not use them as birth control.')).toBeInTheDocument()
  })
})

describe('Cycle · I am tracking', () => {
  it('starts on Getting pregnant for someone who already logs temperatures', () => {
    mount((d) => { delete d.settings.cycleTrack })
    expect(screen.getByRole('button', { name: 'Getting pregnant' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('starts on My period for someone with no temperatures or tests', () => {
    mount((d) => { d.cycle = d.cycle.map((e) => ({ ...e, temp: undefined, lh: undefined })) })
    expect(screen.getByRole('button', { name: 'My period' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('remembers the choice', async () => {
    mount()
    await userEvent.click(screen.getByRole('button', { name: 'Changes near menopause' }))
    expect(saved().settings.cycleTrack).toBe('menopause')
    expect(document.body.textContent).toContain('Near menopause, cycles often change')
    expect(within(day()).getByRole('button', { name: 'Hot flashes' })).toBeInTheDocument()
  })

  it('never shows a fertility question to someone tracking only their period', async () => {
    const { container } = mount((d) => { d.settings.cycleTrack = 'period' })
    await userEvent.click(screen.getByRole('button', { name: 'Add more about this day' }))
    await openDetails()
    // A question is a legend; a fertility mark is a key row or a section.
    const fertile = /temperature|ovulation|mucus|fertile/i
    const groups = screen.getAllByRole('button', { name: (n) => CYCLE_GROUPS.some((g) => n.startsWith(`${GROUP_LABEL[g]} `)) })
    for (const g of groups) {
      await userEvent.click(g)
      for (const l of container.querySelectorAll('legend, label')) expect(l.textContent).not.toMatch(fertile)
    }
    expect(screen.getByRole('list', { name: 'Key' }).textContent).not.toMatch(fertile)
    expect(screen.queryByRole('heading', { name: 'Temperature this cycle' })).toBeNull()
    expect(screen.queryByRole('button', { name: (n) => n.startsWith(`${GROUP_LABEL.fertility} `) })).toBeNull()
  })
})

describe('Cycle · today', () => {
  it('logs today\'s bleeding with one press, and says it saved', async () => {
    mount((d) => { d.cycle = d.cycle.filter((e) => e.date !== todayISO()) })
    await userEvent.click(within(day()).getByRole('button', { name: 'Light' }))
    const e = saved().cycle.find((x) => x.date === todayISO())!
    expect(e.flags).toContain('period')
    expect(e.flow).toBe('light')
    expect(within(day()).getByRole('status')).toHaveTextContent(`Saved for ${longDay(todayISO())}.`)
    // Again clears it.
    await userEvent.click(within(day()).getByRole('button', { name: /Light/ }))
    expect(saved().cycle.find((x) => x.date === todayISO())!.flags).not.toContain('period')
  })

  it('says when to call a doctor under Heavy, word for word, and only then', async () => {
    mount((d) => { d.cycle = d.cycle.filter((e) => e.date !== todayISO()) })
    const line = 'If you soak a pad or tampon every hour for more than two hours, call a doctor now.'
    expect(screen.queryByText(line)).toBeNull()
    await userEvent.click(within(day()).getByRole('button', { name: 'Heavy' }))
    expect(within(day()).getByText(line)).toBeInTheDocument()
    await userEvent.click(within(day()).getByRole('button', { name: 'Medium' }))
    expect(screen.queryByText(line)).toBeNull()
  })

  it('names no page, tab or printed file after cycles or fertility', () => {
    const { container } = mount()
    expect(container.textContent).not.toMatch(/Cycle and fertility/)
    const tab = JSON.stringify(SECTIONS).match(/\{[^{}]*"view":"cycle"[^{}]*\}/)?.[0] ?? ''
    expect(tab, 'the Cycle tab is in SECTIONS').toContain('"label":"Cycle"')
    expect(tab).not.toMatch(/fertil/i)
    expect(screen.getByTestId('doctor-print').textContent).toMatch(/^Summary for my doctor/)
  })

  it('keeps an older period day with no amount, and calls it Bleeding', async () => {
    const t = todayISO()
    mount((d) => { d.cycle = [...d.cycle.filter((e) => e.date !== t), { date: t, flags: ['period'] }] })
    expect(within(day()).getByText(/Saved as bleeding, with no amount/)).toBeInTheDocument()
    for (const b of ['No', 'Spotting', 'Light', 'Medium', 'Heavy']) {
      expect(within(day()).getByRole('button', { name: new RegExp(`^(✓ )?${b}$`) })).toHaveAttribute('aria-pressed', 'false')
    }
    expect(screen.getAllByText('Bleeding').length).toBeGreaterThan(0)
  })

  it('clears the other feelings when Fine is pressed', async () => {
    mount((d) => { d.settings.cycleTrack = 'period'; d.cycle = d.cycle.filter((e) => e.date !== todayISO()) })
    await userEvent.click(within(day()).getByRole('button', { name: 'Cramps' }))
    await userEvent.click(within(day()).getByRole('button', { name: 'Headache' }))
    await userEvent.click(within(day()).getByRole('button', { name: 'Fine' }))
    const e = saved().cycle.find((x) => x.date === todayISO())!
    expect(e.fine).toBe(true)
    expect(e.flags).not.toContain('cramps')
    expect(e.symptoms ?? []).not.toContain('headache')
  })

  it('keeps "Add more about this day" closed until pressed', async () => {
    mount()
    const more = screen.getByRole('button', { name: 'Add more about this day' })
    expect(more).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByText('Note')).toBeNull()
    await userEvent.click(more)
    expect(screen.getByRole('button', { name: 'Hide the extra questions' })).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByLabelText('Note for this day')).toBeInTheDocument()
  })

  it('moves between days with the arrows, and never past today', async () => {
    mount()
    expect(screen.getByRole('button', { name: 'Next day' })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Previous day' }))
    expect(screen.getByRole('heading', { level: 2, name: longDay(addDays(todayISO(), -1)) })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Next day' })).toBeEnabled()
  })
})

describe('Cycle · the calendar', () => {
  it('draws only marks the key explains', () => {
    const { container } = mount()
    const key = screen.getByRole('list', { name: 'Key' }).textContent ?? ''
    const names: Record<string, string> = {
      'is-period': 'Period', 'is-expected': 'Period expected', 'is-fertile': 'Fertile days, estimate',
      'is-felt': 'Felt something', 'is-today': 'Today', 'is-shown': 'Day shown below',
    }
    const cells = [...container.querySelectorAll('button.cyc-day')]
    expect(cells.length).toBeGreaterThan(27)
    for (const c of cells) {
      for (const cls of c.classList) {
        if (cls.startsWith('is-')) expect(names[cls], cls).toBeTruthy()
        if (cls.startsWith('is-')) expect(key).toContain(names[cls])
      }
      // No glyphs: the number is the only text in a cell.
      expect(c.textContent).toMatch(/^\d{1,2}$/)
    }
  })

  it('shows the pressed day in words below it', async () => {
    mount()
    const cells = [...document.querySelectorAll<HTMLButtonElement>('button.cyc-day.is-period')]
    expect(cells.length).toBeGreaterThan(0)
    await userEvent.click(cells[0])
    const name = cells[0].getAttribute('aria-label')!.split(', ').slice(0, 2).join(', ')
    expect(screen.getByRole('heading', { level: 3, name })).toBeInTheDocument()
    expect(document.body.textContent).toMatch(/bleeding/i)
  })
})

describe('Cycle · nothing is lost', () => {
  it('leaves every stored entry as it was after browsing every track, day and fold', async () => {
    const { container } = mount()
    const before = saved().cycle
    for (const t of ['My period', 'Changes near menopause', 'Getting pregnant']) {
      await userEvent.click(screen.getByRole('button', { name: t }))
      await userEvent.click(screen.getByRole('button', { name: 'Previous day' }))
      await userEvent.click(screen.getByRole('button', { name: /Add more about this day|Hide the extra questions/ }))
    }
    await openDetails()
    for (const g of CYCLE_GROUPS) {
      const row = screen.queryByRole('button', { name: (n) => n.startsWith(`${GROUP_LABEL[g]} `) })
      if (row) await userEvent.click(row)
    }
    await act(async () => {})
    expect(container).toBeTruthy()
    expect(saved().cycle).toEqual(before)
  })
})

describe('Cycle · the leftover panels stay bound to the registry', () => {
  it('reaches every registered card through the rail, and no unregistered one', async () => {
    const { container } = mount((d) => { d.settings.cycleTrack = 'fertility' })
    await openDetails()
    const seen = new Set<string>()
    for (const g of CYCLE_GROUPS) {
      await userEvent.click(railRow(GROUP_LABEL[g]))
      for (const el of container.querySelectorAll('[data-card]')) seen.add(el.getAttribute('data-card')!)
    }
    const registered = CYCLE_CARDS.map((c) => c.id).sort()
    expect([...seen].sort().filter((id) => !registered.includes(id))).toEqual([])
    expect(registered.filter((id) => !seen.has(id))).toEqual([])
  })

  it('counts in each rail row what the group shows', async () => {
    const { container } = mount((d) => { d.settings.cycleTrack = 'fertility' })
    await openDetails()
    for (const g of CYCLE_GROUPS as readonly CycleGroup[]) {
      await userEvent.click(railRow(GROUP_LABEL[g]))
      const cards = container.querySelectorAll('[data-domain] [data-card]')
      expect(cards).toHaveLength(CYCLE_CARDS.filter((c) => c.group === g).length)
      const panels = CYCLE_CARDS.filter((c) => c.group === g).reduce((n, c) => n + panelsIn(c), 0)
      expect(railRow(GROUP_LABEL[g]).getAttribute('aria-label')).toBe(`${GROUP_LABEL[g]} ${panels} ${panels === 1 ? 'panel' : 'panels'}`)
    }
  })

  it('opens a day from Your log in the form at the top', async () => {
    const { container } = mount()
    await openDetails()
    await userEvent.click(railRow(GROUP_LABEL.log))
    const rows = container.querySelectorAll<HTMLButtonElement>('[data-card="log"] button[aria-pressed]')
    expect(rows.length).toBeGreaterThan(1)
    await userEvent.click(rows[1])
    expect(screen.queryByRole('heading', { name: /^Today, / })).toBeNull()
  })
})

describe('Cycle · better views of the data', () => {
  it('answers in a sentence first, then compares the cycles, and has a table', async () => {
    mount()
    const sec = screen.getByRole('heading', { name: 'Compare your cycles' }).closest('section')!
    expect(sec.textContent).toMatch(/came between day \d+ and day \d+ in \d of your last \d full cycles\.|came on day \d+ in|came at different times|Three full cycles are needed|Three are needed to see a pattern|written down in your last/)
    const rows = sec.querySelectorAll('[aria-roledescription="cycle row"]')
    expect(rows.length).toBeGreaterThan(2)
    expect(rows[0].getAttribute('aria-label')).toMatch(/^This cycle/)
    await userEvent.click(within(sec).getByRole('button', { name: 'Show as a table' }))
    expect(within(sec).getByRole('table')).toBeInTheDocument()
  })

  it('reads a day in words from the keyboard', async () => {
    mount()
    const row = document.querySelector<HTMLElement>('[aria-roledescription="cycle row"]')!
    act(() => row.focus())
    await userEvent.keyboard('{ArrowRight}')
    const sec = row.closest('section')!
    expect(within(sec).getByRole('status').textContent).toMatch(/^This cycle, day 1: /)
  })

  it('leaves a cycle out and puts it back', async () => {
    mount()
    await userEvent.click(screen.getAllByRole('button', { name: 'Leave out' })[0])
    expect(saved().settings.cycleLeftOut).toHaveLength(1)
    await userEvent.click(screen.getByRole('button', { name: 'Put back' }))
    expect(saved().settings.cycleLeftOut).toEqual([])
  })

  it('prints sex and notes only when ticked', async () => {
    mount((d) => { d.cycle = d.cycle.map((e, i) => (i === d.cycle.length - 3 ? { ...e, note: 'Private note here', intimacy: 'protected' } : e)) })
    const page = screen.getByTestId('doctor-print')
    expect(page.textContent).toContain('Summary for my doctor')
    expect(page.textContent).toContain('Estimates only.')
    expect(page.textContent).not.toContain('Private note here')
    expect(page.textContent).not.toMatch(/sex, protected/)
    await userEvent.click(screen.getByRole('checkbox', { name: 'Add sex and notes to the printed page' }))
    expect(page.textContent).toContain('Private note here')
    expect(page.textContent).toMatch(/sex, protected/)
    expect(page.querySelectorAll('tbody tr').length).toBeLessThanOrEqual(6)
  })

  it('draws the temperature with each reading said in words', () => {
    mount()
    const sec = screen.getByRole('heading', { name: 'Temperature this cycle' }).closest('section')!
    expect(sec.textContent).toMatch(/You probably ovulated|Not enough temperatures to tell|No rise in temperature yet/)
    const dots = sec.querySelectorAll('circle[tabindex="0"]')
    expect(dots.length).toBeGreaterThan(5)
    for (const d of dots) expect(d.getAttribute('aria-label')).toMatch(/^\w+ \d+, day \d+: /)
  })
})

describe('Cycle · the Part 5 features', () => {
  it('shows Coming up with the period, and hides it near menopause', async () => {
    mount()
    const sec = screen.getByRole('heading', { name: 'Coming up' }).closest('section')!
    expect(sec.textContent).toMatch(/Period is likely to start|Three full cycles are needed|Nothing that usually comes back/)
    await userEvent.click(screen.getByRole('button', { name: 'Changes near menopause' }))
    expect(screen.queryByRole('heading', { name: 'Coming up' })).toBeNull()
  })

  it('asks What helped only after a pain, and never names a medicine or dose', async () => {
    mount((d) => { d.settings.cycleTrack = 'period'; d.cycle = d.cycle.filter((e) => e.date !== todayISO()) })
    expect(screen.queryByRole('group', { name: 'What helped?' })).toBeNull()
    await userEvent.click(within(day()).getByRole('button', { name: 'Bloating' }))
    expect(screen.queryByRole('group', { name: 'What helped?' })).toBeNull()
    await userEvent.click(within(day()).getByRole('button', { name: 'Cramps' }))
    const helped = screen.getByRole('group', { name: 'What helped?' })
    expect(within(helped).getAllByRole('button').map((b) => b.textContent)).toEqual(['Heat', 'Rest', 'A walk', 'Medicine', 'Nothing'])
    await userEvent.click(within(helped).getByRole('button', { name: 'Heat' }))
    expect(saved().cycle.find((e) => e.date === todayISO())!.helped).toEqual(['heat'])
    expect(helped.textContent).toContain('After five days with an answer')
    expect(helped.textContent).not.toMatch(/\bmg\b|ibuprofen|paracetamol|dose/i)
  })

  it('adds, removes and prints questions for the doctor', async () => {
    mount()
    await userEvent.type(screen.getByLabelText('Write a question'), 'Is this pain normal?{Enter}')
    expect(saved().settings.cycleQuestions?.map((q) => q.text)).toEqual(['Is this pain normal?'])
    expect(screen.getByTestId('doctor-print').textContent).toContain('Is this pain normal?')
    await userEvent.click(screen.getByRole('button', { name: 'Remove: Is this pain normal?' }))
    expect(saved().settings.cycleQuestions).toEqual([])
  })

  it('removes only the question pressed, even when two are added in the same millisecond', async () => {
    const now = Date.now
    Date.now = () => 1_800_000_000_000
    try {
      mount()
      await userEvent.type(screen.getByLabelText('Write a question'), 'First{Enter}')
      await userEvent.type(screen.getByLabelText('Write a question'), 'Second{Enter}')
      await userEvent.click(screen.getByRole('button', { name: 'Remove: Second' }))
      expect(saved().settings.cycleQuestions?.map((q) => q.text)).toEqual(['First'])
    } finally { Date.now = now }
  })
})

describe('Cycle · the help words match the page', () => {
  it('names no fertility sign and promises no "nothing predicted" in the bar or help', () => {
    const { subtitle, help } = VIEW_CHROME.cycle
    expect(`${subtitle} ${help}`).not.toMatch(/temperature|fertil|ovulat|predicted/i)
  })
})
