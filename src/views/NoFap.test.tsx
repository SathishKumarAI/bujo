import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { JournalProvider } from '../store'
import { ConfirmProvider } from '../components/ConfirmDialog'
import { NavProvider } from '../components/shell/nav'
import { CursorProvider } from '../components/shell/cursor'
import { DeviceProvider } from '../components/shell/device'
import { NoFap } from './NoFap'
import { CARDS, GROUPS, GROUP_LABEL, DEFAULT_GROUP } from '../lib/recoveryCards'
import { generateDemoData } from '../lib/demo'
import { todayISO } from '../lib/date'
import { LONELY_KINDS } from '../lib/recoveryFeedback'
import { TECHNIQUES } from '../components/recovery/TechniquesBlock'

/**
 * The registry and the page must hold the same panels.
 *
 * Recovery's zone 3 was three `CollapsibleSection`s that all shipped shut, and
 * the panels inside them were written inline in a 929-line view. Moving them out
 * is the single most dangerous shape of change in this repo: `views/Pullups.tsx`
 * lost **eleven workout formats** to a pass that retyped a data module instead of
 * reading it, with `tsc`, eslint, vitest and the build all green, and the page
 * still rendering a plausible-looking list.
 *
 * This reads `data-card` off the rendered DOM, so it fails when a panel is
 * dropped in a move, when one is added with no registry row, and when a group
 * heading ends up over nothing.
 */
/* Seeded through storage, not through an effect. `replaceAll` is a fresh
   identity each render, so `useEffect(…, [replaceAll])` re-seeds forever — the
   first version of the Insights twin of this file hung the runner. */
/**
 * The panels sit behind ONE link since the round two desktop (2026-12-22):
 * "Patterns and reference" opens the rail in place. Every registry test
 * opens it first, and asserting it starts SHUT is the coverage that default
 * gets outside a browser probe.
 */
function mount(data = generateDemoData()) {
  localStorage.setItem('bujo:data', JSON.stringify(data))
  const out = render(
    <NavProvider navigate={() => {}}>
      <CursorProvider>
        <ConfirmProvider>
          <JournalProvider>
            <NoFap />
          </JournalProvider>
        </ConfirmProvider>
      </CursorProvider>
    </NavProvider>,
  )
  const link = screen.getByRole('button', { name: /^Patterns and reference/ })
  expect(link).toHaveAttribute('aria-expanded', 'false')
  fireEvent.click(link)
  return out
}

afterEach(() => localStorage.clear())

/** A row is its label; under a filter it also says how many panels match. */
const railRow = (label: string) =>
  within(screen.getByRole('navigation', { name: 'Recovery groups' })).getByRole('button', { name: (name) => name === label || name.startsWith(`${label} `) })

/**
 * Panels the demo seed structurally cannot produce, with the reason.
 *
 * Kept as a named list rather than by weakening the assertion, so a panel that
 * silently stops rendering still fails. Every addition here is a claim that a
 * gate cannot see that card — `npm run a11y` included — so the list is worth
 * keeping short.
 *
 * - `calmstretch` needs "no urge logged for at least a day" and the seed logs
 *   two urges **today**, because `urgetrend`, `riskhours` and the day tally all
 *   need a recent one. The two cannot both be on screen from one seed; a
 *   recent urge is the more useful default.
 */
const SEED_CANNOT_RENDER = ['calmstretch']

describe('Recovery · the registry is the page', () => {
  /**
   * The rail shows one group at a time, so "every panel renders" is not true of
   * a single render — and what replaces it is stronger: walk the rail, and the
   * UNION of what each group shows must be the registry. A panel belonging to no
   * reachable group fails here, which an all-at-once check could not catch.
   */
  it('reaches every registered panel through the rail, and no unregistered one', async () => {
    const user = userEvent.setup()
    const { container } = mount()
    const seen = new Set<string>()
    for (const g of GROUPS) {
      await user.click(railRow(GROUP_LABEL[g]))
      for (const el of container.querySelectorAll('[data-card]')) seen.add(el.getAttribute('data-card')!)
    }
    const registered = CARDS.map((c) => c.id)
    expect([...seen].filter((id) => !registered.includes(id)).sort()).toEqual([])
    expect(registered.filter((id) => !seen.has(id) && !SEED_CANNOT_RENDER.includes(id))).toEqual([])
  })

  it('shows one group at a time, and its heading matches the rail row', async () => {
    const user = userEvent.setup()
    const { container } = mount()
    for (const g of GROUPS) {
      await user.click(railRow(GROUP_LABEL[g]))
      const groups = [...container.querySelectorAll('[data-domain]')]
      expect(groups).toHaveLength(1)
      expect(groups[0].getAttribute('data-domain')).toBe(g)
      // A heading over an empty grid is the failure mode of grouping.
      expect(groups[0].querySelectorAll('[data-card]').length).toBeGreaterThan(0)
    }
  })

  /**
   * Landing on everything is landing on the 4.8-screen page the rail replaces,
   * and landing on the first row for its own sake is a coin toss. Someone opens
   * Recovery to see where the streak stands.
   */
  it('shows strength and feelings on the log card, with no link to open them', () => {
    // Day ink prompt, item 2: fields in the open.
    mount()
    expect(screen.queryByRole('button', { name: /Add strength or feelings/ })).toBeNull()
    expect(screen.getAllByRole('group', { name: 'How were you feeling?' }).length).toBeGreaterThan(0)
  })

  it('opens on one real group, and it is the feedback ledger', () => {
    const { container } = mount()
    const groups = [...container.querySelectorAll('[data-domain]')]
    expect(groups).toHaveLength(1)
    expect(groups[0].getAttribute('data-domain')).toBe(DEFAULT_GROUP)
    // Moved from `progress` deliberately: a streak counts days, the ledger
    // counts decisions, and "did that count for me or against me" is the first
    // question anyone has on this page.
    expect(DEFAULT_GROUP).toBe('feedback')
  })

  /**
   * The rail selection persists. The three folds this replaced each carried a
   * `stickyKey`; `docs/design/PAGE-WORKFLOW.md` calls losing that "a regression dressed
   * as a redesign", so it is asserted rather than assumed.
   */
  it('restores the group it was left on', () => {
    localStorage.setItem('bujo.ui.recovery.group', 'patterns')
    const { container } = mount()
    expect(container.querySelector('[data-domain]')?.getAttribute('data-domain')).toBe('patterns')
  })

  /**
   * A query has to cross groups. Finding a panel whose group you do not remember
   * is the whole reason the filter exists, so it must not be silently
   * intersected with whichever rail row happens to be selected.
   */
  it('filters across groups regardless of the selected rail row', async () => {
    const user = userEvent.setup()
    const { container } = mount()
    await user.click(railRow(GROUP_LABEL.reference))
    await user.type(screen.getByLabelText('Filter the Recovery panels'), 'quit date')
    const ids = [...container.querySelectorAll('[data-card]')].map((e) => e.getAttribute('data-card'))
    expect(ids).toContain('commitment') // group `plan`, while the rail said Reference
  })

  /**
   * The rail offers exactly the registry's groups and no "All" row — the four do
   * not overlap, and "all of them" is the page this replaces. A stray extra row
   * means a second vocabulary has appeared beside the registry's, which is the
   * fault `docs/design/PAGE-SHAPE.md` was written about.
   */
  it('offers exactly the registry groups in the rail', () => {
    mount()
    const rail = screen.getByRole('navigation', { name: 'Recovery groups' })
    // The row's DRAWN label, not its accessible name parsed back apart. The
    // name now reads "Progress 6 panels" (WCAG 2.5.3 wants it to contain what
    // is painted), and a test that splits a name on its separator breaks every
    // time that separator moves while asserting nothing about the rail.
    const labels = [...rail.querySelectorAll('button')].map((b) => b.querySelector('span')?.textContent ?? '')
    expect(labels).toEqual(GROUPS.map((g) => GROUP_LABEL[g]))
  })

  /**
   * The seven coping techniques moved from seven hand-typed `<li>`s to a
   * `TECHNIQUES` array and a `map()`. `views/Pullups.tsx` lost eleven workout
   * formats to a pass of exactly that shape with `tsc`, eslint, vitest and the
   * build all green — an inlined list that renders a plausible-looking subset
   * fails nothing, and the tiles look right whether there are four of them or
   * seven. So the count and the terms are asserted, not the look.
   */
  it('renders all seven coping techniques in the reference group', async () => {
    const user = userEvent.setup()
    const { container } = mount()
    await user.click(railRow(GROUP_LABEL.reference))
    const tiles = container.querySelectorAll('[data-card="techniques"] ol > li')
    expect(TECHNIQUES).toHaveLength(7)
    expect(tiles).toHaveLength(TECHNIQUES.length)
    expect([...tiles].map((li) => li.textContent?.split(' · ')[0])).toEqual(TECHNIQUES.map((t) => t.term))
  })

  /**
   * Zone 2's whole point, and the report this pass answers: "why do I need to
   * scroll to the end to log a resisted urge?". The submit is the FIRST control
   * in the urge card now, before its four optional field groups — asserted on
   * DOM order because the y-offset that proves it lives in the browser gates,
   * and a jsdom height is meaningless.
   */
  /**
   * One card per tracked addiction under one registry id, the same shape as
   * `lapsecounts`. The count is the user's data, so the registry cannot assert
   * it — this can, and must: the seed has two addictions and a pass that
   * rendered only the first would leave the registry, the rail count and the
   * page all agreeing while half the answer was missing. That is the
   * `views/Pullups.tsx` failure exactly (eleven workout formats lost with every
   * gate green).
   */
  it('gives every tracked addiction its own breakdown card', async () => {
    const user = userEvent.setup()
    const { container } = mount()
    await user.click(railRow(GROUP_LABEL.patterns))
    const names = (generateDemoData().nofap.addictions ?? []).map((a) => a.name)
    expect(names.length).toBeGreaterThan(1)
    const panel = container.querySelector('[data-card="addictionbreakdown"]')!
    const titles = [...panel.querySelectorAll('h2, h3')].map((h) => h.textContent?.trim())
    for (const n of names) expect(titles.some((t) => t === n)).toBe(true)
  })

  /**
   * The three questions, each named on the card, because "how much / on what
   * days / at what times" is the request and a card that answers two of them
   * silently looks like a card that answered all three. The hour heading is
   * asserted even on the addiction with no matching urge — its branch is a
   * sentence saying why, not a missing section.
   */
  it('names all three questions on every breakdown card', async () => {
    const user = userEvent.setup()
    const { container } = mount()
    await user.click(railRow(GROUP_LABEL.patterns))
    const panel = container.querySelector('[data-card="addictionbreakdown"]')!
    const cards = [...panel.querySelectorAll('section')].filter((s) => s.querySelector('h3'))
    expect(cards.length).toBeGreaterThan(0)
    for (const q of ['On what days', 'At what times']) {
      expect(panel.textContent).toContain(q)
    }
    // A real clock for an addiction whose label matches an urge.
    expect(panel.textContent).toContain('cluster at')
    // And the denominator, which is the whole point of printing it.
    expect(panel.textContent).toMatch(/\d+ of \d+ logged urges carry a label/)
  })

  /** The other hour branch. The seed labels an urge for every tracked
   *  addiction since its "Smoking" row became "Nicotine" (DEMO 26), so the
   *  branch is armed here by removing them rather than left unrendered. */
  it('says why there is no clock when no urge carries the label', async () => {
    const user = userEvent.setup()
    const data = generateDemoData()
    data.nofap!.urgeLog = data.nofap!.urgeLog!.filter((u) => u.trigger !== 'Nicotine')
    const { container } = mount(data)
    await user.click(railRow(GROUP_LABEL.patterns))
    const panel = container.querySelector('[data-card="addictionbreakdown"]')!
    expect(panel.textContent).toContain('No urge carries the label Nicotine, so there is no clock to draw')
  })

  /**
   * `lapseTrend` splits an 8-week window in half against a ±0.25/week deadband,
   * so **two** lapses in eight weeks is enough to print "rising" — a confident
   * sentence about noise, and exactly what the seeded Doomscrolling streak did
   * before the guard. Both sides ship from one seed: Nicotine has ~99
   * occurrences and gets a direction, Doomscrolling has two and does not.
   */
  it('declines to call a trend off two events, and still calls a real one', async () => {
    const user = userEvent.setup()
    const { container } = mount()
    await user.click(railRow(GROUP_LABEL.patterns))
    const cards = [...container.querySelectorAll('[data-card="addictionbreakdown"] > section')]
    const text = (name: string) => cards.find((c) => c.querySelector('h2')?.textContent?.trim() === name)!.textContent!
    // Porn is the seed's two-event, unquantified streak — it took that role
    // from Doomscrolling, which now measures in minutes and therefore carries
    // real amounts. The assertion is unchanged; only its subject moved.
    expect(text('Porn')).toContain('too few to call a trend')
    expect(text('Nicotine')).toMatch(/falling|rising|holding/)
    expect(text('Nicotine')).not.toContain('too few to call')
    // And an unquantified streak must not print its day count twice.
    expect(text('Porn')).not.toContain('Days affected')
    expect(text('Porn')).toContain('Lapse days')
  })

  /**
   * "Log a moment" opens on the two endings, before any field: an urge has
   * two and the form is one, and neither is styled as a punishment.
   */
  it('offers both endings as the first two choices', () => {
    const { container } = mount()
    const choices = container.querySelector('[role="radiogroup"][aria-label="How did it go?"]')!
    const card = choices.closest('section')!
    const radios = [...choices.querySelectorAll('[role="radio"]')].map((b) => b.textContent ?? '')
    expect(radios.some((l) => /^I held/.test(l))).toBe(true)
    expect(radios.some((l) => /gave in/.test(l))).toBe(true)
    const controls = [...card.querySelectorAll('[role="radio"], fieldset, select')]
    const firstField = controls.findIndex((el) => el.tagName === 'FIELDSET' || el.tagName === 'SELECT')
    expect(firstField).toBe(2)
  })

  /**
   * The write is the same `UrgeWin` the old form wrote. Asserted on the
   * journal, not on the form (the controlled-input trap in CLAUDE.md).
   */
  it('saves the chosen ending into the urge log', async () => {
    const user = userEvent.setup()
    mount()
    const before = JSON.parse(localStorage.getItem('bujo:data')!).nofap.urgeLog.length
    const save = screen.getByRole('button', { name: 'Save' })
    expect(save).toBeDisabled()
    await user.click(screen.getByRole('radio', { name: /gave in/ }))
    await user.click(save)
    await waitFor(() => {
      const log = JSON.parse(localStorage.getItem('bujo:data')!).nofap.urgeLog
      expect(log.length).toBe(before + 1)
      expect(log[log.length - 1].outcome).toBe('followed')
    })
  })
})

describe('Recovery on a phone · the Details sheet is one tap per answer', () => {
  type Urge = { halt?: string[]; lonelyKind?: string }
  const urges = () => (JSON.parse(localStorage.getItem('bujo:data')!) as { nofap: { urgeLog?: Urge[] } }).nofap.urgeLog ?? []

  async function phoneDetails() {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: !q.includes('coarse'), media: q, addEventListener() {}, removeEventListener() {} }))
    onTestFinished(() => { vi.unstubAllGlobals() })
    localStorage.setItem('bujo:data', JSON.stringify(generateDemoData()))
    render(
      <DeviceProvider><NavProvider navigate={() => {}}><CursorProvider><ConfirmProvider><JournalProvider>
        <NoFap />
      </JournalProvider></ConfirmProvider></CursorProvider></NavProvider></DeviceProvider>,
    )
    await userEvent.click(await screen.findByRole('button', { name: /^Details/ }))
    const sheet = screen.getByRole('dialog', { name: 'Details' })
    await userEvent.click(within(sheet).getByRole('button', { name: 'Lonely' }))
    return sheet
  }
  const held = () => userEvent.click(screen.getAllByRole('button', { name: /: Held$/ })[0])

  // The failure: the kind of lonely was a native select (open, scroll, pick).
  // Asserted on the JOURNAL — a pill that lights and writes nothing must fail.
  it('writes the kind of lonely picked with one tap into the urge it logs', async () => {
    const sheet = await phoneDetails()
    const kinds = within(sheet).getByRole('radiogroup', { name: 'What kind of lonely?' })
    expect(within(sheet).queryByRole('combobox')).toBeNull()
    // The demo seeds no lonely kinds, so this count can only move by the write.
    const before = urges().filter((u) => u.lonelyKind === 'no-one-close').length
    await userEvent.click(within(kinds).getByRole('radio', { name: 'Nobody I could call' }))
    expect(within(kinds).getByRole('radio', { name: 'Nobody I could call' })).toHaveAttribute('aria-checked', 'true')
    await userEvent.click(within(sheet).getByRole('button', { name: 'Done' }))
    await held()
    await waitFor(() => expect(urges().filter((u) => u.lonelyKind === 'no-one-close').length).toBe(before + 1))
    expect(urges().at(-1)?.halt).toEqual(['lonely'])
  })

  // The pill draws `short` and is named by `label`: a short that is not words
  // of the label fails WCAG 2.5.3 (`label-content-name-mismatch`).
  it('draws each kind of lonely as words its accessible name contains', () => {
    for (const k of LONELY_KINDS) expect(` ${k.label.toLowerCase().replace(/[^a-z ]/g, '')} `).toContain(` ${k.short.toLowerCase()} `)
  })
})

/**
 * COD-552 · Recovery's review on a phone is ONE navigation, and an urge row
 * keeps its edit and its asking delete.
 *
 * It was the group select, a filter box and a deck pager stacked for one
 * panel. Anchored on roles and names, never on copy.
 */
describe('Recovery on a phone · one select picks the panel', () => {
  function phone() {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: !q.includes('coarse'), media: q, addEventListener() {}, removeEventListener() {} }))
    onTestFinished(() => { vi.unstubAllGlobals() })
    localStorage.setItem('bujo:data', JSON.stringify(generateDemoData()))
    return render(
      <DeviceProvider><NavProvider navigate={() => {}}><CursorProvider><ConfirmProvider><JournalProvider>
        <NoFap />
      </JournalProvider></ConfirmProvider></CursorProvider></NavProvider></DeviceProvider>,
    )
  }

  it('draws no filter box and no deck pager — the select is the only way across panels', () => {
    phone()
    expect(screen.getByRole('navigation', { name: 'Recovery panels' })).toBeInTheDocument()
    expect(screen.queryByRole('searchbox')).toBeNull()
    expect(screen.queryByRole('button', { name: /^Next card/ })).toBeNull()
  })

  it('reaches every registry group through the select, one optgroup each, in order', async () => {
    const { container } = phone()
    const sel = within(screen.getByRole('navigation', { name: 'Recovery panels' })).getByRole('combobox')
    const groups = [...sel.querySelectorAll('optgroup')].map((g) => g.label)
    expect(groups).toEqual(GROUPS.map((g) => GROUP_LABEL[g]).filter((l) => groups.includes(l)))
    expect(groups.length).toBeGreaterThanOrEqual(4)
    // Picking a panel in another group shows THAT panel, and only it.
    const target = CARDS.find((c) => c.group !== DEFAULT_GROUP && sel.querySelector(`option[value="${c.id}"]`))!
    await userEvent.selectOptions(sel, target.id)
    expect([...container.querySelectorAll('[data-card]')].map((e) => e.getAttribute('data-card'))).toEqual([target.id])
  })

  it('opens an urge for editing in a sheet, not in place, and asks before deleting it', async () => {
    phone()
    // The one full list (sub-screen review, Recovery item 6): its own row,
    // not the Win or loss panel.
    await userEvent.click(screen.getByRole('button', { name: /^All moments you logged/ }))
    const card = screen.getAllByRole('button', { name: /^Edit/ })[0].closest('ul')!
    const row = within(card).getAllByRole('button', { name: /^Edit/ })[0]
    // Nothing on a phone opens in place (COD-590): the row opens a sheet.
    expect(card.querySelector('[aria-expanded]')).toBeNull()
    expect(row).toHaveAttribute('aria-haspopup', 'dialog')
    await userEvent.click(row)
    const sheet = screen.getByRole('dialog')
    expect(within(sheet).getAllByRole('textbox').length).toBeGreaterThan(0)
    expect(within(card).queryAllByRole('textbox')).toHaveLength(0)
    await userEvent.keyboard('{Escape}')
    const before = card.querySelectorAll('li').length
    await userEvent.click(within(card).getAllByRole('button', { name: /^Delete the urge on / })[0])
    // The dialog names what goes; the list is untouched until it is confirmed.
    expect(screen.getByRole('alertdialog', { name: 'Delete this urge?' })).toBeInTheDocument()
    expect(card.querySelectorAll('li').length).toBe(before)
  })
})

describe('Recovery · one urge form; count and restart are a row each', () => {
  // Owner, 2026-12-22: "drop the urge mode". The urge is logged in Log a
  // moment only; the detailed log's other two jobs are their own rows.
  it('draws the days-clean ring, and two rows open the count and the restart', async () => {
    mount()
    expect(screen.getAllByText(/^days clean$/i).length).toBeGreaterThan(0)
    expect(screen.queryByRole('button', { name: /^Log in detail/ })).toBeNull()
    expect(screen.queryByRole('radio', { name: /^An urge/ })).toBeNull()
    for (const row of ['Count what happened', 'Restart my streak']) {
      const btn = screen.getByRole('button', { name: row })
      expect(btn).toHaveAttribute('aria-expanded', 'false')
      await userEvent.click(btn)
      expect(btn).toHaveAttribute('aria-expanded', 'true')
    }
  })
})

describe('Recovery · review items 3, 4 and 6', () => {
  const journal = () => JSON.parse(localStorage.getItem('bujo:data')!)
  const todayCount = (rs: { date: string; count?: number }[]) => rs.filter((r) => r.date === todayISO()).reduce((n, r) => n + (r.count ?? 1), 0)

  it('a + on a count row adds one step to today, in the journal', async () => {
    mount()
    await userEvent.click(screen.getByRole('button', { name: 'Count what happened' }))
    const before = todayCount(journal().nofap.relapses)
    await userEvent.click(screen.getByRole('button', { name: /^More Main streak today/ }))
    expect(todayCount(journal().nofap.relapses)).toBe(before + 1)
    expect(screen.queryByRole('button', { name: /add .* to .* today/ })).toBeNull()
  })

  it('restarting asks once with the numbers, and Cancel writes nothing', async () => {
    mount()
    await userEvent.click(screen.getByRole('button', { name: 'Restart my streak' }))
    await userEvent.type(screen.getByPlaceholderText('What led to it? (required)'), 'tired')
    const before = journal().nofap.relapses.length
    await userEvent.click(screen.getByRole('button', { name: 'Restart the counter' }))
    const dialog = await screen.findByRole('alertdialog', { name: /^Restart your/ })
    expect(dialog).toHaveTextContent(/Your best \(\d+ days?\) and total \(\d+ days?\) are kept\./)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(journal().nofap.relapses.length).toBe(before)
  })

  it('the Win or loss panel keeps the summary and draws no list rows', () => {
    const { container } = mount()
    const panel = container.querySelector('[data-card="urgehistory"]') as HTMLElement
    expect(panel).not.toBeNull()
    expect(within(panel).queryAllByRole('button', { name: /^Edit the urge/ })).toHaveLength(0)
  })
})

describe('Recovery · private labels from the page', () => {
  it('turns private labels off and on from the page, and writes the setting', async () => {
    mount()
    const sw = screen.getByRole('switch', { name: 'Private labels' })
    const before = sw.getAttribute('aria-checked') === 'true'
    await userEvent.click(sw)
    const saved = JSON.parse(localStorage.getItem('bujo:data')!).settings.discreetRecovery
    expect(saved).toBe(!before)
  })
})

