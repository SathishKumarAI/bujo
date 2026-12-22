import { dayDiff } from './date'
import { epley1RM, neglectedMuscles, weeklyActiveMinutes } from './fitness'
import { MUSCLES } from './muscles'
import { weekdayPerformance } from './pickleball'
import type { JournalData } from './types'

/**
 * HISTORY'S "ASK YOUR DATA", the answers (owner follow-up, 2026-12-22).
 *
 * Owns: one sentence per question, computed from the journal, each carrying
 * its sample size, and the floor under which it says "Not enough data yet"
 * instead of a figure the sample cannot support. Does NOT own the link to the
 * page panel that answers it at length (`views/History.tsx` QUESTIONS).
 *
 * Floors, and why each is where it is:
 *
 * | Question | Floor | Sample |
 * |---|---|---|
 * | training | 3 sessions in 28 days | sessions, workouts and pickleball |
 * | stronger | 4 sessions of the most-logged lift | that lift's sessions with a weight and reps |
 * | neglect | 3 strength sessions in 30 days | strength sessions |
 * | play | 20 games, and 6 on the best weekday | games scored |
 * | milestone | 1 session | every session |
 */
export const FLOORS = { training: 3, stronger: 4, neglect: 3, playGames: 20, playDay: 6, milestone: 1 } as const

export type QuestionId = 'training' | 'stronger' | 'neglect' | 'play' | 'milestone'

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`
const within = (date: string, today: string, days: number) => { const d = dayDiff(date, today); return d >= 0 && d < days }

function training(data: JournalData, today: string): string {
  const n = data.workouts.filter((w) => within(w.date, today, 28)).length
    + (data.pickleball ?? []).filter((p) => within(p.date, today, 28)).length
  if (n < FLOORS.training) return `Not enough data yet: ${plural(n, 'session')} in the last 4 weeks, ${FLOORS.training} needed.`
  const min = Math.round(weeklyActiveMinutes(data, today, 28) / 4)
  return `${plural(n, 'session')} in the last 4 weeks, about ${Math.round(n / 4 * 10) / 10} a week${min > 0 ? ` and ${min} minutes a week` : ''}.`
}

/** Best estimated one-rep max per day for each lift, from working set rows. */
function liftDays(data: JournalData): Map<string, { name: string; days: Map<string, number> }> {
  const lifts = new Map<string, { name: string; days: Map<string, number> }>()
  for (const w of data.workouts) {
    for (const r of w.setRows ?? []) {
      const name = r.exercise?.trim()
      if (!name || r.kind === 'warmup' || !(r.weight ?? 0) || !(r.reps ?? 0)) continue
      const key = name.toLowerCase()
      const lift = lifts.get(key) ?? { name, days: new Map() }
      lift.days.set(w.date, Math.max(lift.days.get(w.date) ?? 0, epley1RM(r.weight!, r.reps!)))
      lifts.set(key, lift)
    }
  }
  return lifts
}

function stronger(data: JournalData): string {
  const top = [...liftDays(data).values()].sort((a, b) => b.days.size - a.days.size)[0]
  const n = top?.days.size ?? 0
  if (!top || n < FLOORS.stronger) {
    return `Not enough data yet: ${top ? `${top.name} has ${plural(n, 'session')}` : 'no lift logged with a weight and reps'}, ${FLOORS.stronger} needed.`
  }
  // Full ISO dates, so the order holds across a new year.
  const best = [...top.days.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([, v]) => v)
  const first = Math.max(...best.slice(0, 3))
  const last = Math.max(...best.slice(-3))
  const unit = data.settings.weightUnit
  const way = last > first ? 'up from' : last < first ? 'down from' : 'level with'
  return `${top.name}: estimated best single ${last} ${unit} in your last 3 sessions, ${way} ${first} ${unit} in your first 3, over ${plural(n, 'session')}.`
}

function neglect(data: JournalData, today: string): string {
  const n = data.workouts.filter((w) => w.split && within(w.date, today, 30)).length
  if (n < FLOORS.neglect) return `Not enough data yet: ${plural(n, 'strength session')} in the last 30 days, ${FLOORS.neglect} needed.`
  const left = neglectedMuscles(data, today, 10)
  if (left.length === 0) return `Every muscle group had work in the last 10 days, from ${plural(n, 'strength session')} in 30.`
  const name = MUSCLES.find((m) => m.id === left[0].muscle)?.name ?? 'One muscle group'
  const since = left[0].daysSince == null ? 'never logged' : `last trained ${left[0].daysSince} days ago`
  const more = left.length > 1 ? `, and ${left.length - 1} more` : ''
  return `${name} has had no work in 10 days (${since})${more}, from ${plural(n, 'strength session')} in 30.`
}

function play(data: JournalData): string {
  const days = weekdayPerformance(data)
  const games = days.reduce((a, d) => a + d.games, 0)
  if (games < FLOORS.playGames) return `Not enough data yet: ${plural(games, 'game')} scored, ${FLOORS.playGames} needed.`
  const best = days.filter((d) => d.games >= FLOORS.playDay).sort((a, b) => b.winPct - a.winPct)[0]
  if (!best) return `Not enough data yet: no weekday has ${FLOORS.playDay} games of your ${games}.`
  const overall = Math.round((days.reduce((a, d) => a + d.gamesWon, 0) / games) * 100)
  return `${best.day}: ${best.winPct}% of ${plural(best.games, 'game')} won, against ${overall}% over all ${games}.`
}

const MILESTONES = [10, 25, 50, 100, 150, 200, 250, 300, 400, 500, 750, 1000]

function milestone(data: JournalData): string {
  const n = data.workouts.length + (data.pickleball ?? []).length
  if (n < FLOORS.milestone) return 'Not enough data yet: no session logged.'
  const next = MILESTONES.find((m) => m > n) ?? Math.ceil((n + 1) / 500) * 500
  return `${plural(n, 'session')} logged; the next milestone, ${next}, is ${next - n} away.`
}

/** One sentence for each question, from the journal as it stands on `today`. */
export function answer(id: QuestionId, data: JournalData, today: string): string {
  if (id === 'training') return training(data, today)
  if (id === 'stronger') return stronger(data)
  if (id === 'neglect') return neglect(data, today)
  if (id === 'play') return play(data)
  return milestone(data)
}
