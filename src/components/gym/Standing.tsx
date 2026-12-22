import { useState, type ReactNode } from 'react'
import { TrainCard } from '../page/TrainCard'
import { SPLITS, workoutVolume } from '../../lib/fitness'
import { addDays, dayDiff, fromISODay, todayISO } from '../../lib/date'
import type { JournalData, Split } from '../../lib/types'
import type { StalledLift } from '../../lib/fitness'
import { cn } from '../../lib/cn'

/**
 * Strength's right column and its chart, desktop, round two.
 *
 * Owns: "Where you stand" (sets this week, stalled lifts, records, the link
 * to the rest of the record) with "Change the day" under it, and "Pounds
 * lifted each week". Does NOT own the arithmetic (`lib/fitness.ts`) or the
 * full record (`GymReview`, which the view opens from `link`).
 */
export function WhereYouStand({ unit, setsThisWeek, stalled, records, split, suggested, onSplit, link }: {
  unit: string
  setsThisWeek: number
  stalled: StalledLift[]
  records: number
  split: Split
  suggested: Split
  onSplit: (s: Split) => void
  /** The link that opens the rest of the record. */
  link: ReactNode
}) {
  const [names, setNames] = useState(false)
  const num = 'num block text-display font-bold text-fg-1'
  return (
    <TrainCard title="Where you stand">
      <div className="grid grid-cols-3 gap-3">
        <p><span className={num}>{setsThisWeek}</span><span className="text-body text-fg-2">sets this week</span></p>
        {/* Tapping it names them: a count alone changes nothing you load. */}
        <button type="button" aria-expanded={names} disabled={stalled.length === 0} onClick={() => setNames((v) => !v)}
          className="min-h-11 rounded-control text-left enabled:hover:bg-sec-soft">
          <span className={num}>{stalled.length}</span>
          <span className={cn('text-body', stalled.length ? 'text-sec-text underline' : 'text-fg-2')}>stalled lifts</span>
        </button>
        <p><span className={num}>{records}</span><span className="text-body text-fg-2">records</span></p>
      </div>
      {names && stalled.length > 0 && (
        <ul className="collapse-in mt-3 flex flex-col gap-1 text-body text-fg-1">
          {stalled.map((l) => (
            <li key={l.exercise}>{l.exercise}: stuck at {l.top} {unit} for {l.sessions} sessions</li>
          ))}
        </ul>
      )}
      <div className="mt-3">{link}</div>

      <h3 className="mt-5 mb-2 text-body font-semibold text-fg-1">Change the day</h3>
      <div role="group" aria-label="Training day" className="grid grid-cols-3 gap-2">
        {SPLITS.filter((s) => s.id !== 'other').map((s) => (
          <button key={s.id} type="button" aria-pressed={split === s.id} onClick={() => onSplit(s.id)}
            className={cn('flex min-h-14 flex-col items-center justify-center rounded-control px-2 text-body font-semibold transition-colors',
              split === s.id ? 'bg-sec-fill text-sec-on-fill' : 'bg-sec-soft text-sec-text hover:brightness-95')}>
            {s.label}
            {s.id === suggested && <span className="text-label font-normal">Suggested</span>}
          </button>
        ))}
      </div>
    </TrainCard>
  )
}

const short = (iso: string) => fromISODay(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

/**
 * Pounds lifted per week, seven weeks: lighter bars, the best week in the
 * full section color, the average in the title row, this week labeled. No
 * footnote: the labels say it.
 */
export function WeeklyLiftCard({ data, unit, today = todayISO() }: { data: JournalData; unit: string; today?: string }) {
  const weeks = Array.from({ length: 7 }, (_, i) => {
    const end = addDays(today, -7 * (6 - i))
    const volume = Math.round(data.workouts
      .filter((w) => { const d = dayDiff(w.date, end); return d >= 0 && d < 7 })
      .reduce((a, w) => a + workoutVolume(w), 0))
    return { label: i === 6 ? 'This week' : short(addDays(end, -6)), volume }
  })
  const past = weeks.slice(0, 6).filter((w) => w.volume > 0)
  const avg = past.length ? Math.round(past.reduce((a, w) => a + w.volume, 0) / past.length) : 0
  const max = Math.max(...weeks.map((w) => w.volume))
  const best = max > 0 ? weeks.findIndex((w) => w.volume === max) : -1
  const word = unit === 'kg' ? 'Kilograms' : 'Pounds'
  return (
    <TrainCard title={`${word} lifted each week`} right={avg ? `Average ${avg.toLocaleString()}` : undefined}>
      {max === 0 ? (
        <p className="text-body text-fg-2">Finish a session with weights and reps and your weekly total shows here.</p>
      ) : (
        <>
          <div className="flex h-40 items-end gap-3" aria-hidden>
            {weeks.map((w, i) => (
              <div key={w.label} className="flex h-full min-w-0 flex-1 flex-col justify-end">
                {/* Absolute heights: a percentage on a flex child with no
                    height of its own resolves to nothing (CLAUDE.md). */}
                <div className={cn('rounded-t-control', i === best ? 'bg-sec-fill' : 'bg-sec-mid')}
                  style={{ height: `${Math.max(w.volume ? 4 : 2, Math.round((w.volume / max) * 160))}px` }} />
              </div>
            ))}
          </div>
          <div className="mt-2 flex gap-3" aria-hidden>
            {weeks.map((w, i) => (
              <span key={w.label} className={cn('min-w-0 flex-1 truncate text-center text-label', i === best ? 'font-semibold text-fg-1' : 'text-fg-2')}>
                {w.label}{i === best ? ', best' : ''}
              </span>
            ))}
          </div>
          <ul className="sr-only">
            {weeks.map((w, i) => <li key={w.label}>{w.label}: {w.volume.toLocaleString()} {unit}{i === best ? ', the best week' : ''}</li>)}
          </ul>
        </>
      )}
    </TrainCard>
  )
}

