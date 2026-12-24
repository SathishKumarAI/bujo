import { todayISO } from './date'
import type { ViewId } from '../components/shell/viewChrome'

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/

/**
 * DEEP LINKS · the URL as a bookmarkable pointer at "which view, which day".
 *
 * The app already *read* `?view=` once at boot but never wrote it back, so the
 * address bar drifted out of sync the moment you navigated and no day was ever
 * addressable. A journal whose days cannot be linked is a journal you cannot
 * point anyone (including future you) at.
 *
 * **This now pushes history.** It used to `replaceState` on purpose, because
 * nothing listened for `popstate` and a Back button that silently does nothing
 * is worse than no Back button. That listener exists now (`onRouteChange`,
 * wired in `shell/cursor.tsx`), so navigation pushes and Back walks it.
 *
 * The push is conditional on the URL actually changing, which is what makes the
 * round trip safe: `popstate` sets state, the sync effect re-runs, and finds
 * the URL already says what it is about to write — so it pushes nothing and the
 * entry it just walked back to is not immediately re-added.
 */
/**
 * Retired spellings → where they live now.
 *
 * This is the app's equivalent of a 301. There is no path router — navigation
 * is a `view` state plus a `?view=` parameter — so the rewrite happens on read,
 * and the query string survives it. Old bookmarks keep working.
 *
 * **The table has been wrong three times in the same way, so the test is worth
 * stating once.** An id belongs here only when the page it names no longer
 * exists. It does NOT belong here merely because the thing is an *activity* you
 * pick inside Fitness rather than a nav destination — that is an argument about
 * the tab row, and it says nothing about whether the id should resolve.
 *
 * Ask instead: does the target hold anything the Fitness activity form does
 * not? Every time the answer was yes, the redirect was deleting a page rather
 * than relocating it.
 *
 * - **Pickleball** — a session is a `PickleballSession` (format, games won and
 *   lost, scoring, partner, points), not a `Workout`. The sport form asks for
 *   `durationMin` and nothing else, so the alias made every one of those fields
 *   unreachable from a link. Removed; it is a Body tab again.
 * - **Pull-ups** — `views/Pullups.tsx` holds the "Starting From Zero" program
 *   tracker, the ability/training-set calculator, the ability ladder, the
 *   workout-format library and the progression exercises. Removed.
 * - **Home workout** — `views/HomeWorkout.tsx` holds the bodyweight library and
 *   its demos. Removed.
 *
 * The last two were doubly wrong, because the app never agreed with them:
 * `Fitness`'s companion links, `Goals`'s program row and `TodayPlanCard`'s chip
 * all navigate to `pullups` and `homeworkout` in-app — and that works, because
 * in-app navigation sets state and never consults this table. Only the URL
 * disagreed, so those pages rendered perfectly until you reloaded or shared the
 * link, and then bounced to Fitness. A page you can open but cannot link to is
 * the shape of bug that survives every click-through test.
 *
 * Neither is a tab, and neither needs to be: both stay companions reached from
 * Fitness, and `MEMBERS` in `shell/sections.ts` already maps them to Body so
 * the rail lights correctly when you land on one.
 *
 * `home-workout` (hyphenated) stays: a genuine legacy spelling with no view id
 * of its own, so it still needs somewhere to land — now the view it meant.
 *
 * **An alias is now just `id → view`.** It used to carry an `activity` to
 * preselect, which existed solely for the two entries above; with those gone
 * every remaining alias set it to `''`, so both the field and the branches
 * reading it were dead. An explicit `?activity=` still works and is untouched —
 * that is the documented way to land on a Fitness activity.
 */
const VIEW_ALIASES: Record<string, string> = {
  'home-workout': 'homeworkout',
  body: 'fitness',
  /* Stats was a real view until its panels moved into Insights behind the
     domain filter. Every deep link, every guide "Open Stats" button and every
     bookmark pointing at it still has to land somewhere, and Insights is where
     its content went. */
  stats: 'insights',
  /* The Account page is retired into Settings (COD-297). It held the Google
     sign-in, the local name, cloud sync, the two protection cards and the
     issue tracker — every one of which now lives on a Settings tab, because
     having two destinations for "who am I and does my journal leave" was the
     complaint. Bookmarks, the guide's "Open account" buttons and anything that
     ever shared a `?view=account` link land on Settings. */
  account: 'settings',
  /* The page was always titled Recovery; only its URL said `nofap`. Renamed
     2026-10-31 at the owner's ask ("a better way to organize it") — every
     bookmark and shared `?view=nofap` link still lands on it. The STORED data
     keeps its `nofap` key: renaming a journal field is a migration, and the
     URL was the only part a person reads. */
  nofap: 'recovery',
}

/**
 * Section ids are legal in `?view=` too, so a bookmark of a *section* resolves
 * to that section's first tab. `mind` and `insights` are not view ids; `body`
 * already had an alias above, which this leaves alone.
 *
 * // legacy redirect — safe to delete once no bookmark predates the five-section nav.
 */
const SECTION_ALIASES: Record<string, string> = {
  day: 'today',
  mind: 'mindset',
  review: 'insights',
}

/**
 * Insights' categories as a `&tab=`, the form Settings uses: `?view=insights&tab=mood`
 * opens the Mood and sleep tab (view `insights-mood`). The tabs are view ids
 * since the round two redesign; this keeps the query form an address too.
 * `overview` is absent on purpose: it is plain `?view=insights`.
 */
const INSIGHTS_TABS = new Set(['mood', 'habits', 'body', 'tasks', 'records'])

/** Today's tabs the same way: `?view=today&tab=tasks` is `?view=today-tasks`.
 *  `day` is absent on purpose: the Day tab is plain `?view=today`. */
const TODAY_TABS = new Set(['checkin', 'tasks', 'notes', 'trends'])

/** The three surfaces `/day` splits into. Anything else falls back to the clock. */
/**
 * `habits` is the fourth surface and the only one the clock never picks.
 *
 * The other three are times of day; this one is the whole habit grid, moved
 * out of `Body → Tracking`. It is a destination you choose, so
 * `surfaceForHour` must never return it — landing on a month grid because it
 * happens to be 3pm would be the page opening on the wrong thing.
 */
export type Surface = 'morning' | 'day' | 'evening' | 'habits'
const SURFACES: Surface[] = ['morning', 'day', 'evening', 'habits']

export function readDeepLink(search = typeof window === 'undefined' ? '' : window.location.search) {
  const params = new URLSearchParams(search)
  const day = params.get('day')
  const raw = params.get('view')
  const alias = raw ? VIEW_ALIASES[raw] : undefined
  const surface = params.get('surface')
  /**
   * Which tab of a tabbed view to open. Deliberately untyped here: the only
   * consumer is `views/Settings.tsx` and it validates against its own four ids,
   * so this module does not have to know them.
   *
   * **Read-only.** Clicking a tab does not write this back, because `writeDeepLink`
   * is driven by `DeepLinkSync` from the cursor and a second writer would fight
   * it for the same query string. What it buys is a linkable tab — and, more to
   * the point, a tab a gate can REACH: COD-232 is that both rendering gates walk
   * the DOM, a tab shell holds one panel, and so three of Settings' four tabs had
   * never been scanned by axe at any theme or viewport.
   */
  const tab = params.get('tab')
  const view = alias ?? (raw ? (SECTION_ALIASES[raw] ?? raw) : null)
  return {
    view: tab && ((view === 'insights' && INSIGHTS_TABS.has(tab)) || (view === 'today' && TODAY_TABS.has(tab))) ? `${view}-${tab}` : view,
    day: day && ISO_DAY.test(day) ? day : null,
    /** Preselect this activity on arrival, and set the mode from `modeOf()`. */
    activity: params.get('activity') || null,
    /** Which Today surface to open. Null → pick from the clock. */
    surface: surface && (SURFACES as string[]).includes(surface) ? (surface as Surface) : null,
    /** Raw; the tabbed view validates it. Null when absent. */
    tab,
    /** `?guide=1`: open the page's own guide or record on arrival (Guides,
     *  History's questions). Read once by the page; see `PAGE_PARAMS`. */
    guide: params.get('guide') === '1',
    /** `?finish=1`: open Today's Finish the day on arrival (the daily
     *  reminder's action). Read once by `views/today/FinishDay.tsx`. */
    finish: params.get('finish') === '1',
    /** Guides: the page whose help to lead with ("Help with this page"). */
    topic: params.get('topic'),
    /** History: the kind to filter by on arrival (`lib/trainingHistory.ts`). */
    kind: params.get('kind'),
    /** History: the day a row opens on its own page (Nutrition's day, the
     *  Cycle day window). Not the cursor `day`, which Today and the top bar
     *  own; read once by the page on mount. */
    on: params.get('on') && ISO_DAY.test(params.get('on')!) ? params.get('on') : null,
    /** Settings' Sync tab: `folder` opens Advanced sync on the folder
     *  control (Today's storage offer). Read once by the tab on mount. */
    open: params.get('open'),
  }
}

/**
 * Params that belong to ONE arrival on one page. Dropped whenever the view
 * changes, or `?guide=1` set for Pull-ups would reopen its guides the next
 * time any link led back there (`hrefFor` keeps every other param).
 */
const PAGE_PARAMS = ['guide', 'topic', 'kind', 'on', 'open', 'finish']

/**
 * Go to a view with page params (`guide`, `topic`, `kind`, `tab`). Pushes
 * the address first, then switches the view, so the page reads its params on
 * mount; `DeepLinkSync` then finds the address already current.
 */
export function openView(navigate: (view: ViewId) => void, view: ViewId, extra: Record<string, string>) {
  if (typeof window !== 'undefined') {
    const day = new URLSearchParams(window.location.search).get('day') ?? undefined
    window.history.pushState(null, '', hrefFor(view, day, extra))
  }
  navigate(view)
}

/**
 * Finish the redirect: rewrite a retired `?view=` into its canonical form, once,
 * before anything else reads or writes the URL.
 *
 * Collapses the two spellings into one, so there is a single shape of URL
 * downstream rather than every reader having to resolve the alias again.
 *
 * `replaceState`, not push — a 301 should not leave the retired URL in history
 * for Back to land on, where it would redirect forward again.
 *
 * This used to also write the alias's `activity` into the URL, and the reason
 * is worth keeping even though the code is gone: resolving an activity in the
 * parsed *result* was not enough. `Fitness` is a `lazy()` chunk, so by the time
 * it mounted and read `activity`, `DeepLinkSync` had already rewritten the
 * address bar — and an activity that lives only in a parsed object, never in
 * the URL, is gone by then. If an alias ever needs to carry a parameter again,
 * it has to be written here, not returned from `readDeepLink`.
 */
export function canonicalizeDeepLink() {
  if (typeof window === 'undefined') return
  // "//" first: a base URL with a trailing slash opens the app at "//?view=…".
  if (window.location.pathname !== appPath()) window.history.replaceState(null, '', appPath() + window.location.search + window.location.hash)
  const params = new URLSearchParams(window.location.search)
  const raw = params.get('view')
  const alias = raw ? VIEW_ALIASES[raw] : undefined
  const tab = params.get('tab')
  // `?view=insights&tab=mood` becomes `?view=insights-mood`, and the `tab`
  // goes: left behind, a later click on Overview would write
  // `?view=insights&tab=mood`, and a reload would open Mood instead.
  // A section id resolves here too, as `readDeepLink` does: without it the old
  // `?view=day&tab=tasks` kept its `tab`, and a later click on the Day tab
  // wrote `?view=today&tab=tasks`, so a reload opened Tasks again.
  const base = alias ?? (raw ? (SECTION_ALIASES[raw] ?? raw) : null)
  const tabbed = tab && ((base === 'insights' && INSIGHTS_TABS.has(tab)) || (base === 'today' && TODAY_TABS.has(tab)))
  if (base === raw && !tabbed) return
  params.set('view', tabbed ? `${base}-${tab}` : base!)
  if (tabbed) params.delete('tab')
  window.history.replaceState(null, '', `${appPath()}?${params}${window.location.hash}`)
}

/**
 * The address bar's path with leading slashes collapsed to one. A path of
 * "//" makes "//?view=today", which the browser reads as a link to another
 * host, so `pushState` throws (COD-714). Every URL this app writes starts
 * from here, never from `location.pathname`.
 */
export function appPath(): string {
  return window.location.pathname.replace(/^\/+/, '/')
}

/**
 * Build the URL for a (view, day) pair without navigating — so the day chevrons
 * can be real `<a href>` and middle-click / ⌘-click open a day in a new tab.
 * Same omit-today rule as `writeDeepLink`.
 */
export function hrefFor(view: string, day?: string, extra?: Record<string, string | null>): string {
  if (typeof window === 'undefined') return '#'
  const params = new URLSearchParams(window.location.search)
  if (params.get('view') !== view) for (const k of PAGE_PARAMS) params.delete(k)
  params.set('view', view)
  if (day && day !== todayISO()) params.set('day', day)
  else params.delete('day')
  for (const [k, v] of Object.entries(extra ?? {})) {
    if (v == null) params.delete(k)
    else params.set(k, v)
  }
  return `${appPath()}?${params}${window.location.hash}`
}

/**
 * Mirror the current view (and the day cursor, when it isn't today) into the
 * URL. Today is omitted on purpose: `?view=today` should keep meaning "today"
 * tomorrow, and a link to the current day is the one link nobody needs.
 *
 * Pushes rather than replaces when the URL genuinely changes, so Back steps
 * through the days and views you visited.
 */
export function writeDeepLink(view: string, day: string, extra?: Record<string, string | null>) {
  if (typeof window === 'undefined') return
  const next = hrefFor(view, day, extra)
  const current = appPath() + window.location.search + window.location.hash
  if (next === current) return
  window.history.pushState(null, '', next)
}

/**
 * Subscribe to Back/Forward. The callback receives the freshly parsed URL, so
 * the caller can put its state back where the entry says it was.
 */
export function onRouteChange(cb: (link: ReturnType<typeof readDeepLink>) => void): () => void {
  if (typeof window === 'undefined') return () => {}
  const handler = () => cb(readDeepLink())
  window.addEventListener('popstate', handler)
  return () => window.removeEventListener('popstate', handler)
}
