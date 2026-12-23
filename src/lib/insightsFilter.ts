import type { JournalData } from './types'
import { addDays, fromISODay } from './date'

/**
 * WHAT INSIGHTS SHOWS, AND WHAT IT HIDES.
 *
 * The page used to be two tabs (Insights | Stats) where the second one held
 * every chart in the app behind **seven folds that all shipped closed**. Two
 * mechanisms for "there is more below", neither of which told you what was
 * down there — so the charts were, in practice, unreachable. This replaces
 * both with one row of controls that names every domain up front.
 *
 * A domain is what a card is *about*, not which file it came from. The split
 * is the one a person makes when they arrive with a question:
 *
 * | Domain | The question it answers |
 * |---|---|
 * | `overview` | what changed this week, and what should I do next |
 * | `mood` | how have I felt, and what moves it |
 * | `habits` | am I keeping the streak, and when do I actually check in |
 * | `body` | how much did I train, and on what |
 * | `tasks` | where do my tasks end up |
 * | `records` | the lifetime totals and the badges |
 *
 * Pure and testable on purpose: the filter is the page's whole information
 * architecture now, so it is the thing that must not quietly stop working.
 */
export const DOMAINS = ['overview', 'mood', 'habits', 'body', 'tasks', 'records'] as const
export type Domain = (typeof DOMAINS)[number]

/**
 * One line per domain, shown under its heading in zone 3.
 *
 * The chips were the page's whole information architecture and they were
 * opt-in: with nothing selected — the default — you got all twenty-three
 * cards in one undifferentiated masonry, and the six words in the chip row
 * appeared nowhere else on the page. These are the same six words used as
 * section headings, so the filter and the layout finally agree.
 */
export const DOMAIN_BLURB: Record<Domain, string> = {
  overview: 'What changed this week, and what to do next',
  mood: 'How you have felt, what moves it, and how it sits against a lapse',
  habits: 'Whether the streak is holding, and when you actually check in',
  body: 'How much you trained, and on what',
  tasks: 'Where your tasks end up',
  records: 'Lifetime totals, pace and badges',
}

export const DOMAIN_LABEL: Record<Domain, string> = {
  overview: 'Overview',
  mood: 'Mood and sleep',
  habits: 'Habits',
  body: 'Training',
  tasks: 'Tasks',
  records: 'Records',
}

/**
 * One row per card on the page. Each domain is one Insights tab since the
 * round two redesign (`shell/sections.ts`); the page's own search and its
 * `words` went with it, because Search or add covers the whole app.
 *
 * Kept as data rather than as a prop on each card so the count is countable.
 *
 * **`views/Insights.test.tsx` asserts every id here is rendered and every
 * rendered id is here.** This docstring claimed that test existed for two
 * releases and it did not — the only test in this file checked the registry
 * against itself, which cannot see the page. In that gap `TrackerVisuals`
 * shipped five habit grids with no id and no gate: unfilterable,
 * unsearchable, uncounted. It was registered as `habitgrids`, and the test
 * reads `data-card` off the rendered DOM so a card dropped in a move fails
 * rather than vanishing (Habits' grids are its own cards since December 22).
 * `views/Pullups.tsx` lost eleven workout formats to exactly
 * that, with every gate green.
 */
export interface CardMeta {
  id: string
  title: string
  domain: Domain
  /** Takes the whole pane above the two columns (a row of tiles, not a card of prose). */
  wide?: boolean
  /**
   * Draws a chart or a heatmap grid — not drawn on a phone ("a phone logs, a
   * desktop reads", COD-483). Measured per panel at 390px: an SVG wider than
   * 60px, or a grid of tinted cells. Number-and-text panels stay.
   */
  chart?: true
  /**
   * A chart the phone DOES draw: the one per domain that answers its main
   * question at 358px. Owner, 2026-10-31: "why am I not able to see the
   * insights" — the phone had been text-only since COD-483. Insights is the
   * page you READ, so it gets its key charts back; every logging page stays
   * chart-free.
   */
  phone?: true
  /** The disclosure row it sits under, on a tab listed in `GROUPS`. */
  group?: string
}

/**
 * The tabs long enough to need grouping (sub-screen review: Mood and sleep
 * was 15 panels in one page). Habits had two rows until its eleven panels
 * became seven cards (December 22), which need none. Each name is one `DisclosureRow` on
 * the tab, in this order, and only the first opens on arrival. A card on one
 * of these tabs names its group in `CARDS`; `insightsFilter.test.ts` fails a
 * card that names none, so a new card cannot fall out of every row.
 */
export const GROUPS: Partial<Record<Domain, string[]>> = {
  mood: ['Mood', 'Sleep', 'What moves them'],
}

export const CARDS: CardMeta[] = [
  // Overview (round two redesign): three findings as sentences, the weekly
  // chart, this week, and one thing to do next. The weekly digest and the
  // coach digest were merged into the last two; the full correlation table and
  // Momentum went to Mood and sleep, one link away.
  { id: 'findings', title: 'What your data says', domain: 'overview', wide: true },
  { id: 'entryvolume', title: 'Journal entries each week', domain: 'overview', chart: true, phone: true },
  { id: 'thisweek', title: 'This week', domain: 'overview' },
  { id: 'donext', title: 'Do next', domain: 'overview' },

  // Only drawn once four rated days exist on both sides (Do next says so).
  { id: 'momentum', title: 'Momentum', domain: 'mood', wide: true, group: 'Mood' },
  { id: 'patterns', title: 'Patterns', domain: 'mood', group: 'What moves them' },
  { id: 'matrix', title: 'Correlation matrix', domain: 'mood', chart: true, group: 'What moves them' },
  { id: 'moodcal', title: 'Mood calendar', domain: 'mood', chart: true, phone: true, group: 'Mood' },
  { id: 'moodanalytics', title: 'Mood analytics', domain: 'mood', group: 'Mood' },
  /* The four mood/recovery panels (COD-252) live in `mood` rather than in a
     seventh `recovery` domain. Two reasons and one of them is measured: the
     domain's blurb already reads "How you have felt, and what moves it", which
     is the question these answer; and a rail row is navigation, so adding one
     changes the page's information architecture for every reader in order to
     re-file four cards. The conservative option, and the one that leaves the
     rail's six words intact. The alternative — a `recovery` domain pulling
     these plus the lapse-ringed calendar out of `mood` — is the right call if
     the count here keeps growing; at ten it is still the second-largest domain
     rather than the largest. */
  { id: 'moodreasons', title: 'What moved your mood', domain: 'mood', group: 'What moves them' },
  { id: 'moodswing', title: 'Level & swing', domain: 'mood', chart: true, group: 'Mood' },
  { id: 'lapselag', title: 'The week around a lapse', domain: 'mood', chart: true, group: 'What moves them' },
  { id: 'moodrisk', title: 'Urges by mood band', domain: 'mood', group: 'What moves them' },
  { id: 'sleepmood', title: 'Sleep vs mood', domain: 'mood', chart: true, group: 'Sleep' },
  { id: 'sleepdebt', title: 'Sleep debt', domain: 'mood', chart: true, phone: true, group: 'Sleep' },
  { id: 'focussleep', title: 'Focus vs sleep', domain: 'mood', group: 'Sleep' },
  { id: 'weekradar', title: 'This week at a glance', domain: 'mood', chart: true, group: 'Mood' },

  // Habits (sub-screen review, December 22): eleven panels as seven cards,
  // no folds. `components/insights/habitsTab.tsx` says what folded where.
  { id: 'habitglance', title: 'At a glance', domain: 'habits', wide: true },
  { id: 'consistency', title: 'Each habit', domain: 'habits' },
  { id: 'streaks', title: 'Streaks', domain: 'habits' },
  { id: 'activity', title: 'Every day you showed up', domain: 'habits', chart: true },
  { id: 'weekday', title: 'By weekday', domain: 'habits', chart: true },
  { id: 'moodhabits', title: 'Habits you do, and mood', domain: 'habits' },
  { id: 'moodlimits', title: 'Limits you keep, and mood', domain: 'habits' },
  // Hidden until a check-in has a time (`habitTimes`).
  { id: 'checkin', title: 'When you check in', domain: 'habits', chart: true },

  // Training and Tasks (sub-screen review): At a glance first, then cards
  // that fill the row, in this order (`components/insights/BodyTasks.tsx`).
  { id: 'trainglance', title: 'At a glance', domain: 'body', wide: true },
  { id: 'workoutmin', title: 'Workout minutes each week', domain: 'body', chart: true, phone: true },
  { id: 'workoutsplit', title: 'What you do', domain: 'body', chart: true },

  { id: 'taskglance', title: 'At a glance', domain: 'tasks', wide: true },
  { id: 'tasks', title: 'Where your tasks stand', domain: 'tasks', chart: true },
  { id: 'taskstrend', title: 'Tasks closed each week', domain: 'tasks', chart: true, phone: true },
  { id: 'sortold', title: 'Overdue tasks', domain: 'tasks', wide: true },

  // Records (sub-screen review): bests across the top, then Achievements
  // beside Time left, the year and the months (`components/insights/recordsTab.tsx`).
  { id: 'bests', title: 'Personal records', domain: 'records', wide: true },
  { id: 'achievements', title: 'Achievements', domain: 'records' },
  { id: 'pace', title: 'Time left', domain: 'records' },
  { id: 'yearsofar', title: 'Your year so far', domain: 'records' },
  { id: 'months', title: 'Browse by month', domain: 'records' },
]

/** Entries written per ISO week, for the journal-volume bar chart. */
export function entriesPerWeek(data: JournalData, weeks = 12, today: string): { week: string; entries: number }[] {
  const out: { week: string; entries: number }[] = []
  // Local days, not `toISOString()`: that is the UTC day, one early east of Greenwich.
  const sunday = addDays(today, -fromISODay(today).getDay())
  for (let w = weeks - 1; w >= 0; w--) {
    const a = addDays(sunday, -w * 7)
    const b = addDays(a, 7)
    out.push({
      week: a.slice(5),
      entries: data.entries.filter((e) => e.date && e.date >= a && e.date < b).length,
    })
  }
  return out
}

/** The cards a device draws: on a phone, everything but the charts not flagged `phone` (COD-483). */
export function forDevice<T>(cards: Record<string, T>, phone: boolean): Record<string, T> {
  if (!phone) return cards
  const chart = new Set(CARDS.filter((c) => c.chart && !c.phone).map((c) => c.id))
  return Object.fromEntries(Object.entries(cards).filter(([id]) => !chart.has(id)))
}
