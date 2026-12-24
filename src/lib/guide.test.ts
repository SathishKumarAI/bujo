import { describe, expect, it } from 'vitest'
import { ENTRIES, GUIDE, TUTORIALS, UNGUIDED, guideByGroup, plainStep, pressed, searchGuide } from './guide'
import { SECTIONS } from '../components/shell/sections'
import { VIEW_CHROME, type ViewId } from '../components/shell/viewChrome'

/**
 * These are the tests that make the guide worth reading.
 *
 * The page it replaces was hand-written prose naming fifteen of twenty-four
 * screens, and nothing failed when a screen was added — an undocumented page
 * looks exactly like a page nobody needed documented. Coverage is asserted in
 * both directions so neither adding a view nor retiring one can pass silently.
 */

// Minus `UNGUIDED`: Insights' category tabs are nav tabs that its one entry
// documents, and each exemption there carries its reason.
const NAV_VIEWS = SECTIONS.flatMap((s) => s.tabs.map((t) => t.view)).filter((v) => !UNGUIDED.includes(v))

describe('guide coverage', () => {
  it('documents every view reachable from the nav', () => {
    const covered = new Set(GUIDE.map((c) => c.view))
    const missing = NAV_VIEWS.filter((v) => !covered.has(v))
    expect(missing, `add a guide entry in lib/guide.ts for: ${missing.join(', ')}`).toEqual([])
  })

  it('documents every view in VIEW_CHROME except the ones explicitly excluded', () => {
    const covered = new Set(GUIDE.map((c) => c.view))
    const missing = (Object.keys(VIEW_CHROME) as ViewId[]).filter(
      (v) => !covered.has(v) && !UNGUIDED.includes(v),
    )
    expect(
      missing,
      `either write a guide entry for these, or add them to UNGUIDED with a reason: ${missing.join(', ')}`,
    ).toEqual([])
  })

  it('has no entry for a view that no longer exists', () => {
    const real = new Set(Object.keys(VIEW_CHROME))
    const orphans = Object.keys(ENTRIES).filter((v) => !real.has(v))
    expect(orphans, `retired views still carrying guide prose: ${orphans.join(', ')}`).toEqual([])
  })

  it('never restates what VIEW_CHROME already says', () => {
    // `what` must BE the chrome blurb, not a second copy of it. A paraphrase
    // here is the drift this module exists to prevent.
    for (const card of GUIDE) expect(card.what).toBe(VIEW_CHROME[card.view].help)
  })
})

describe('guide entries', () => {
  it('gives every card a why and at least two how-steps, with the [names] taken out', () => {
    for (const card of GUIDE) {
      expect(card.why.length, `${card.view} why`).toBeGreaterThan(20)
      expect(card.how.length, `${card.view} how`).toBeGreaterThanOrEqual(2)
      for (const step of card.how) expect(step, `${card.view} step`).not.toMatch(/[[\]]/)
    }
  })

  // Task 14: the panel is one screen, so the sections have ceilings. "Points,
  // not paragraphs" (CLAUDE.md) asserted the `pickleballAcademy.test.ts` way: a
  // count, a floor per point, and no point that copies another. The floor is 11
  // characters, not 12: the task's own text has "Press Save." and "Try it once.".
  it('gives every entry one sentence of why, two or three steps and four words at most', () => {
    for (const [view, e] of Object.entries(ENTRIES)) {
      expect(e.why.trim().split(/(?<=[.!?])\s+/), `${view} why is one sentence`).toHaveLength(1)
      expect(e.how.length, `${view} how`).toBeGreaterThanOrEqual(2)
      expect(e.how.length, `${view} how`).toBeLessThanOrEqual(3)
      expect((e.words ?? []).length, `${view} words`).toBeLessThanOrEqual(4)
      const points = [e.why, ...e.how.map(plainStep)]
      for (const p of points) expect(p.trim().length, `${view}: "${p}"`).toBeGreaterThanOrEqual(11)
      expect(new Set(points.map((p) => p.toLowerCase())).size, `${view} repeats a point`).toBe(points.length)
      for (const [w, means] of e.words ?? []) {
        expect(w.length, `${view} word`).toBeGreaterThan(1)
        expect(means.length, `${view}: ${w}`).toBeGreaterThanOrEqual(8)
      }
    }
  })

  // The names gate (`scripts/page-help-names.mjs`) reads the names from the
  // panel's bold text, so a broken bracket would hide a name from it.
  it('marks each named control with a closed pair of brackets', () => {
    expect(pressed('Press [Move to today], [Tomorrow] or [Drop selected].')).toEqual(['Move to today', 'Tomorrow', 'Drop selected'])
    for (const [view, e] of Object.entries(ENTRIES)) {
      for (const step of e.how) expect(plainStep(step), `${view}: "${step}"`).not.toMatch(/[[\]]/)
    }
  })

  // The tutorials taught the same retired screens ("t buy milk" codes, glyph
  // clicking, "no separate checkbox", "Trackers → add habit"), so they are
  // held to the same list. "Export JSON" too: the button says Save a copy now.
  it('names no control the screens no longer have (lib/guide.ts said "no checkbox" and an add bar)', () => {
    const banned = /checkbox|dot grid|glyph|Trackers|bullet grammar|"[ten] |\bt buy\b|Export JSON|\u2014|\u2013/
    const entries = Object.values(ENTRIES).flatMap((e) => [e!.why, ...e!.how, ...(e!.words ?? []).flat()]).join(' ')
    const tutorials = TUTORIALS.flatMap((t) => [t.title, t.blurb, ...t.steps.flatMap((s) => [s.title, ...s.body])]).join(' ')
    expect(banned.test('Click the · glyph. Type "t buy milk".'), 'the pattern still matches a known bad line').toBe(true)
    expect(entries).not.toMatch(banned)
    expect(tutorials).not.toMatch(banned)
    expect(TUTORIALS.flatMap((t) => t.steps).filter((s) => s.to === 'trackers')).toEqual([])
  })

  // Task 9 renamed these on screen. A person who remembers the old name
  // still has to land on the page that has the control.
  it('finds each control by the words it had before plain words', () => {
    const old: [string, ViewId][] = [
      ['Export JSON', 'settings'], ['Import JSON', 'settings'], ['Backup integrity', 'settings'],
      ['checksum', 'settings'], ['Push to cloud', 'settings'], ['Pull from cloud', 'settings'],
      ['Private and local-first', 'settings'], ['Task migrated', 'plan'], ['HALT check', 'recovery'],
      ['Hypertrophy', 'program'], ['Tap to log a slip', 'recovery'],
    ]
    for (const [q, view] of old) expect(searchGuide(q).map((c) => c.view), q).toContain(view)
  })

  it('titles and nav labels come from the app, not from this file', () => {
    // `gym` is the case that catches a hand-typed label: its tab label is
    // "Strength" in the nav while the view id says otherwise. (It was `nofap`
    // until that id became `recovery` and stopped disagreeing.)
    const strength = GUIDE.find((c) => c.view === 'gym')
    expect(strength?.navLabel).toBe('Strength')
    expect(strength?.title).toBe(VIEW_CHROME.gym.title)
  })

  it('groups every card under a real nav section, in nav order', () => {
    const groups = guideByGroup()
    expect(groups.map((g) => g.id)).toEqual(['today', 'plan', 'body', 'mind', 'insights', 'setup'])
    expect(groups.flatMap((g) => g.cards).length).toBe(GUIDE.length)
  })

  it('puts Home workout under Body', () => {
    expect(GUIDE.find((c) => c.view === 'homeworkout')?.group).toBe('body')
  })

  it('draws each view once — a hand-appended view that later became a tab drew twice (COD-564)', () => {
    const views = GUIDE.map((c) => c.view)
    expect(views.filter((v, i) => views.indexOf(v) !== i)).toEqual([])
  })
})

describe('searchGuide', () => {
  it('returns everything for an empty query', () => {
    expect(searchGuide('')).toHaveLength(GUIDE.length)
    expect(searchGuide('   ')).toHaveLength(GUIDE.length)
  })

  it('finds a page by a word that appears in no title', () => {
    // "backup" is the word a frightened user types. It is in Settings' how and
    // keywords, and in no page title anywhere.
    expect(searchGuide('backup').map((c) => c.view)).toContain('settings')
  })

  it('requires all words, across any field', () => {
    const hits = searchGuide('log workout').map((c) => c.view)
    expect(hits).toContain('fitness')
    // A phrase no card satisfies in full returns nothing rather than everything.
    expect(searchGuide('backup pickleball ladder')).toEqual([])
  })

  it('is case-insensitive', () => {
    expect(searchGuide('HABIT').length).toBe(searchGuide('habit').length)
  })
})

describe('tutorials', () => {
  it('has three tracks at three time-scales', () => {
    expect(TUTORIALS.map((t) => t.id)).toEqual(['first-five-minutes', 'first-week', 'first-month'])
  })

  it('points every step that names a screen at a real view', () => {
    for (const t of TUTORIALS) {
      expect(t.steps.length, t.id).toBeGreaterThanOrEqual(4)
      for (const s of t.steps) {
        if (s.to) expect(VIEW_CHROME[s.to], `${t.id} → ${s.to}`).toBeDefined()
        expect(s.body.join(' ').length, `${t.id} · ${s.title}`).toBeGreaterThan(40)
      }
    }
  })

  it('ends the first-run track on the backup step', () => {
    // The one instruction whose absence loses data. If a later edit reorders
    // these steps, it should have to say so here.
    const last = TUTORIALS[0].steps.at(-1)
    expect(last?.to).toBe('settings')
    expect(last?.title.toLowerCase()).toContain('backup')
  })
})
