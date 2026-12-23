import { Card } from '../ui'
import { onRaised } from '../../lib/colors'
import { prettyDay } from '../../lib/date'
import type { RepPR } from '../../lib/fitness'

/**
 * Rep records for the focused lift: the most reps ever done at each weight, so
 * high-rep gains register as PRs even when the bar weight is unchanged. Read-only
 * — derived from logged sets via repPRs.
 */
export function RepPRCard({ exercise, records, unit }: { exercise: string; records: RepPR[]; unit: string }) {
  return (
    <Card band title="Rep records" subtitle={<span>Best reps at each weight · <span className="text-sec-text">{exercise}</span></span>} defer>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {records.slice(0, 9).map((r) => (
          <li key={r.weight} className="rounded-card bg-ink-2 px-3 py-2" title={`${r.reps} reps at ${r.weight}${unit}, set ${prettyDay(r.date)}`}>
            <p className="text-heading font-medium" style={{ color: onRaised('green') }}>{r.reps}<span className="ml-0.5 text-label font-normal text-fg-2">reps</span></p>
            <p className="text-label text-fg-1">@ {r.weight}{unit}</p>
            <p className="text-micro text-fg-2">{prettyDay(r.date)}</p>
          </li>
        ))}
      </ul>
    </Card>
  )
}
