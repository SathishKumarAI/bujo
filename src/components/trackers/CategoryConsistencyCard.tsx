import { SquaresFour } from '@/components/icons'
import { Card } from '../ui'
import { onRaised } from '../../lib/colors'
import { consistency, CONSISTENCY_LINE } from '../../lib/habitStats'
import { habitWord } from '../../lib/insightsHabits'
import { HABIT_CATEGORY_LABEL as NAMES, type Habit, type HabitCategory, type JournalData } from '../../lib/types'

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
    // `consistency` already counts an avoid habit's clean day and a limit's day under the cap as kept.
    const pct = consistency(data, habits.filter((h) => h.category === category), today)
    return pct == null ? [] : [{ category, pct }]
  }).sort((a, b) => b.pct - a.pct)
  if (rows.length === 0) return null

  return (
    <Card icon={SquaresFour} band hideInfo title="By category" subtitle={CONSISTENCY_LINE}>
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
