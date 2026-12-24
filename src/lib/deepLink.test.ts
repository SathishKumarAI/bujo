import { describe, expect, it } from 'vitest'
import { todayISO } from './date'
import { canonicalizeDeepLink, hrefFor, readDeepLink, writeDeepLink } from './deepLink'

describe('readDeepLink — retired destinations', () => {
  /**
   * The alias table has been wrong three times in the same way, so these three
   * cases guard the rule rather than the entries.
   *
   * An id belongs in `VIEW_ALIASES` only when the page it names no longer
   * exists. Being an *activity* you pick inside Fitness is an argument about
   * the tab row, not about whether the id should resolve. Each of these views
   * holds things the Fitness activity form does not — a pickleball session's
   * games and scoring, the pull-up ability calculator and progressions, the
   * bodyweight library — so aliasing them deleted pages instead of moving them.
   */
  it('opens the views whose ids still name a real page', () => {
    expect(readDeepLink('?view=pickleball')).toMatchObject({ view: 'pickleball', activity: null })
    expect(readDeepLink('?view=pullups')).toMatchObject({ view: 'pullups', activity: null })
    expect(readDeepLink('?view=homeworkout')).toMatchObject({ view: 'homeworkout', activity: null })
  })

  it('accepts the hyphenated spelling the brief used', () => {
    expect(readDeepLink('?view=home-workout')).toMatchObject({ view: 'homeworkout', activity: null })
  })

  it('sends bare /body to Fitness with nothing preselected', () => {
    expect(readDeepLink('?view=body')).toMatchObject({ view: 'fitness', activity: null })
  })

  it('keeps every Insights address after its categories became tabs', () => {
    expect(readDeepLink('?view=insights').view).toBe('insights')
    expect(readDeepLink('?view=stats').view).toBe('insights')
    expect(readDeepLink('?view=review').view).toBe('insights')
    expect(readDeepLink('?view=insights&tab=mood').view).toBe('insights-mood')
    expect(readDeepLink('?view=stats&tab=records').view).toBe('insights-records')
    expect(readDeepLink('?view=insights&tab=nope').view).toBe('insights')
    expect(readDeepLink('?view=insights-habits').view).toBe('insights-habits')
    // Settings' own &tab= is untouched.
    expect(readDeepLink('?view=settings&tab=mood').view).toBe('settings')
  })

  it('opens the tabs of Today from a &tab= the same way', () => {
    expect(readDeepLink('?view=today&tab=tasks').view).toBe('today-tasks')
    expect(readDeepLink('?view=today&tab=trends').view).toBe('today-trends')
    expect(readDeepLink('?view=today&tab=checkin').view).toBe('today-checkin')
    expect(readDeepLink('?view=today&tab=nope').view).toBe('today')
    expect(readDeepLink('?view=today-notes').view).toBe('today-notes')
  })

  it('preserves the rest of the query string across the rewrite', () => {
    // The day cursor is the reason this matters: a link to a specific day on a
    // retired spelling must still land on that day.
    expect(readDeepLink('?view=home-workout&day=2026-06-10')).toEqual({
      view: 'homeworkout', day: '2026-06-10', activity: null, surface: null, tab: null, guide: false, finish: false, topic: null, kind: null, on: null, open: null,
    })
  })

  it('reads ?on= only as a calendar day', () => {
    expect(readDeepLink('?view=nutrition&on=2026-12-19').on).toBe('2026-12-19')
    expect(readDeepLink('?view=nutrition&on=tomorrow').on).toBeNull()
  })

  it('reads ?tab= raw, and null when absent', () => {
    // Untyped on purpose: the tabbed view validates it. What this module
    // guarantees is only that it survives the rewrite — the same promise the
    // day cursor above gets, and for the same reason (COD-297 made
    // `?view=settings&tab=sync` the way both the user and the a11y gate reach a
    // panel that a tab shell otherwise keeps out of the DOM).
    expect(readDeepLink('?view=settings&tab=sync').tab).toBe('sync')
    expect(readDeepLink('?view=settings').tab).toBeNull()
    expect(readDeepLink('?view=account&tab=data')).toMatchObject({ view: 'settings', tab: 'data' })
    // Recovery's old URL — every bookmark and shared `?view=nofap` link.
    expect(readDeepLink('?view=nofap').view).toBe('recovery')
  })

  it('passes an explicit ?activity= through untouched', () => {
    expect(readDeepLink('?view=fitness&activity=row')).toMatchObject({ view: 'fitness', activity: 'row' })
  })

  it('leaves every other view alone', () => {
    expect(readDeepLink('?view=today')).toMatchObject({ view: 'today', activity: null })
    expect(readDeepLink('')).toMatchObject({ view: null, activity: null })
  })

  it('still rejects a malformed day', () => {
    expect(readDeepLink('?view=today&day=nope').day).toBeNull()
  })
})

describe('readDeepLink — sections', () => {
  it('resolves a section id to its first view', () => {
    expect(readDeepLink('?view=mind').view).toBe('mindset')
    expect(readDeepLink('?view=review').view).toBe('insights')
    expect(readDeepLink('?view=day').view).toBe('today')
  })

  it('leaves `body` on the older activity alias, not the section', () => {
    // `body` predates the five sections as a Fitness alias; the alias wins so
    // an existing bookmark keeps landing where it always did.
    expect(readDeepLink('?view=body')).toMatchObject({ view: 'fitness', activity: null })
  })
})

describe('readDeepLink — Today surface', () => {
  it('accepts the three surfaces', () => {
    expect(readDeepLink('?surface=morning').surface).toBe('morning')
    expect(readDeepLink('?surface=day').surface).toBe('day')
    expect(readDeepLink('?surface=evening').surface).toBe('evening')
  })

  it('rejects anything else, so a bad link falls back to the clock', () => {
    expect(readDeepLink('?surface=afternoon').surface).toBeNull()
    expect(readDeepLink('').surface).toBeNull()
  })
})

/**
 * The tests above all pass a search string, which is exactly how an earlier bug
 * survived them: `readDeepLink('?view=…')` was always right. What was wrong was
 * the URL by the time the *lazy* Fitness chunk called it with no argument, long
 * after `DeepLinkSync` had rewritten the address bar. These go through
 * `window.location` for that reason.
 */
describe('canonicalizeDeepLink', () => {
  const at = (search: string) => window.history.replaceState(null, '', `/${search}`)

  it('rewrites a retired spelling to the view it means', () => {
    at('?view=home-workout')
    canonicalizeDeepLink()
    expect(readDeepLink()).toMatchObject({ view: 'homeworkout' })
    expect(window.location.search).toBe('?view=homeworkout')
  })

  it('turns an Insights &tab= into the tab view and drops the tab', () => {
    at('?view=stats&tab=mood&day=2026-01-02')
    canonicalizeDeepLink()
    expect(window.location.search).toBe('?view=insights-mood&day=2026-01-02')
  })

  it('sends the old Today aliases to the tab they name and drops the tab', () => {
    at('?view=day&tab=tasks')
    canonicalizeDeepLink()
    expect(window.location.search).toBe('?view=today-tasks')
    expect(readDeepLink().view).toBe('today-tasks')
    for (const t of ['checkin', 'notes', 'trends']) {
      at(`?view=day&tab=${t}&day=2026-01-02`)
      canonicalizeDeepLink()
      expect(window.location.search).toBe(`?view=today-${t}&day=2026-01-02`)
    }
    at('?view=day')
    canonicalizeDeepLink()
    expect(window.location.search).toBe('?view=today')
    // A tab Today does not have stays a raw param, as on `?view=today`.
    at('?view=day&tab=nope')
    canonicalizeDeepLink()
    expect(window.location.search).toBe('?view=today&tab=nope')
  })

  it('survives the sync rewrite that follows it', () => {
    // End to end: land on the retired spelling, canonicalise, then let the sync
    // effect write the URL and read as the lazy chunk does on mount.
    at('?view=home-workout')
    canonicalizeDeepLink()
    writeDeepLink('homeworkout', todayISO())
    expect(readDeepLink().view).toBe('homeworkout')
  })

  it('keeps the day cursor across the redirect', () => {
    at('?view=home-workout&day=2026-06-10')
    canonicalizeDeepLink()
    expect(readDeepLink()).toMatchObject({ view: 'homeworkout', day: '2026-06-10' })
  })

  it('adds no activity of its own — an alias resolves a view and nothing else', () => {
    at('?view=body')
    canonicalizeDeepLink()
    expect(window.location.search).toBe('?view=fitness')
    expect(readDeepLink().activity).toBeNull()
  })

  it('leaves an explicit ?activity= alone while rewriting the view', () => {
    at('?view=body&activity=row')
    canonicalizeDeepLink()
    expect(readDeepLink()).toMatchObject({ view: 'fitness', activity: 'row' })
  })

  it('leaves a URL that is not an alias exactly as it found it', () => {
    at('?view=today&day=2026-06-10')
    canonicalizeDeepLink()
    expect(window.location.search).toBe('?view=today&day=2026-06-10')
  })

  it('replaces rather than pushes, so Back does not land on the retired URL', () => {
    at('?view=today')
    const before = window.history.length
    at('?view=home-workout')
    canonicalizeDeepLink()
    expect(window.history.length).toBe(before)
  })
})

/**
 * COD-714. A base URL with a trailing slash opens the app at "//?view=today".
 * Written as is, "//?view=…" is a protocol-relative URL to another host, and
 * `pushState` throws. Set through the full origin, which is same-origin.
 */
describe('a path of repeated slashes', () => {
  const atPath = (path: string) => window.history.replaceState(null, '', `${window.location.origin}${path}`)
  const sameOrigin = (href: string) => new URL(href, window.location.href).origin === window.location.origin

  for (const path of ['//', '///']) {
    it(`"${path}" gives a same-origin URL, and nothing throws`, () => {
      atPath(`${path}?view=plan`)
      expect(window.location.pathname).toBe(path)
      const href = hrefFor('today')
      expect(href.startsWith('/?')).toBe(true)
      expect(sameOrigin(href)).toBe(true)
      expect(() => writeDeepLink('insights', todayISO())).not.toThrow()
      expect(window.location.pathname).toBe('/')
      expect(window.location.search).toBe('?view=insights')
    })

    it(`canonicalizeDeepLink turns "${path}" into "/" and keeps the query`, () => {
      atPath(`${path}?view=today#x`)
      expect(() => canonicalizeDeepLink()).not.toThrow()
      expect(window.location.pathname).toBe('/')
      expect(window.location.search).toBe('?view=today')
      expect(window.location.hash).toBe('#x')
    })
  }

  it('leaves a normal path as it is', () => {
    atPath('/app/?view=today')
    canonicalizeDeepLink()
    expect(window.location.pathname).toBe('/app/')
    expect(hrefFor('plan')).toBe('/app/?view=plan')
    window.history.replaceState(null, '', '/')
  })
})

describe('readDeepLink · ?finish=1 opens Finish the day once', () => {
  it('reads the flag on Today, and only as "1"', () => {
    expect(readDeepLink('?view=today&finish=1')).toMatchObject({ view: 'today', finish: true })
    expect(readDeepLink('?view=today&finish=0').finish).toBe(false)
    expect(readDeepLink('?view=today').finish).toBe(false)
  })

  it('drops it when the view changes, so another page never reopens it', () => {
    window.history.replaceState(null, '', '/?view=today&finish=1')
    writeDeepLink('plan', todayISO())
    expect(new URLSearchParams(window.location.search).get('finish')).toBeNull()
    window.history.replaceState(null, '', '/')
  })
})
