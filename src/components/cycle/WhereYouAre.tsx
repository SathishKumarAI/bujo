import { Target } from '@/components/icons'
import type { ReactNode } from 'react'
import { Card } from '../ui'
import type { PhaseBand } from '../../lib/cycleInsights'

/**
 * WHERE YOU ARE · the desktop's phase bar (round two brief, Body: Cycle).
 *
 * Owns: one bar of the four phases, sized by the person's own average, with
 * today's phase filled; and two rows, the current phase and the next one.
 * Does NOT own the phase arithmetic (`phaseBands`, `phaseOf` in
 * `lib/cycleInsights.ts`) or the prediction.
 *
 * Every segment carries its name and its day range in words, and today's is
 * marked "Today" as well as filled: color is never the only sign. The phase
 * colors are not used here; the bar is the section's own soft and deep.
 *
 * Every date is an ESTIMATE and says so. Not contraception, not advice: the
 * disclaimer under the page stays visible.
 */
export function WhereYouAre({ bands, day, untilNext, early, children }: {
  bands: PhaseBand[]
  /** Today's cycle day, or null before a period is logged. */
  day: number | null
  /** Days to the next period, by the estimate; null when it cannot say. */
  untilNext: number | null
  /** "Early estimate: based on 1 cycle" (`earlyEstimate`), drawn under "day N of about M". */
  early?: string | null
  /** The next-step sentence, when it asks for something. */
  children?: ReactNode
}) {
  const total = bands.length ? bands[bands.length - 1].to : 28
  const i = day == null ? -1 : bands.findIndex((b) => day >= b.from && day <= b.to)
  const now = i >= 0 ? bands[i] : null
  const next = i >= 0 ? bands[(i + 1) % bands.length] : null
  return (
    <Card icon={Target} hideInfo title="Where you are">
      <ol className="flex w-full gap-1" aria-label="Your phases, by cycle day">
        {bands.map((b, k) => {
          const on = k === i
          return (
            <li key={b.id} className="min-w-0" style={{ flexGrow: b.to - b.from + 1, flexBasis: 0 }} aria-current={on ? 'step' : undefined}>
              <div className={`h-3 rounded-pill ${on ? 'bg-sec-fill' : 'bg-sec-mid'}`} />
              <p className={`mt-2 text-body ${on ? 'font-semibold text-fg-1' : 'text-fg-2'}`}>{b.label}</p>
              <p className="text-label text-fg-2">
                {b.from === b.to ? `Day ${b.from}` : `Days ${b.from} to ${b.to}`}
                {on && <span className="font-semibold text-fg-1">, today</span>}
              </p>
            </li>
          )
        })}
      </ol>
      <dl className="mt-4 grid grid-cols-1 gap-x-8 gap-y-2 sm:grid-cols-2">
        <div className="flex flex-wrap gap-x-2">
          <dt className="text-body text-fg-2">Now</dt>
          <dd className="text-body font-semibold text-fg-1">
            {day == null ? 'Log a period to start' : now ? `${now.label}, day ${day} of about ${total}` : `Day ${day}, past the usual length`}
            {early && <span className="block text-label font-normal text-fg-2">{early}</span>}
          </dd>
        </div>
        <div className="flex flex-wrap gap-x-2">
          <dt className="text-body text-fg-2">Next</dt>
          <dd className="text-body font-semibold text-fg-1">
            {next && now && next.from > now.to
              ? `${next.label}, about day ${next.from}`
              : untilNext != null && untilNext > 0 ? `Period, in about ${untilNext} days` : 'An estimate after two periods'}
          </dd>
        </div>
      </dl>
      {children && <div className="mt-4">{children}</div>}
    </Card>
  )
}
