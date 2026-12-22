import type { ReactNode } from 'react'
import { Check } from '@/components/icons'
import { Icon } from '@/components/Icon'
import { Button } from '../ui/button'
import { TrainCard } from '../page/TrainCard'
import { PracticeTick } from './PracticeTick'
import { TWELVE_WEEK } from '../../lib/pickleballAcademy'
import { cn } from '../../lib/cn'

/**
 * COACHING'S 12-WEEK PLAN, desktop, round two: twelve week tiles, and the
 * open week under them as one panel.
 *
 * Owns: the tiles and the open week's drawing (focus, what to do, drills with
 * a Drilled tick each, the goal, Mark week done). Does NOT own the program's
 * state (`settings.coachingStart`, `coachingWeeksDone`, the notes), which the
 * view keeps, or the week's record (`record`, the view's `WeekRecord`).
 *
 * A tile says its state in words as well as color: "Now", "Done", or the
 * sessions played in that week. The current week opens by itself.
 */
export function WeekPlan({ started, current, done, open, onOpen, onToggle, onStart, playedIn, record, footer }: {
  started: boolean
  /** The calendar week of the program, 1 to 12; 0 before it starts. */
  current: number
  done: number[]
  open: number | null
  onOpen: (week: number) => void
  onToggle: (week: number) => void
  onStart: () => void
  /** Sessions logged inside a week, joined by date (`lib/coachingWeek.ts`). */
  playedIn: (week: number) => number
  /** What you did in the week and its note. */
  record: (week: number) => ReactNode
  /** The start date and Reset, at the foot. */
  footer?: ReactNode
}) {
  const w = open != null ? TWELVE_WEEK.find((x) => x.week === open) : undefined
  return (
    <TrainCard title="12-week plan" right={started ? `${done.length} of 12 done` : 'Not started'}>
      {!started && (
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <ul className="min-w-0 flex-1 list-disc pl-5 text-body text-fg-2">
            <li>Fundamentals, dinks, the third-shot drop, resets, hands, strategy, match play.</li>
            <li>Drill more than you play.</li>
          </ul>
          <Button variant="secondary" onClick={onStart}>Start the program</Button>
        </div>
      )}
      <div className="@container/weeks">
        <div className="grid grid-cols-3 gap-2 @min-[34rem]/weeks:grid-cols-6">
          {TWELVE_WEEK.map((x) => {
            const isDone = done.includes(x.week)
            const isNow = started && x.week === current
            const n = started ? playedIn(x.week) : 0
            const note = isNow ? 'Now' : isDone ? 'Done' : n ? `${n} ${n === 1 ? 'session' : 'sessions'}` : ''
            return (
              <button
                key={x.week}
                type="button"
                aria-expanded={open === x.week}
                aria-controls="coaching-week-panel"
                onClick={() => onOpen(x.week)}
                className={cn(
                  'flex min-h-16 flex-col items-center justify-center rounded-control px-1 text-body font-semibold transition-colors',
                  isNow ? 'bg-sec-fill text-sec-on-fill' : isDone || n ? 'bg-sec-soft text-sec-text' : 'bg-ink-2 text-fg-1 hover:bg-sec-soft',
                  open === x.week && 'outline-2 outline-offset-2 outline-sec-text',
                )}
              >
                <span className="inline-flex items-center gap-1">{isDone && <Icon as={Check} size="sm" />}Week {x.week}</span>
                {note && <span className="text-label font-normal">{note}</span>}
              </button>
            )
          })}
        </div>
      </div>

      {w && (
        <div id="coaching-week-panel" className="collapse-in mt-5 flex flex-col gap-3 border-t border-line pt-4">
          <h3 className="text-title font-bold text-fg-1">Week {w.week}: {w.focus}</h3>
          <p className="text-body text-fg-2">{w.skills}</p>
          <p className="text-body text-fg-1">{w.doThis}</p>
          <div>
            <h4 className="mb-1 text-body font-semibold text-fg-1">Drills</h4>
            <ul className="divide-y divide-line">
              {w.drills.map((d) => (
                <li key={d} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-1.5 text-body text-fg-1">
                  <span className="min-w-0 flex-1">{d}</span>
                  <PracticeTick kind="drill" name={d} />
                </li>
              ))}
            </ul>
          </div>
          <p className="text-body text-fg-1"><span className="font-semibold">Goal:</span> {w.goal}</p>
          <button
            type="button"
            aria-pressed={done.includes(w.week)}
            onClick={() => onToggle(w.week)}
            className="inline-flex min-h-11 items-center gap-2 self-start rounded-control text-body font-medium text-fg-1"
          >
            <span aria-hidden className={cn('grid size-6 place-items-center rounded-[6px] border-2',
              done.includes(w.week) ? 'border-sec-fill bg-sec-fill text-sec-on-fill' : 'border-input')}>
              {done.includes(w.week) && <Icon as={Check} size="sm" />}
            </span>
            Week {w.week} done
          </button>
          {record(w.week)}
        </div>
      )}
      {footer && <div className="mt-4 border-t border-line pt-3">{footer}</div>}
    </TrainCard>
  )
}

/** The library: each chapter of the coaching manual, with its count. */
export function LibraryCard({ chapters, value, onPick, disclaimer }: {
  chapters: readonly { id: string; label: string; count?: number }[]
  value: string
  onPick: (id: string) => void
  /** The long "for education only" sentence, said to a screen reader. */
  disclaimer: string
}) {
  return (
    <TrainCard title="Library">
      <ul className="divide-y divide-line">
        {chapters.map((c) => (
          <li key={c.id}>
            <button type="button" aria-pressed={value === c.id} onClick={() => onPick(value === c.id ? 'program' : c.id)}
              className={cn('flex min-h-12 w-full items-center justify-between gap-3 text-left text-body',
                value === c.id ? 'font-semibold text-sec-text' : 'text-fg-1 hover:text-sec-text')}>
              <span>{c.label}</span>
              {c.count != null && <span className="num text-fg-2">{c.count}</span>}
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-body text-fg-2">For education only.<span className="sr-only"> {disclaimer}</span></p>
    </TrainCard>
  )
}
