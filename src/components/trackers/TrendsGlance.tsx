import { CheckCircle, Flame, Smiley, Target, TrendUp } from '@/components/icons'
import { Card } from '../ui'
import { GlanceTiles, type GlanceTile } from '../insights/GlanceTiles'
import { habitWord } from '../../lib/insightsHabits'
import { MONTHS } from '../../lib/date'
import { CONSISTENCY_LINE, type TrackerSummary } from '../../lib/habitStats'

/**
 * TODAY › TRENDS, "At a glance" (sub-screen review, rule 1): the answer before
 * the charts. Replaced a stat bar that read "17d" and "avg consistency".
 *
 * Owns which tiles show and their words. Does NOT own the arithmetic
 * (`trackerSummary`) or the tile drawing (`insights/GlanceTiles`). A tile
 * with nothing behind it is left out (rule 6), never shown as 0.
 */
export function TrendsGlance({ sum, chartData, ym }: {
  sum: TrackerSummary
  chartData: { mood?: number }[]
  ym: string
}) {
  const tiles: GlanceTile[] = []
  if (sum.buildHabits > 0) {
    tiles.push({ key: 'today', icon: CheckCircle, value: `${sum.todayPct}%`, label: 'Habits done today' })
  }
  if (sum.avgConsistency != null) {
    const word = habitWord(sum.avgConsistency)
    tiles.push({
      key: 'consistency', icon: Target, value: `${sum.avgConsistency}%`, label: 'Consistency',
      detail: `${word}. ${CONSISTENCY_LINE}`, care: word === 'Low',
    })
  }
  if (sum.topStreak > 0 && sum.topStreakHabit) {
    tiles.push({
      key: 'streak', icon: Flame, value: `${sum.topStreak} ${sum.topStreak === 1 ? 'day' : 'days'}`,
      label: 'Longest streak now', detail: sum.topStreakHabit,
    })
  }
  const moods = chartData.map((p) => p.mood).filter((m): m is number => m != null)
  if (moods.length > 0) {
    const avg = moods.reduce((a, b) => a + b, 0) / moods.length
    tiles.push({
      key: 'mood', icon: Smiley, value: `${avg.toFixed(1)} of 10`, label: 'Average mood',
      detail: `${MONTHS[Number(ym.slice(5)) - 1]}, ${moods.length} ${moods.length === 1 ? 'day' : 'days'} logged`,
    })
  }
  if (tiles.length === 0) return null
  return (
    // Zone 1 sits outside any `@container/page`, so the tiles' row query
    // matched nothing and four tiles drew 2x2 at 1440 (measured 307px tall).
    <div className="@container/page">
      <Card icon={TrendUp} band hideInfo title="At a glance">
        <GlanceTiles row label="Habits at a glance" tiles={tiles} />
      </Card>
    </div>
  )
}
