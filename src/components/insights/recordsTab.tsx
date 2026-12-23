import type { ReactNode } from 'react'
import { Barbell, Cake, CalendarBlank, Clock, FileText, Image, Shield, Smiley, Trophy } from '@/components/icons'
import { Card } from '../ui'
import { AchievementsCard } from '../AchievementsCard'
import { PaceCard } from '../stats/PaceCard'
import { GlanceTiles, type GlanceTile } from './GlanceTiles'
import { MonthIndex } from './RecordsCards'
import { fullLabelOf } from '../../domain/activities'
import { longestStreak } from '../../lib/stats'
import { prettyDay } from '../../lib/date'
import { monthsLogged } from '../../lib/insightsRecords'
import type { JournalData } from '../../lib/types'

/**
 * INSIGHTS, RECORDS TAB (sub-screen review, December 22).
 *
 * | Card id | What it says |
 * |---|---|
 * | `bests` | Personal records, five tiles across the top |
 * | `achievements` | Next to earn with progress, then Earned (`AchievementsCard`) |
 * | `pace` | Time left, one bar colour and a sentence per row (`stats/PaceCard`) |
 * | `yearsofar` | Your year so far: up to five tiles, a zero left out |
 * | `months` | Browse by month, days logged, no month after this one |
 *
 * This was `stats/LifetimeCards`: Year in review (six rows, six colours,
 * lifetime totals under a "so far" title), the month index (every month any
 * date fell in, so a task dated next month listed January 2027 in December
 * 2026) and Personal records at the bottom. A card with no data is `null`.
 *
 * Owns: what each card says. Does NOT own the arithmetic (`lib/`) or where a
 * card sits (`views/Insights.tsx`, ids in `lib/insightsFilter.ts`).
 */
export function recordsCards(data: JournalData, today: string): Record<string, ReactNode> {
  const bests = personalRecords(data)
  const year = yearSoFar(data, today.slice(0, 4))
  const months = monthsLogged(data, today)
  return {
    bests: bests.length === 0 ? null : (
      <Card icon={Trophy} band hideInfo title="Personal records" subtitle="Your bests so far">
        <GlanceTiles row label="Personal records" tiles={bests} />
      </Card>
    ),
    achievements: <AchievementsCard />,
    pace: <PaceCard />,
    yearsofar: year.length === 0 ? null : (
      <Card icon={CalendarBlank} band hideInfo title="Your year so far" subtitle={today.slice(0, 4)}>
        <GlanceTiles label="Your year so far" tiles={year} />
      </Card>
    ),
    months: months.length === 0 ? null : <MonthIndex months={months} />,
  }
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

function personalRecords(data: JournalData): GlanceTile[] {
  const best = longestStreak(data)
  const bestMood = [...data.metrics].filter((m) => m.mood != null).sort((a, b) => b.mood! - a.mood!)[0]
  const bigWorkout = [...data.workouts].filter((w) => w.durationMin).sort((a, b) => b.durationMin! - a.durationMin!)[0]
  const pickBest = [...(data.pickleball ?? [])].filter((p) => p.gamesWon > 0).sort((a, b) => b.gamesWon - a.gamesWon)[0]
  const perDay = data.entries.reduce<Record<string, number>>((m, e) => { if (e.date) m[e.date] = (m[e.date] ?? 0) + 1; return m }, {})
  const busiest = Object.entries(perDay).sort((a, b) => b[1] - a[1])[0]
  const out: GlanceTile[] = []
  if (best > 0) out.push({ key: 'streak', icon: Shield, value: plural(best, 'day', 'days'), label: 'Longest streak' })
  if (bestMood?.mood != null) out.push({ key: 'mood', icon: Smiley, value: `${bestMood.mood} of 10`, label: 'Best mood', detail: prettyDay(bestMood.date) })
  if (bigWorkout) out.push({ key: 'workout', icon: Clock, value: `${bigWorkout.durationMin} min`, label: 'Longest workout', detail: fullLabelOf(bigWorkout.activity, bigWorkout.subActivity) })
  if (pickBest) out.push({ key: 'pickleball', icon: Trophy, value: plural(pickBest.gamesWon, 'win', 'wins'), label: 'Best pickleball day', detail: prettyDay(pickBest.date) })
  if (busiest) out.push({ key: 'busiest', icon: FileText, value: plural(busiest[1], 'entry', 'entries'), label: 'Busiest day', detail: prettyDay(busiest[0]) })
  return out
}

/** This calendar year's totals; a stat that is zero is left out (brief: no "0 photos kept"). */
function yearSoFar(data: JournalData, y: string): GlanceTile[] {
  const moods = data.metrics.filter((m) => m.mood != null && m.date.startsWith(y)).map((m) => m.mood!)
  const avg = moods.length ? Math.round((moods.reduce((a, b) => a + b, 0) / moods.length) * 10) / 10 : null
  const photos = data.memories.filter((m) => m.photo && m.date.startsWith(y)).length + data.monthly.filter((m) => m.photo && m.ym.startsWith(y)).length
  const tiles: (GlanceTile | null)[] = [
    { key: 'entries', icon: FileText, value: String(data.entries.filter((e) => e.date?.startsWith(y)).length), label: 'Entries' },
    { key: 'workouts', icon: Barbell, value: String(data.workouts.filter((w) => w.date.startsWith(y)).length), label: 'Workouts' },
    avg == null ? null : { key: 'mood', icon: Smiley, value: String(avg), label: 'Average mood', detail: 'Out of 10' },
    { key: 'photos', icon: Image, value: String(photos), label: 'Photos kept' },
    { key: 'birthdays', icon: Cake, value: String(data.birthdays.length), label: 'Birthdays', detail: 'Tracked' },
  ]
  return tiles.filter((t): t is GlanceTile => t != null && t.value !== '0')
}
