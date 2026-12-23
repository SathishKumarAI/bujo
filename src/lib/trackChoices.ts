import type { Habit, JournalData, Settings } from './types'
import type { ViewId } from '../components/shell/viewChrome'
import { seedJournal, uid } from './storage'
import { todayISO } from './date'

/**
 * WHAT YOU KEEP TRACK OF · the welcome's one question, as data.
 *
 * Owns: the six choices, which pages each one stands for, the starter habit
 * each one brings, and how a set of picks is written to the journal.
 * Also owns `isViewShown`, the one rule that says if a page is on: every
 * menu, search and Today card that can lead to a page asks it.
 * Does NOT own: drawing the question (`views/Welcome.tsx`), the switches
 * (`components/settings/TrackCells.tsx`) or the nav (`shell/sections.ts`
 * `gatesOf`, which hands this rule to every menu).
 *
 * Cycle and Recovery already have switches (`cycleTrackerEnabled`,
 * `nofapEnabled`). Neither is one of the six, so answering the question turns
 * both off on a new journal. The picks are kept in `settings.tracks`.
 *
 * Every page that is not Today, Settings or Help belongs to at most one pick
 * (`views`). A page in no pick is always on (Insights' Overview and Records,
 * Today's Notes). Add a page: put it in the `views` of the pick it serves, or
 * it stays on for everybody.
 */
export const TRACKS = ['habits', 'food', 'exercise', 'mood', 'tasks', 'reading'] as const
export type TrackId = (typeof TRACKS)[number]

type Starter = Pick<Habit, 'name' | 'category' | 'color'>

/** `shows` is the Settings switch's second line: the pages it brings back. */
export const TRACK_CHOICES: Record<TrackId, { label: string; hint: string; shows: string; views: ViewId[]; starter?: Starter }> = {
  // `today` is listed for the record and never hidden (`ALWAYS`).
  habits: { label: 'Habits', hint: 'Things you do each day', shows: 'Habits on Today, Trends and Habits in Insights', views: ['today', 'today-trends', 'trackers', 'insights-habits'], starter: { name: 'Drink water', category: 'wellness', color: 'sky' } },
  food: { label: 'Food', hint: 'What you eat', shows: 'Nutrition, and the fast on Today', views: ['nutrition'], starter: { name: 'Vegetables', category: 'food', color: 'green' } },
  exercise: { label: 'Exercise', hint: 'Workouts and sport', shows: 'Body: every workout, Coaching, History and Guides', views: ['fitness', 'gym', 'program', 'pickleball', 'pullups', 'homeworkout', 'coaching', 'history', 'guides', 'insights-body'], starter: { name: 'Exercise', category: 'movement', color: 'teal' } },
  mood: { label: 'Mood', hint: 'How you feel and sleep', shows: 'Check-in on Today, and Mood and sleep in Insights', views: ['today-checkin', 'insights-mood'] },
  tasks: { label: 'Tasks', hint: 'Things to do', shows: 'Plan, Goals, Challenges, Collections, Focus and the log on Today', views: ['today-tasks', 'plan', 'monthly', 'goals', 'challenges', 'collections', 'focus', 'insights-tasks'] },
  reading: { label: 'Reading', hint: 'Books you read', shows: 'Reading and Mindset', views: ['reading', 'mindset'], starter: { name: 'Read', category: 'wellness', color: 'lavender' } },
}

/** The two switches that are not picks, drawn beside them in Settings. */
export const OTHER_TRACKS = {
  cycle: { label: 'Cycle', shows: 'Cycle and fertility, under Body' },
  recovery: { label: 'Recovery', shows: 'Urges and streaks, under Body' },
} as const

/** Never hidden: the day, and the two pages that bring a hidden one back. */
const ALWAYS: readonly ViewId[] = ['today', 'settings', 'help']

const TRACK_OF: Partial<Record<ViewId, TrackId>> = Object.fromEntries(
  TRACKS.flatMap((t) => TRACK_CHOICES[t].views.map((v) => [v, t])),
)

/** The switch that brings a page back, or undefined when no switch hides it. */
export function switchOf(view: ViewId): TrackId | 'cycle' | 'recovery' | undefined {
  if (ALWAYS.includes(view)) return undefined
  if (view === 'cycle' || view === 'recovery') return view
  return TRACK_OF[view]
}

/** The switch's name as Settings draws it ("Exercise", "Cycle"). */
export const switchLabel = (id: TrackId | 'cycle' | 'recovery') =>
  id === 'cycle' || id === 'recovery' ? OTHER_TRACKS[id].label : TRACK_CHOICES[id].label

/**
 * THE ONE RULE: is this page on? No `tracks` (a journal made before the
 * question) means every pick is on, so an old journal sees no change. Cycle
 * and Recovery keep their own switches. The data of a page that is off stays
 * where it is; this decides only what is drawn.
 */
export function isViewShown(view: ViewId, s: Pick<Settings, 'tracks' | 'cycleTrackerEnabled' | 'nofapEnabled'>): boolean {
  const sw = switchOf(view)
  if (!sw) return true
  if (sw === 'cycle') return s.cycleTrackerEnabled
  if (sw === 'recovery') return s.nofapEnabled
  return !s.tracks || s.tracks.includes(sw)
}

/**
 * True when the journal holds nothing a person made: no entries, no habit
 * ever marked, and only the starter habits `seedJournal` writes. Only then
 * may the welcome swap those starters for the ones the picks bring.
 */
export function isUntouched(d: JournalData): boolean {
  const starters = new Set(seedJournal().habits.map((h) => h.name))
  return d.entries.length === 0
    && Object.values(d.habitLog).every((ids) => ids.length === 0)
    && Object.keys(d.habitValues ?? {}).length === 0
    && d.habits.every((h) => starters.has(h.name))
}

/**
 * The journal after the question is answered. No pick means "I do not know
 * yet", so nothing is hidden. Habits and switches change only on an untouched
 * journal; any other journal keeps every habit it has.
 */
export function applyTracks(d: JournalData, picks: readonly TrackId[]): JournalData {
  const tracks = picks.length ? TRACKS.filter((t) => picks.includes(t)) : [...TRACKS]
  if (!isUntouched(d)) return { ...d, settings: { ...d.settings, storageMode: 'local', tracks } }
  // A new journal only: an existing one ("Back to start screen") keeps its
  // habits and its Cycle and Recovery switches, so nothing changes silently.
  // No pick hides nothing, Cycle and Recovery included.
  const off = picks.length ? { cycleTrackerEnabled: false, nofapEnabled: false } : {}
  const settings: Partial<Settings> = { storageMode: 'local', tracks, ...off }
  const starters = tracks.flatMap((t) => TRACK_CHOICES[t].starter ?? [])
  const list = starters.length ? starters : [TRACK_CHOICES.habits.starter!]
  const habits = list.map((s, order) => ({ id: uid('habit'), startedOn: todayISO(), order, ...s }))
  return { ...d, habits, settings: { ...d.settings, ...settings } }
}
