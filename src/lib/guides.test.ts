import { afterEach, describe, expect, it } from 'vitest'
import { GUIDES, guideFor, guidesFor, searchGuides } from './guides'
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
    expect(guidesFor({ cycle: false, nofap: true }).map((g) => g.id)).not.toContain('cycle')
    expect(guidesFor({ cycle: true, nofap: true })).toHaveLength(GUIDES.length)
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
