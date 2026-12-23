import { afterEach, describe, expect, it } from 'vitest'
import { GUIDES, guideFor, guidesFor, searchGuides, todaysGuides } from './guides'
import { PROGRAMS, exerciseKey } from './programs'
import { hrefFor, readDeepLink } from './deepLink'
import { HW_PANELS, HW_PANEL_KEY } from '../components/homeworkout/panels'
import { GYM_PANELS } from '../components/gym/panels'
import { CYCLE_GROUPS } from './cycleCards'
import { GROUPS as RECOVERY_GROUPS } from './recoveryCards'
import { VIEW_CHROME } from '../components/shell/viewChrome'

afterEach(() => window.history.replaceState(null, '', '/'))

/**
 * A sticky value the page does not accept falls back to its default without
 * a word (`useStickyState`), so a renamed chapter would open the wrong one.
 * Pull-ups' and Coaching's lists live inside their views and are not
 * exported; their two values (`form`, `shots`) are read by hand.
 */
const ALLOWED: Record<string, readonly string[]> = {
  [HW_PANEL_KEY]: HW_PANELS.map((p) => p.id),
  'gym.panel': GYM_PANELS.map((p) => p.id),
  'cycle.group': CYCLE_GROUPS,
  'recovery.group': RECOVERY_GROUPS,
}

describe('the guides shelf', () => {
  it('opens every guide on a real view, at a chapter its page accepts', () => {
    for (const g of GUIDES) {
      expect(VIEW_CHROME[g.view], g.id).toBeTruthy()
      const allowed = g.sticky && ALLOWED[g.sticky.key]
      if (allowed) expect(allowed, g.id).toContain(g.sticky!.value)
    }
  })

  it('drops a turned-off page’s guide with its tab', () => {
    expect(guidesFor({ cycle: false, nofap: true, focused: true }).map((g) => g.id)).not.toContain('cycle')
    expect(guidesFor({ cycle: true, nofap: true, focused: true })).toHaveLength(GUIDES.length)
  })

  it('finds a guide by a word only its keywords hold', () => {
    expect(searchGuides(GUIDES, 'dink').map((g) => g.id)).toEqual(['pickleball'])
    expect(searchGuides(GUIDES, 'dead hang').map((g) => g.id)).toEqual(['pullups'])
  })

  it('leads with the page’s own guide', () => {
    expect(guideFor('pullups')?.id).toBe('pullups')
    expect(guideFor('pickleball')?.id).toBe('pickleball')
    expect(guideFor('today')).toBeUndefined()
  })
})

describe('the addresses', () => {
  it('resolve, and an arrival param does not follow you to the next page', () => {
    window.history.replaceState(null, '', '/?view=guides&topic=pullups')
    expect(readDeepLink()).toMatchObject({ view: 'guides', topic: 'pullups' })
    window.history.replaceState(null, '', '/?view=pullups&guide=1')
    expect(readDeepLink()).toMatchObject({ view: 'pullups', guide: true })
    expect(hrefFor('pullups')).toContain('guide=1')
    expect(hrefFor('gym')).not.toContain('guide=')
    window.history.replaceState(null, '', '/?view=history&kind=pickleball')
    expect(readDeepLink()).toMatchObject({ view: 'history', kind: 'pickleball' })
  })
})

describe('"For today": the guides for the planned workout', () => {
  /** Every exercise of week 1 day 1 of a program, ticked. */
  const day1 = (p: (typeof PROGRAMS)[number]) => p.weeks[0].days[0].exercises.map((_, i) => exerciseKey(p.id, p.weeks[0].week, p.weeks[0].days[0].day, i))
  const pull = PROGRAMS.find((p) => p.home === 'pullups')!
  const hyper = PROGRAMS.find((p) => p.id === 'hyper12')!

  it('offers nothing when no program is started', () => {
    expect(todaysGuides([])).toEqual([])
  })

  it('leads a started Pull-ups program with the Pull-ups guide, a Program day with Strength', () => {
    const got = todaysGuides([...day1(pull), ...day1(hyper)])
    expect(got.map((x) => x.guide.id)).toEqual(['pullups', 'strength'])
    expect(got[0].why).toBe(`For today: Pull-ups, week 1 day 2, ${pull.weeks[0].days[1].focus}`)
    expect(got[1].why).toMatch(/^For today: Build muscle, week 1 day 2/)
  })

  it('drops a guide whose page is turned off', () => {
    expect(todaysGuides(day1(pull), GUIDES.filter((g) => g.id !== 'pullups'))).toEqual([])
  })
})
