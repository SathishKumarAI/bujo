import type { Habit, JournalData, Settings } from './types'
import type { ViewId } from '../components/shell/viewChrome'
import { seedJournal, uid } from './storage'
import { todayISO } from './date'

/**
 * WHAT YOU KEEP TRACK OF · the welcome's one question, as data.
 *
 * Owns: the six choices, which pages each one stands for, the starter habit
 * each one brings, and how a set of picks is written to the journal.
 * Does NOT own: drawing the question (`views/Welcome.tsx`) or hiding a page
 * (`components/shell/sections.ts`, `SectionGates`).
 *
 * Cycle and Recovery already have switches (`cycleTrackerEnabled`,
 * `nofapEnabled`). Neither is one of the six, so answering the question turns
 * both off on a new journal. The six have no switch yet; the picks are kept in
 * `settings.tracks` so Task 5 can hide the pages listed in `views` here.
 */
export const TRACKS = ['habits', 'food', 'exercise', 'mood', 'tasks', 'reading'] as const
export type TrackId = (typeof TRACKS)[number]

type Starter = Pick<Habit, 'name' | 'category' | 'color'>

export const TRACK_CHOICES: Record<TrackId, { label: string; hint: string; views: ViewId[]; starter?: Starter }> = {
  habits: { label: 'Habits', hint: 'Things you do each day', views: ['today', 'insights-habits'], starter: { name: 'Drink water', category: 'wellness', color: 'sky' } },
  food: { label: 'Food', hint: 'What you eat', views: ['nutrition'], starter: { name: 'Vegetables', category: 'food', color: 'green' } },
  exercise: { label: 'Exercise', hint: 'Workouts and sport', views: ['fitness', 'gym', 'program', 'pickleball', 'pullups', 'homeworkout', 'insights-body'], starter: { name: 'Exercise', category: 'movement', color: 'teal' } },
  mood: { label: 'Mood', hint: 'How you feel and sleep', views: ['today-checkin', 'insights-mood'] },
  tasks: { label: 'Tasks', hint: 'Things to do', views: ['today-tasks', 'plan', 'insights-tasks'] },
  reading: { label: 'Reading', hint: 'Books you read', views: ['reading'], starter: { name: 'Read', category: 'wellness', color: 'lavender' } },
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
