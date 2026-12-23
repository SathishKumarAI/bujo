import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { JournalProvider } from '../store'
import { ConfirmProvider } from '../components/ConfirmDialog'
import { NavProvider } from '../components/shell/nav'
import { CursorProvider } from '../components/shell/cursor'
import { DeviceProvider } from '../components/shell/device'
import { Cycle } from './Cycle'
import { STEP_ICON, STEP_TONE } from '../components/cycle/stepStyle'
import { CYCLE_CARDS, CYCLE_GROUPS, DEFAULT_GROUP, GROUP_LABEL, panelsIn } from '../lib/cycleCards'
import { FLAGS, FLAG_MEANS } from '../components/cycle'
import { CHIP_FIELDS, FIELD_SECTIONS, LH_GLYPH, MUCUS_GLYPH, SCALE_FIELDS, TAG_FIELDS } from '../components/cycle/dayFields'
import { CYCLE_DISCLAIMER } from '../lib/cycleGuide'
import { CAT } from '../lib/colors'
import { generateDemoData } from '../lib/demo'
import { periodStarts } from '../lib/cycleInsights'

/**
 * The registry and the page must hold the same cards — Insights' contract test
 * (`views/Insights.test.tsx`), applied to the rail that replaced this page's
 * four closed guide folds.
 *
 * It exists because the alternative has already happened twice in this repo: on
 * Insights five habit grids rendered with no card id, so nothing could filter,
 * find or count them; and `views/Pullups.tsx` lost eleven workout formats to a
 * pass that retyped a data module instead of moving it, with `tsc`, eslint,
 * vitest and the build all green. A rail makes that failure *quieter*, not
 * louder — a card that no group reaches is simply never on screen — so the
 * assertion has to be the union over every rail row, in both directions.
 */
/* Seeded through storage, not through an effect: `replaceAll` is a fresh
   identity each render, so `useEffect(…, [replaceAll])` re-seeds forever. */
function mount() {
  localStorage.setItem('bujo:data', JSON.stringify(generateDemoData()))
  const out = render(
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
  // The panels sit behind "Cycle details" since the round two desktop
  // (2026-12-22). It starts shut; asserting that is its only coverage.
  const link = screen.getByRole('button', { name: 'Cycle details' })
  expect(link).toHaveAttribute('aria-expanded', 'false')
  fireEvent.click(link)
  return out
}

afterEach(() => localStorage.clear())

/** The rail names itself "Guide — 4 panels"; match on the label half. */
const railRow = (label: string) =>
  screen.getByRole('button', { name: (name) => name.startsWith(`${label} `) })

/**
 * THE LOG TODAY CARD. The desktop has no act column since round two: the
 * editor is a card on the page, so there is no strip to press first.
 */
function logToday(): HTMLElement {
  return screen.getByRole('heading', { name: /^Log / }).closest('section') as HTMLElement
}

describe('Cycle · the registry is the review zone', () => {
  it('reaches every registered card through the rail, and no unregistered one', async () => {
    const user = userEvent.setup()
    const { container } = mount()
    const seen = new Set<string>()
    for (const g of CYCLE_GROUPS) {
      await user.click(railRow(GROUP_LABEL[g]))
      for (const el of container.querySelectorAll('[data-card]')) {
        seen.add(el.getAttribute('data-card')!)
      }
    }
    const registered = CYCLE_CARDS.map((c) => c.id).sort()
    expect([...seen].sort().filter((id) => !registered.includes(id))).toEqual([])
    expect(registered.filter((id) => !seen.has(id))).toEqual([])
  })

  it('shows one group at a time, and its heading and count match the rail row', async () => {
    const user = userEvent.setup()
    const { container } = mount()
    for (const g of CYCLE_GROUPS) {
      await user.click(railRow(GROUP_LABEL[g]))
      const groups = [...container.querySelectorAll('[data-domain]')]
      expect(groups).toHaveLength(1)
      expect(groups[0].getAttribute('data-domain')).toBe(g)
      // A heading over an empty grid is the failure mode of grouping.
      const cards = groups[0].querySelectorAll('[data-card]')
      expect(cards.length).toBeGreaterThan(0)
      // The row renders exactly the cards the registry files under it.
      expect(cards).toHaveLength(CYCLE_CARDS.filter((c) => c.group === g).length)
      // And the rail's count is a promise about what the READER meets, which
      // is not the same number: `manual` is one registered card holding a
      // nine-card deck, and a row saying "1" over a deck saying "1 of 9" is
      // two true figures reading as a contradiction. `panelsIn` is the one
      // place that difference is written down.
      const panels = CYCLE_CARDS.filter((c) => c.group === g).reduce((n, c) => n + panelsIn(c), 0)
      expect(railRow(GROUP_LABEL[g]).getAttribute('aria-label'))
        .toBe(`${GROUP_LABEL[g]} ${panels} ${panels === 1 ? 'panel' : 'panels'}`)
    }
  })

  it('opens on a real group, not on the whole page', () => {
    // Landing on everything is landing on the 10.6-screen phone page the rail
    // replaces, which is why there is no "All" row to default to either.
    const { container } = mount()
    const groups = container.querySelectorAll('[data-domain]')
    expect(groups).toHaveLength(1)
    expect(groups[0].getAttribute('data-domain')).toBe(DEFAULT_GROUP)
  })

  /**
   * The legend is five hues, five words and five sentences, and all three come
   * from `components/cycle/flags.ts`. The failure this catches is the one
   * `views/Pullups.tsx` already shipped: a pass that *retypes* a data module
   * instead of reading it, with `tsc -b`, eslint and the build all green
   * because an export nobody imports is not an error. Assert the rendered
   * definition is character-identical to `FLAG_MEANS` rather than that it
   * merely contains the word — a paraphrase would pass a substring check and
   * this component's whole contract is that the words are not its own.
   */
  it('decodes every flag, with the meaning exactly as `flags.ts` writes it', async () => {
    const user = userEvent.setup()
    const { container } = mount()
    await user.click(railRow(GROUP_LABEL.log))
    // The legend ships CLOSED (five pills, no sentences), so this test opens
    // it before reading the definitions — it is about what the sentences say,
    // not about which state is the default. The test below owns that.
    await user.click(screen.getByRole('button', { name: /flag colours/i }))
    const rows = [...container.querySelectorAll('#cycle-flag-meanings > div')]
    expect(rows).toHaveLength(FLAGS.length)
    for (const [i, f] of FLAGS.entries()) {
      expect(rows[i].querySelector('dt')!.textContent!.trim()).toBe(f)
      expect(rows[i].querySelector('dd')!.textContent!.trim()).toBe(FLAG_MEANS[f])
    }
    // Folded, the whole key goes — pills included. That is a deliberate
    // change from "closed still draws the pills": the row is named, says what
    // it holds, and is one press from everything, which is the difference
    // between hidden and put away.
    const toggle = screen.getByRole('button', { name: /flag colours/i })
    await user.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(container.querySelectorAll('#cycle-flag-meanings > li')).toHaveLength(0)
    expect(screen.queryByText(FLAG_MEANS.period)).toBeNull()
  })

  /**
   * The five sentences were 214px of an 807px act column — a paragraph each
   * for a question asked once. Closed is the shipped state now; the KEY is
   * what must survive it, because hiding the key is the complaint that
   * created this component.
   */
  it('ships both keys away behind one named row, and one press opens them', async () => {
    const user = userEvent.setup()
    const { container } = mount()
    await user.click(railRow(GROUP_LABEL.log))
    const toggle = screen.getByRole('button', { name: /flag colours/i })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByText(FLAG_MEANS.period), 'the sentences are away').toBeNull()
    expect(container.querySelectorAll('#cycle-flag-meanings > li'), 'the pills too').toHaveLength(0)
    // Put away, not hidden: the row names what is inside it, which is the
    // only thing that makes closing a key defensible at all. It names the two
    // CATEGORIES rather than all thirteen marks — listing every one wrapped
    // the row onto two lines, and a one-liner that is not one line is the
    // thing this round was asked to fix.
    expect(toggle.textContent).toMatch(/flag colours/i)
    expect(toggle.textContent).toMatch(/day marks/i)
    expect(toggle.textContent).toMatch(/what every mark means/i)
    // One press brings back BOTH keys — the hues and the day marks.
    await user.click(toggle)
    expect(screen.getByText(FLAG_MEANS.period)).toBeInTheDocument()
    // The mark key by its CONTENT, not by its heading. This asserted the
    // string "Marks in the day list" and broke on the commit that turned the
    // list into a calendar and the heading into "Marks on a day" — a test
    // keyed to copy, which is a trap this repo already has an entry for. A
    // glyph from the map is what the key is FOR, and it cannot be reworded.
    expect(container.textContent).toContain(MUCUS_GLYPH['egg-white'])
    expect(container.textContent).toContain('egg white')
  })

  it('keeps the medical disclaimer visible in every group', async () => {
    const user = userEvent.setup()
    mount()
    for (const g of CYCLE_GROUPS) {
      await user.click(railRow(GROUP_LABEL[g]))
      // It sits outside the rail on purpose: a disclaimer behind a row you have
      // to select is one most readers never meet.
      for (const p of CYCLE_DISCLAIMER) expect(screen.getByText(p)).toBeInTheDocument()
    }
  })
})

/**
 * THE SIX NEXT-STEP BRANCHES NO GATE DRAWS.
 *
 * The demo journal lands on `steady`, so `npm run a11y` and `a11y:panels`
 * render that one tone at five themes and two viewports and the other six at
 * none — the "a branch the seed never takes cannot fail" shape, which this
 * repo has already paid for once with latte's yellow at 2.02:1 behind a count
 * the seed never produced.
 *
 * Seeding a journal per branch is the complete answer and is not this change.
 * What IS checkable without a browser is the part that would be silent: a
 * tone name that is not a palette key. `cat()` falls back to **mauve** for any
 * name it does not know, so a typo paints a plausible colour instead of
 * failing, and mauve on this page means "you ovulated".
 */
describe('Cycle · every next-step rule has a tone that exists', () => {
  it('names a real palette colour for all seven', () => {
    // `Record<CycleStep['id'], …>` already makes `tsc` prove each rule has an
    // entry; this is the half the type cannot see — that the string resolves.
    for (const [id, tone] of Object.entries(STEP_TONE) as [string, string][]) {
      expect(CAT[tone], `${id} → "${tone}" is not a palette key, so cat() would paint mauve`).toBeTruthy()
    }
  })

  it('has a glyph for all seven, and seven distinct rules', () => {
    expect(Object.keys(STEP_ICON).sort()).toEqual(Object.keys(STEP_TONE).sort())
    for (const [id, glyph] of Object.entries(STEP_ICON)) {
      expect(glyph, `${id} has no icon`).toBeTruthy()
    }
  })
})

/**
 * THE LOG ROW · the record, not a reading taken from it.
 *
 * `CyclePoint` carries fourteen fields and the month list drew four, so ten
 * of them could be filled in and never seen again. The averaging cards read
 * them — mood by phase, drive by phase, the symptom grid — but an average is
 * not the record.
 */
describe('Cycle · your log shows what the averages are made of', () => {
  it('draws a row per logged day, each one a way back into the editor', async () => {
    const user = userEvent.setup()
    const { container } = mount()
    await user.click(railRow(GROUP_LABEL.log))
    const card = container.querySelector('[data-card="log"]')!
    expect(card, 'the log row renders its card').toBeTruthy()
    const rows = card.querySelectorAll('button[aria-pressed]')
    expect(rows.length).toBeGreaterThan(0)
    // The row's own text IS its accessible name — no `aria-label`, because a
    // tidier one names less than the row paints and axe calls that a
    // `label-content-name-mismatch`. So the assertion is that the name is the
    // content, and that the content carries the date.
    for (const r of rows) {
      expect(r.getAttribute('aria-label'), 'a label here would under-name the row').toBeNull()
      expect(r.textContent).toMatch(/\w{3}, \w{3} \d+/)
    }
  })

  it('shows the fields the month list never drew', async () => {
    const user = userEvent.setup()
    const { container } = mount()
    await user.click(railRow(GROUP_LABEL.log))
    const text = container.querySelector('[data-card="log"]')!.textContent ?? ''
    // The demo seeds mood, energy and drive on its cycle days; none of the
    // three has ever been readable back out of a past day.
    expect(text).toMatch(/mood \d\/5/)
    expect(text).toMatch(/energy \d\/5/)
  })
})

/**
 * THE MARK KEY · the glyphs the day list draws.
 *
 * `CycleMonth` renders a mucus glyph and an LH glyph with `aria-hidden` and an
 * `sr-only` phrase beside them, so a screen-reader user was told what `∴−`
 * means and a sighted one was not — the inverse of the report that created
 * the flag legend, in the same card.
 *
 * Asserted against the glyph maps in BOTH directions, which is the rule the
 * flag legend's own docstring states: a hand-written key is a copy that
 * drifts, and a key that has drifted is worse than none because it is
 * confidently wrong.
 */
describe('Cycle · every mark the day list can draw is decoded', () => {
  it('names each mucus stage and LH result, built from the maps', async () => {
    const user = userEvent.setup()
    const { container } = mount()
    await user.click(railRow(GROUP_LABEL.log))
    // Both keys live behind the one named row now.
    await user.click(screen.getByRole('button', { name: /flag colours/i }))
    const key = [...container.querySelectorAll('ul')]
      .map((u) => u.textContent ?? '')
      .filter((t) => t.includes('creamy') && t.includes('LH'))
      // The LAST such list: the key sits under the day list in Your log, and
      // the day list itself carries those words too.
      .pop()
    expect(key, 'the mark key renders').toBeTruthy()

    // `dry` renders a `·`, which at 13px is punctuation, and `not-taken`
    // renders nothing — neither is a mark anyone has to decode.
    for (const stage of Object.keys(MUCUS_GLYPH).filter((k) => k !== 'dry')) {
      expect(key, `no key row for mucus "${stage}"`).toContain(stage.replace('-', ' '))
    }
    for (const result of Object.keys(LH_GLYPH).filter((k) => k !== 'not-taken')) {
      expect(key, `no key row for LH "${result}"`).toContain(`LH ${result}`)
    }
    // And the glyphs themselves, or the key would name words with no marks.
    for (const g of [MUCUS_GLYPH.creamy, MUCUS_GLYPH['egg-white'], LH_GLYPH.peak]) {
      expect(key).toContain(g)
    }
  })
})

/**
 * EVERY OPTIONAL FIELD BELONGS TO A SECTION.
 *
 * Nine chip groups rendered as nine peers is the flat stack this grouping
 * replaced. The failure mode now is a *new* field added to one of the three
 * arrays with no `section`, which would render under no heading at all — or,
 * worse, under whichever heading happened to be last. A type makes the field
 * required; this makes sure the value is one the panel actually draws.
 */
describe('Cycle · the optional fields are three questions, not nine', () => {
  const ids = FIELD_SECTIONS.map((s) => s.id)

  it('files every field under a section the panel renders', () => {
    const all = [
      ...SCALE_FIELDS.map((f) => [f.key, f.section] as const),
      ...TAG_FIELDS.map((f) => [f.key, f.section] as const),
      ...CHIP_FIELDS.map((f) => [f.key, f.section] as const),
    ]
    expect(all.length).toBeGreaterThan(8)
    for (const [key, section] of all) {
      expect(ids, `${key} is filed under "${section}", which no section draws`).toContain(section)
    }
  })

  it('leaves no section empty, so no heading stands over nothing', () => {
    // A heading over an empty grid is the failure mode of grouping — the same
    // rule the rail's own count assertion exists for.
    const used = new Set([
      ...SCALE_FIELDS.map((f) => f.section),
      ...TAG_FIELDS.map((f) => f.section),
      ...CHIP_FIELDS.map((f) => f.section),
    ])
    for (const id of ids) expect(used, `section "${id}" has no fields`).toContain(id)
  })

  it('draws all three headings in the panel', async () => {
    const user = userEvent.setup()
    const { container } = mount()
    await user.click(within(logToday()).getByRole('button', { name: /mucus, LH/i }))
    for (const s of FIELD_SECTIONS) {
      expect(container.textContent, `"${s.title}" is not drawn`).toContain(s.title)
    }
  })
})

/**
 * A LOG ROW OPENS THE DAY, OVER THE LIST.
 *
 * It used to select the day and move the month cursor, leaving the reader to
 * find the act column — the other side of the page on a desktop, a collapsed
 * strip on a phone. Asked for as "just show me a new window with all the
 * information where I can edit all that information".
 *
 * The assertion that matters is not that a dialog appears: it is that the
 * dialog holds the SAME controls the act column does. A second editor would
 * drift from the first, which is the fault fixed in Pickleball this week.
 */
describe('Cycle · a log row opens that day in a window', () => {
  it('opens the picked day, with the real editor inside it', async () => {
    const user = userEvent.setup()
    const { container } = mount()
    await user.click(railRow(GROUP_LABEL.log))
    const rows = [...container.querySelectorAll<HTMLButtonElement>('[data-card="log"] button[aria-pressed]')]
    expect(rows.length).toBeGreaterThan(0)
    const label = rows[0].textContent ?? ''
    await user.click(rows[0])

    const dialog = await screen.findByRole('dialog')
    // Titled with the day it opened, because the list it came from shows thirty.
    expect(label).toContain(dialog.querySelector('h2')?.textContent ?? '@@')
    // The act column's own controls: a temperature input and the optional
    // fields disclosure. If these ever stop being `DayEditor`/`DayMore`, this
    // is the test that should fail.
    expect(within(dialog).getByRole('button', { name: /mucus, LH/i })).toBeInTheDocument()
    expect(dialog.querySelector('input')).not.toBeNull()
  })
})

/**
 * THE MONTH IS A CALENDAR, AND A DAY THAT HAS NOT HAPPENED IS NOT A ROW.
 *
 * The list this replaced drew 31 rows of which **13 were future days carrying
 * an invented cycle day** — `19 d21` through `31 d33`, counted forward past
 * the next period the same page estimates in zone 1. A prediction drawn as a
 * record, and pressable, which is the path by which a `period` flag reached a
 * day that had not happened and joined `avgCycleLength`.
 *
 * It sits in "Pick a day" beside "Log today" on a desktop: behind Cycle
 * details and a rail row it was three presses from the only editor a past day
 * had. So these scope to that card, and the first test says the move happened.
 *
 * Asserted on the ACCESSIBLE NAME rather than on a class or a colour: the
 * cell's `sr-only` sentence is its name, so these are the same strings a
 * screen-reader user hears, and they survive every restyling.
 */
describe('Cycle · the month calendar', () => {
  /** The "Pick a day" card, where the calendar is. No click needed to reach it. */
  async function logCard() {
    const card = screen.getByRole('heading', { name: 'Pick a day' }).closest('section') as HTMLElement
    expect(card, 'the Pick a day card renders').toBeTruthy()
    return card
  }

  /** Every cell of the grid — future ones are not buttons, so they are not here. */
  const cells = (card: HTMLElement) =>
    [...card.querySelectorAll('[aria-pressed]')].filter((b) => b.querySelector('.sr-only'))

  it('is on the first screen beside Log today, not behind Cycle details', async () => {
    const { container } = mount()
    const card = await logCard()
    expect(card.querySelector('.grid-cols-7'), 'no calendar in Pick a day').toBeTruthy()
    // One calendar on the page: two copies can disagree about the same month.
    expect(container.querySelectorAll('.grid-cols-7').length, 'more than one calendar').toBe(2) // header row + grid
    expect(logToday().querySelector('.grid-cols-7'), 'the calendar is in Log today').toBeNull()
  })

  it('never offers a day that has not happened', async () => {
    mount()
    const card = await logCard()
    const pressable = cells(card)
    expect(pressable.length, 'no pressable cells at all').toBeGreaterThan(0)
    for (const el of pressable) {
      const sr = el.querySelector('.sr-only')?.textContent ?? ''
      expect(sr, 'a future day reached the pressable set').not.toMatch(/not yet$/)
    }
  })

  it('draws the days still to come as dated and inert, not as empty days', async () => {
    // Pinned mid-month: on a month's last day there are no days still to come,
    // and this went red on 2026-10-31 with no change to the code. Only Date is
    // faked, so userEvent's timers are untouched.
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-10-15T12:00:00'))
    onTestFinished(() => { vi.useRealTimers() })
    mount()
    const card = await logCard()
    const notYet = [...card.querySelectorAll('.sr-only')]
      .map((s) => s.textContent ?? '')
      .filter((t) => t.endsWith('not yet'))
    // With today mid-month there are always some; and none of
    // them says "nothing logged", which is a claim about a day that happened.
    expect(notYet.length).toBeGreaterThan(0)
    for (const t of notYet) expect(t).not.toContain('nothing logged')
  })

  it('names each day with what is on it, so the cell is not colour alone', async () => {
    // Pinned late in a month: the seed puts the last period ~19 days back, so
    // on a month's first days it falls in the PREVIOUS month and the visible
    // calendar has none — red on 2026-11-01 with no change to the code.
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-10-25T12:00:00'))
    onTestFinished(() => { vi.useRealTimers() })
    mount()
    const card = await logCard()
    const named = [...card.querySelectorAll('.sr-only')].map((s) => s.textContent ?? '')
    // The seed flags a period every cycle and takes temperatures through it.
    expect(named.some((t) => t.includes('period')), 'no period day is named').toBe(true)
    expect(named.some((t) => /\d{2}\.\d+°/.test(t)), 'no temperature is named').toBe(true)
  })

  it('puts the tapped day in the editor beside it, so a past day is one press away', async () => {
    const user = userEvent.setup()
    mount()
    const card = await logCard()
    const cell = cells(card).find((c) => !c.hasAttribute('aria-current'))
    const name = cell!.querySelector('.sr-only')!.textContent!.split(' · ')[0].replace(/, nothing logged$/, '')
    await user.click(cell as HTMLElement)
    expect(screen.getByRole('heading', { name: `Log ${name}` })).toBeInTheDocument()
  })
})

/**
 * A DAY CAN SAY "NO PERIOD", AND A DAY CAN BE TAKEN BACK.
 *
 * Before, period and spotting were two checkboxes among five symptoms: a day
 * could record bleeding but never its absence, and an unticked box is also
 * what an unanswered day looks like. And nothing removed a day once logged.
 * Asserted on the JOURNAL, not the control (the controlled-input trap).
 */
describe('Cycle · recording a day', () => {
  type Day = { date: string; flags: string[]; flow?: string }
  const journal = () => (JSON.parse(localStorage.getItem('bujo:data')!) as { cycle: Day[] }).cycle

  it('writes no-period in place of period on a past day and drops the flow only a period day has', async () => {
    // Pinned late in a month so this cycle's period days are in view.
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-10-25T12:00:00'))
    onTestFinished(() => { vi.useRealTimers() })
    const user = userEvent.setup()
    mount()
    const card = screen.getByRole('heading', { name: 'Pick a day' }).closest('section') as HTMLElement
    const cell = [...card.querySelectorAll('button[aria-pressed]')]
      .find((b) => / · .*\bperiod\b/.test(b.textContent ?? '') && !/no period/.test(b.textContent ?? '')) as HTMLElement
    expect(cell, 'a seeded period day in view').toBeTruthy()
    await user.click(cell)
    const periods = journal().filter((c) => c.flags.includes('period')).length
    await user.click(within(logToday()).getByRole('button', { name: /^No period/ }))
    const after = journal()
    expect(after.filter((c) => c.flags.includes('period')).length, 'period not replaced').toBe(periods - 1)
    const written = after.filter((c) => c.flags.includes('no-period') && c.date < '2026-10-25')
    expect(written.some((c) => c.flags.includes('period')), 'both answers on one day').toBe(false)
    expect(written.every((c) => c.flow === undefined), 'flow kept on a no-period day').toBe(true)
  })

  it('never points the editor at a future day when the month moves forward', async () => {
    const user = userEvent.setup()
    mount()
    await user.click(screen.getByRole('button', { name: 'Next month' }))
    // It used to read "Log <the 1st of next month>" and write there.
    expect(screen.getByRole('heading', { name: 'Log today' })).toBeInTheDocument()
  })

  it('clears a day only after asking', async () => {
    const user = userEvent.setup()
    mount()
    const before = journal().length
    await user.click(within(logToday()).getByRole('button', { name: 'Clear this day' }))
    const dialog = await screen.findByRole('alertdialog')
    expect(journal().length, 'cleared before the answer').toBe(before)
    await user.click(within(dialog).getByRole('button', { name: 'Clear day' }))
    await waitFor(() => expect(journal().length).toBe(before - 1))
  })

  it('draws a logged no-period day and the estimates in words, not colour alone', async () => {
    // Pinned so the seed's day-6 "no period" and the next period estimate both
    // fall inside the visible month.
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-10-25T12:00:00'))
    onTestFinished(() => { vi.useRealTimers() })
    mount()
    const card = screen.getByRole('heading', { name: 'Pick a day' }).closest('section') as HTMLElement
    const named = [...card.querySelectorAll('.sr-only')].map((s) => s.textContent ?? '')
    expect(named.some((t) => t.includes('no period')), 'no logged no-period day').toBe(true)
    expect(named.some((t) => t.includes('fertile window, estimate')), 'no fertile estimate').toBe(true)
    // The key says the same in visible words.
    for (const w of ['Period, logged', 'No period, logged', 'Period, estimate', 'Fertile window, estimate']) {
      expect(card.textContent).toContain(w)
    }
  })

  it('puts the cycle day on the day being edited, once, not on all 31', async () => {
    mount()
    const dayLabels = (logToday().textContent ?? '').match(/day \d+/g) ?? []
    expect(dayLabels.length, 'the cycle day is drawn more than once').toBe(1)
  })
})

describe('Cycle · an early estimate says so in words', () => {
  function mountWith(trim: boolean) {
    const demo = generateDemoData()
    if (trim) {
      // Keep the last two period starts only: one finished cycle, one running.
      const starts = periodStarts(demo.cycle)
      demo.cycle = demo.cycle.filter((c) => c.date >= starts[starts.length - 2])
    }
    localStorage.setItem('bujo:data', JSON.stringify(demo))
    render(
      <NavProvider navigate={() => {}}><CursorProvider><ConfirmProvider><JournalProvider><Cycle /></JournalProvider></ConfirmProvider></CursorProvider></NavProvider>,
    )
    return screen.getByRole('heading', { name: 'Where you are' }).closest('section') as HTMLElement
  }

  it('names the one finished cycle beside "day N of about M"', () => {
    const where = mountWith(true)
    const now = within(where).getByText('Now').nextElementSibling as HTMLElement
    expect(now.textContent).toMatch(/day \d+ of about \d+/)
    expect(now.textContent).toContain('Early estimate: based on 1 cycle')
  })

  it('says nothing early once three cycles have finished', () => {
    const where = mountWith(false)
    expect(where.textContent).not.toContain('Early estimate')
  })
})

describe('Cycle · a History row opens its day', () => {
  it('opens the day window for ?on=, with Cycle details still shut', async () => {
    const day = generateDemoData().cycle.filter((c) => c.flags.includes('period')).at(-1)!.date
    window.history.replaceState(null, '', `/?view=cycle&on=${day}`)
    onTestFinished(() => window.history.replaceState(null, '', '/'))
    localStorage.setItem('bujo:data', JSON.stringify(generateDemoData()))
    render(<NavProvider navigate={() => {}}><CursorProvider><ConfirmProvider><JournalProvider><Cycle /></JournalProvider></ConfirmProvider></CursorProvider></NavProvider>)
    const dialog = await screen.findByRole('dialog')
    expect(dialog.querySelector('input'), 'the real editor').not.toBeNull()
    // `hidden`: the modal hides the page under it from the accessibility tree.
    expect(screen.getByRole('button', { name: 'Cycle details', hidden: true })).toHaveAttribute('aria-expanded', 'false')
  })
})

describe('Cycle · the log list and the calendar keep their own month', () => {
  it('opening a day from the list does not page the "Pick a day" calendar', async () => {
    const user = userEvent.setup()
    const { container } = mount()
    const pick = screen.getByRole('heading', { name: 'Pick a day' }).closest('section') as HTMLElement
    const shown = () => pick.querySelector('p.num')?.textContent
    await user.click(within(pick).getByRole('button', { name: 'Previous month' }))
    const before = shown()
    await user.click(railRow(GROUP_LABEL.log))
    const rows = [...container.querySelectorAll<HTMLButtonElement>('[data-card="log"] button[aria-pressed]')]
    // The newest row is this month, the calendar now shows last month.
    await user.click(rows[0])
    expect(await screen.findByRole('dialog')).toBeInTheDocument()
    expect(rows[0]).toHaveAttribute('aria-pressed', 'true')
    expect(shown(), 'the list paged the calendar').toBe(before)
  })
})

describe('Cycle on a phone', () => {
  // The failure: the phone opening on a four-fact box with four ⓘ and a month
  // switcher (~330px) above the log, and the day picked in a calendar a scroll
  // below the editor. One line of where you are, and the day strip on the log.
  it('picks the day to log in the strip above the editor, under one line of where you are', async () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: !q.includes('coarse'), media: q, addEventListener() {}, removeEventListener() {} }))
    onTestFinished(() => { vi.unstubAllGlobals() })
    const demo = generateDemoData()
    localStorage.setItem('bujo:data', JSON.stringify(demo))
    const user = userEvent.setup()
    render(
      <DeviceProvider><NavProvider navigate={() => {}}><CursorProvider><ConfirmProvider><JournalProvider>
        <Cycle />
      </JournalProvider></ConfirmProvider></CursorProvider></NavProvider></DeviceProvider>,
    )
    expect(screen.queryByText('Your average')).toBeNull()
    const strip = await screen.findByRole('radiogroup', { name: 'Day to log' })
    const withTemp = within(strip).getAllByRole('radio').find((r) => / degrees$/.test(r.textContent ?? ''))!
    // The mark is the chip's last line; the whole chip runs "Sun", "25", "97.39" together.
    const temp = withTemp.lastElementChild!.textContent!.match(/(\d+\.\d+)/)![1]
    await user.click(withTemp)
    expect(screen.getAllByDisplayValue(temp).length).toBeGreaterThan(0)
    // The optional half opens as a sheet, and the reference legend is off.
    expect(screen.queryByText('Flag colours & day marks')).toBeNull()
    await user.click(screen.getByRole('button', { name: /Mood, mucus, LH/ }))
    const sheet = screen.getByRole('dialog', { name: 'Mood, mucus, LH & more' })
    // The phone drawing (DayMorePhone): a sign is ONE tap on a segmented
    // row (a native select was two, and its list was reported slow).
    const mucus = within(sheet).getByRole('radiogroup', { name: 'Cervical mucus' })
    const current = within(mucus).queryByRole('radio', { checked: true })?.textContent
    // A value this day does not already hold, or the count below cannot move.
    const pick = current === 'dry' ? 'sticky' : 'dry'
    const count = () => (JSON.parse(localStorage.getItem('bujo:data')!) as { cycle: { mucus?: string }[] })
      .cycle.filter((p) => p.mucus === pick).length
    const before = count()
    await user.click(within(mucus).getByRole('radio', { name: pick }))
    // The JOURNAL, not the DOM: a no-op onChange must fail this (canary).
    await waitFor(() => expect(count()).toBe(before + 1))
    expect(within(mucus).getByRole('radio', { name: pick }).getAttribute('aria-checked')).toBe('true')
    // A scale is one radiogroup row whose options carry the words.
    expect(within(sheet).getByRole('radiogroup', { name: /^Mood, 1 low to 5 great$/ })).toBeTruthy()
    expect(within(sheet).getByRole('radio', { name: '5 great' })).toBeTruthy()
  })
})
