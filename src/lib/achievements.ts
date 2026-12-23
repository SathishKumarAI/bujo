// Achievement badges (inspired by HarambeFit's badge system). Pure + derived
// from existing journal data — nothing new is stored; a badge is earned the
// moment the data satisfies its predicate. Framework-free so it's unit-tested.
import type { JournalData } from './types'
import { longestStreak } from './stats'
import { personalRecords } from './fitness'
import { fastHours } from './fasting'
import { dayDiff, todayISO } from './date'

/** Live abstinence streak in days (since nofap.startedOn) — not the relapse-only `best`. */
const cleanDays = (d: JournalData) => Math.max(0, dayDiff(d.nofap.startedOn, todayISO()))

export interface Achievement {
  id: string
  label: string
  desc: string
  earned: (d: JournalData) => boolean
  /**
   * How far along an unearned badge is, for "72 of 100 entries" and its bar.
   * Only on a badge that is a count; a first-time badge has none and shows
   * its `desc` instead.
   */
  goal?: { need: number; unit: string; have: (d: JournalData) => number }
}

const workouts = (d: JournalData) => d.workouts.length
const homeWorkouts = (d: JournalData) => d.workouts.filter((w) => w.activity === 'homeWorkout').length
const moodDays = (d: JournalData) => d.metrics.filter((m) => m.mood != null).length
const activeHabits = (d: JournalData) => d.habits.filter((h) => !h.archived).length
const fasts = (d: JournalData) => d.fasts ?? []

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first-entry', label: 'First words', desc: 'Log your first journal entry', earned: (d) => d.entries.length >= 1 },
  { id: 'entries-100', label: 'Centurion', desc: 'Log 100 entries', goal: { need: 100, unit: 'entries', have: (d) => d.entries.length }, earned: (d) => d.entries.length >= 100 },
  { id: 'streak-7', label: 'One week on', desc: '7-day journaling streak', goal: { need: 7, unit: 'days in a row', have: longestStreak }, earned: (d) => longestStreak(d) >= 7 },
  { id: 'streak-30', label: 'Unbroken', desc: '30-day journaling streak', goal: { need: 30, unit: 'days in a row', have: longestStreak }, earned: (d) => longestStreak(d) >= 30 },
  { id: 'habits-5', label: 'Routine', desc: 'Track 5 habits at once', goal: { need: 5, unit: 'habits', have: activeHabits }, earned: (d) => activeHabits(d) >= 5 },
  { id: 'mood-30', label: 'Self-aware', desc: 'Log your mood on 30 days', goal: { need: 30, unit: 'days with mood', have: moodDays }, earned: (d) => moodDays(d) >= 30 },
  { id: 'first-workout', label: 'Day one', desc: 'Log your first workout', earned: (d) => workouts(d) >= 1 },
  { id: 'workouts-50', label: 'Gym rat', desc: 'Log 50 workouts', goal: { need: 50, unit: 'workouts', have: workouts }, earned: (d) => workouts(d) >= 50 },
  { id: 'home-10', label: 'No excuses', desc: 'Log 10 home workouts', goal: { need: 10, unit: 'home workouts', have: homeWorkouts }, earned: (d) => homeWorkouts(d) >= 10 },
  { id: 'first-pr', label: 'Personal best', desc: 'Set your first lifting PR', earned: (d) => personalRecords(d).length >= 1 },
  { id: 'first-fast', label: 'Fasted', desc: 'Complete your first fast', earned: (d) => fasts(d).length >= 1 },
  { id: 'fast-16', label: '16:8', desc: 'Complete a 16-hour fast', earned: (d) => fasts(d).some((f) => fastHours(f) >= 16) },
  { id: 'photos-2', label: 'Progress', desc: 'Keep two progress photos', goal: { need: 2, unit: 'progress photos', have: (d) => (d.progressPhotos ?? []).length }, earned: (d) => (d.progressPhotos ?? []).length >= 2 },
  { id: 'clean-7', label: '7 days clean', desc: 'A 7-day abstinence streak', goal: { need: 7, unit: 'clean days', have: (d) => Math.max(d.nofap.best, cleanDays(d)) }, earned: (d) => Math.max(d.nofap.best, cleanDays(d)) >= 7 },
]

/** How far toward an unearned badge's goal, 0 to 1, or null for a badge with none. */
export function achievementProgress(a: Achievement, d: JournalData): { have: number; frac: number } | null {
  if (!a.goal) return null
  const have = Math.min(a.goal.need, a.goal.have(d))
  return { have, frac: have / a.goal.need }
}

/** The badges currently earned, in catalogue order. */
export function earnedAchievements(d: JournalData): Achievement[] {
  return ACHIEVEMENTS.filter((a) => a.earned(d))
}
