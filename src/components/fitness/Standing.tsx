import { TrainCard } from '../page/TrainCard'
import { fullLabelOf } from '../../domain/activities'
import { dayDiff, fromISODay, todayISO } from '../../lib/date'
import type { Workout } from '../../lib/types'

/**
 * Cardio's "where you stand" cards, beside the log on desktop (round two).
 *
 * Owns: the week against its target, the mix of activities, and the two
 * history lines. Does NOT own the full record: "Volume, sessions and bests"
 * opens `FitnessReview` under the page, and the view wires that link.
 *
 * One color for every bar (`sec-fill` on its soft track): the colour says
 * "this section", and the words and the percent carry the meaning.
 */

/** One large number and one bar to the weekly target. */
export function WeekCard({ minutes, goal }: { minutes: number; goal: number }) {
  const pct = goal > 0 ? Math.min(100, Math.round((minutes / goal) * 100)) : 0
  return (
    <TrainCard title="This week" right={minutes >= goal ? 'Target met' : `${Math.max(0, goal - minutes)} min to go`}>
      <p className="num text-display font-bold text-fg-1">{minutes}<span className="ml-2 text-body font-normal text-fg-2">of {goal} min</span></p>
      <div className="mt-3 h-3 overflow-hidden rounded-pill bg-sec-soft" role="img" aria-label={`${minutes} of ${goal} minutes this week`}>
        <div className="h-full rounded-pill bg-sec-fill" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-2 text-label text-fg-2">Every activity counts, lifting and games too.</p>
    </TrainCard>
  )
}

/** The mix of activities over the last four weeks, as one list of bars. */
export function MixCard({ sessions, today = todayISO() }: { sessions: Workout[]; today?: string }) {
  const recent = sessions.filter((s) => { const d = dayDiff(s.date, today); return d >= 0 && d < 28 })
  const counts = new Map<string, number>()
  for (const s of recent) {
    const label = fullLabelOf(s.activity)
    counts.set(label, (counts.get(label) ?? 0) + 1)
  }
  const rows = [...counts.entries()].sort((a, b) => b[1] - a[1])
  return (
    <TrainCard title="What you do" right={`${recent.length} ${recent.length === 1 ? 'session' : 'sessions'}, 4 weeks`}>
      {rows.length === 0 ? (
        <p className="text-body text-fg-2">Log a session and the mix of what you do shows here.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map(([label, n]) => {
            const pct = Math.round((n / recent.length) * 100)
            return (
              <li key={label}>
                <div className="flex justify-between gap-3 text-body"><span className="font-medium text-fg-1">{label}</span><span className="num text-fg-2">{pct}%</span></div>
                <div className="mt-1 h-2.5 overflow-hidden rounded-pill bg-sec-soft" aria-hidden>
                  <div className="h-full rounded-pill bg-sec-fill" style={{ width: `${pct}%` }} />
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </TrainCard>
  )
}

const DAY_NAMES = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays']

/** The weekday with the most minutes over the last eight weeks, or null. */
function busiestDay(sessions: Workout[], today = todayISO()): { day: string; minutes: number } | null {
  const mins = Array(7).fill(0) as number[]
  for (const s of sessions) {
    const d = dayDiff(s.date, today)
    if (d < 0 || d >= 56 || !s.durationMin) continue
    mins[fromISODay(s.date).getDay()] += s.durationMin
  }
  const max = Math.max(...mins)
  return max > 0 ? { day: DAY_NAMES[mins.indexOf(max)], minutes: max } : null
}

/** Pace and busiest day, then the link to the full record. */
export function HistoryCard({ avgGap, sessions, children }: { avgGap: number | null; sessions: Workout[]; children: React.ReactNode }) {
  const busy = busiestDay(sessions)
  return (
    <TrainCard title="History">
      <dl className="divide-y divide-line text-body">
        <div className="flex justify-between gap-3 py-3 first:pt-0">
          <dt className="text-fg-1">Pace</dt>
          <dd className="num text-fg-2">{avgGap != null ? `Every ${avgGap} days` : 'Needs four days logged'}</dd>
        </div>
        <div className="flex justify-between gap-3 py-3">
          <dt className="text-fg-1">Busiest day</dt>
          <dd className="num text-right text-fg-2">{busy ? `${busy.day}, ${busy.minutes} min in 8 weeks` : 'Nothing timed yet'}</dd>
        </div>
      </dl>
      <div className="mt-2">{children}</div>
    </TrainCard>
  )
}
