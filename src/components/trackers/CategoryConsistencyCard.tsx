import { SquaresFour } from '@/components/icons'
import { Card } from '../ui'
import { onRaised } from '../../lib/colors'
import { completionRate30 } from '../../lib/habitStats'
import { habitWord } from '../../lib/insightsHabits'
import type { Habit, HabitCategory, JournalData } from '../../lib/types'

/** Real names for the stored category codes (sub-screen review, rule 4). */
const NAMES: Record<HabitCategory, string> = {
  stimulant: 'Stimulants', food: 'Food', movement: 'Movement', wellness: 'Wellness', custom: 'Other',
}

/**
 * Each category's 30-day consistency as a ranked list in one colour, with the
 * percent and Steady, Okay or Low (sub-screen review: a ring or radar becomes a
 * ranked list). It was a radar of `habitConsistency`, which counts an AVOID
 * habit as done on the day you logged it, so slipping on coffee raised
 * "Stimulants". A limit here counts the scheduled days you stayed under.
 * Hidden when no category has a scheduled day (rule 6).
 */
export function CategoryConsistencyCard({
  categories, habits, data, today,
}: {
  categories: HabitCategory[]
  habits: Habit[]
  data: JournalData
  today: string
}) {
  const rows = categories.flatMap((category) => {
    const pcts = habits
      .filter((h) => h.category === category)
      .map((h) => ({ h, r: completionRate30(data, h, today) }))
      .filter((x) => x.r.scheduled > 0)
      // `habitDoneOn` is a slip for an avoid habit and already a kept day for a `limit`.
      .map(({ h, r }) => (h.avoid && h.type !== 'limit' ? 100 - r.pct : r.pct))
    return pcts.length ? [{ category, pct: Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length) }] : []
  }).sort((a, b) => b.pct - a.pct)
  if (rows.length === 0) return null

  return (
    <Card icon={SquaresFour} band hideInfo title="By category" subtitle="Last 30 days, a limit counts the days you stayed under">
      <ul className="space-y-3">
        {rows.map(({ category, pct }) => {
          const word = habitWord(pct)
          const care = word === 'Low'
          return (
            <li key={category} className="grid grid-cols-[minmax(0,6rem)_minmax(0,1fr)_6.5rem] items-center gap-3 text-body">
              <span className="truncate text-fg-1">{NAMES[category]}</span>
              <span className="h-2 overflow-hidden rounded-pill bg-ink-2" aria-hidden="true">
                <span className={`block h-full rounded-pill ${care ? '' : 'bg-sec-fill'}`} style={{ width: `${pct}%`, ...(care ? { background: onRaised('peach') } : null) }} />
              </span>
              <span className="text-right">
                <span className="num font-medium text-fg-1">{pct}%</span>{' '}
                <span className={care ? '' : 'text-fg-2'} style={care ? { color: onRaised('peach') } : undefined}>{word}</span>
              </span>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}
