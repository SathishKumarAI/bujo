import { describe, expect, it } from 'vitest'
import { generateDemoData } from './demo'
import { seedJournal } from './storage'
import { isViewShown, switchOf, TRACKS, TRACK_CHOICES } from './trackChoices'
import { searchGuide } from './guide'
import { searchJournal } from './journalSearch'
import { PHONE_SECTIONS, SECTIONS, gatesOf, sectionsShown, tabsOf, EXTRA_JUMPS } from '../components/shell/sections'
import { VIEW_CHROME, type ViewId } from '../components/shell/viewChrome'
import { nextUps } from '../views/today/nextUp'
import { recommendations } from './recommend'
import type { Settings } from './types'

/**
 * SETTINGS › WHAT TO TRACK, at the selector level. The failures: a page that
 * is off still offered by a menu, a search or Today; an old journal that
 * loses a page; and a rule that hides Today, Settings or Help.
 */
const habitsMood = (s: Settings): Settings => ({ ...s, tracks: ['habits', 'mood'], cycleTrackerEnabled: false, nofapEnabled: false })
const ON: ViewId[] = ['today', 'today-checkin', 'today-notes', 'today-trends', 'trackers', 'insights', 'insights-habits', 'insights-mood', 'insights-records', 'settings', 'help', 'kitchen-sink']
const ALL_VIEWS = Object.keys(VIEW_CHROME) as ViewId[]

describe('isViewShown', () => {
  it('shows every page of a journal made before the question', () => {
    const s = seedJournal().settings
    expect(s.tracks).toBeUndefined()
    expect(ALL_VIEWS.filter((v) => !isViewShown(v, s))).toEqual([])
  })

  it('never hides Today, Settings or Help, even with every switch off', () => {
    const off = { ...seedJournal().settings, tracks: [], cycleTrackerEnabled: false, nofapEnabled: false }
    for (const v of ['today', 'settings', 'help'] as ViewId[]) expect(isViewShown(v, off)).toBe(true)
  })

  it('puts every page in at most one pick', () => {
    const seen = TRACKS.flatMap((t) => TRACK_CHOICES[t].views)
    expect(new Set(seen).size).toBe(seen.length)
    for (const v of seen) expect(v in VIEW_CHROME).toBe(true)
  })

  it('with only Habits and Mood on, shows exactly the habit, mood and shared pages', () => {
    const s = habitsMood(seedJournal().settings)
    expect(ALL_VIEWS.filter((v) => isViewShown(v, s)).sort()).toEqual([...ON].sort())
  })

  it('names the switch a hidden page needs', () => {
    expect(switchOf('pickleball')).toBe('exercise')
    expect(switchOf('goals')).toBe('tasks')
    expect(switchOf('cycle')).toBe('cycle')
    expect(switchOf('today')).toBeUndefined()
  })
})

describe('with only Habits and Mood on', () => {
  const data = generateDemoData()
  data.settings = habitsMood(data.settings)
  const gates = gatesOf(data.settings)
  const off = (v: ViewId) => !isViewShown(v, data.settings)

  it('leaves Today and Insights in the top bar, and nothing else', () => {
    expect(sectionsShown(gates).map((s) => s.label)).toEqual(['Today', 'Insights'])
    expect(sectionsShown(gates, PHONE_SECTIONS, true).map((s) => s.label)).toEqual(['Today', 'Insights'])
  })

  it('offers no hidden page in any tab row, phone or desktop', () => {
    for (const phone of [false, true]) {
      const views = SECTIONS.flatMap((s) => tabsOf(s.id, gates, phone).map((t) => t.view))
      expect(views.filter(off)).toEqual([])
      expect(views.length).toBeGreaterThan(0)
    }
  })

  it('binds no jump key to a hidden page', () => {
    expect(Object.values(EXTRA_JUMPS).filter((v) => gates.shown?.(v) ?? true).filter(off)).toEqual([])
  })

  it('finds no hidden page in the guide search, for ten words', () => {
    const shown = gates.shown!
    for (const w of ['pickleball', 'nutrition', 'goals', 'workout', 'reading', 'plan', 'cycle', 'recovery', 'focus', 'challenge']) {
      expect(searchGuide(w, shown).map((c) => c.view).filter(off), w).toEqual([])
    }
    // The canary: the same words DO find those pages with everything on.
    expect(searchGuide('pickleball').map((c) => c.view)).toContain('pickleball')
  })

  it('the journal search returns hits that point at hidden pages, and the palette filters them', () => {
    // Seeded workouts exist, so the raw search finds them: the palette's
    // filter (`CommandPalette`) is what keeps them out.
    const raw = searchJournal(data, 'run')
    expect(raw.some((h) => off(h.view))).toBe(true)
    expect(raw.filter((h) => isViewShown(h.view, data.settings)).filter((h) => off(h.view))).toEqual([])
  })

  it('suggests nothing on Today that belongs to a hidden page', () => {
    const tasks = Array.from({ length: 12 }, (_, i) => ({ id: `t${i}`, type: 'task' as const, text: `old ${i}`, date: '2026-01-01', status: 'open' as const, important: false, memory: false, tags: [], createdAt: '2026-01-01T00:00:00Z' }))
    const d = { ...data, entries: [...data.entries, ...tasks], settings: { ...data.settings, fastActiveStart: new Date(Date.now() - 3_600_000).toISOString() } }
    const all = nextUps({ ...d, settings: { ...d.settings, tracks: undefined } }, '2026-12-23', new Date('2026-12-23T20:00:00'))
    // Canary: with every pick on, the fast and the old tasks are suggested.
    expect(all.map((n) => n.key)).toEqual(expect.arrayContaining(['fast', 'old-tasks']))
    const ups = nextUps(d, '2026-12-23', new Date('2026-12-23T20:00:00'))
    expect(ups.map((n) => n.key)).not.toContain('fast')
    expect(ups.map((n) => n.key)).not.toContain('old-tasks')
    for (const n of ups) if (n.action.to) expect(off(n.action.to), n.key).toBe(false)
  })
})

describe('the suggestions (phone menu, Next up, the badge)', () => {
  it('offer no page that is off', () => {
    const d = seedJournal()
    d.habits = [...d.habits, { id: 'code', name: 'Code', category: 'wellness', color: 'blue', startedOn: '2026-01-01', order: 9 }]
    // Canary: with every pick on, the Focus suggestion is there.
    expect(recommendations(d).map((r) => r.id)).toContain('focus')
    d.settings = habitsMood(d.settings)
    expect(recommendations(d).filter((r) => r.action && !isViewShown(r.action.view, d.settings))).toEqual([])
    expect(recommendations(d).map((r) => r.id)).not.toContain('focus')
  })
})

describe('with every pick on', () => {
  it('draws the same menus as a journal with no picks at all', () => {
    const base = seedJournal().settings
    const every = gatesOf({ ...base, tracks: [...TRACKS] })
    const none = gatesOf(base)
    const legacy = { cycle: base.cycleTrackerEnabled, nofap: base.nofapEnabled, focused: true }
    for (const phone of [false, true]) {
      const list = (g: typeof every) => SECTIONS.flatMap((s) => tabsOf(s.id, g, phone).map((t) => t.view))
      expect(list(every)).toEqual(list(legacy))
      expect(list(none)).toEqual(list(legacy))
    }
    expect(sectionsShown(every)).toEqual(SECTIONS)
  })
})
