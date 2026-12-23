import { Minus, Plus } from '@/components/icons'
import { Icon } from '@/components/Icon'
import { Card } from '../ui'
import { Button } from '../ui/button'
import { onRaised } from '../../lib/colors'
import { formatAmount, unitOf } from '../../lib/addictionUnits'

/** One tracked thing and how many times it happened today. */
export interface DayTallyRow {
  /** `null` is the primary streak; otherwise an `AddictionStreak` id. */
  id: string | null
  /** Display name, already through the private-label swap. */
  name: string
  /** Amount today in `unit` — 0 is a clean day. */
  count: number
  /** What the amount is measured in. Absent means `times`. */
  unit?: string
}

/**
 * "Count what happened": for each tracked thing, today's total between a −
 * and a + (sub-screen review, Recovery item 3).
 *
 * It was a row of quick amounts ("+1, 2, 3, 5", "+15m … 3h") that saved on
 * one tap, and nobody could tell whether "3" meant three more or three in
 * total, and the only way back was ⌘Z. A stepper says the total and moves it
 * by one unit step (1, or 15 minutes); the host shows the shared Undo message
 * after every tap (`notify.undo` in `views/NoFap.tsx`), so a mis-tap has a
 * visible way back. The phone's fix sheet keeps its "Add 2 hours" buttons,
 * which say what they add.
 *
 * **No confirm on +.** The first + of a day restarts that streak, which is
 * said under the rows and in the Undo message. The − at the floor removes the
 * day, and that one asks (`onClear`, COD-518).
 *
 * The − is a same-size spacer on a clean day rather than a disabled button,
 * so there is no dead target and the total does not move sideways.
 *
 * Every button here is `secondary` or ghost: the page's one `primary` is
 * Save in "Log a moment".
 */
export function DayTallyCard({ rows, onStep, onClear, bare = false }: {
  rows: DayTallyRow[]
  onStep: (id: string | null, step: number) => void
  /**
   * Take today's row off entirely. The store floors a logged day at one (a
   * minus never undoes a reset), so without this the − stopped at "1 today"
   * and the day could not be removed at all for a tracked addiction (COD-518).
   * The − at the floor calls this instead; the host asks first.
   */
  onClear?: (id: string | null) => void
  /** Render without the `Card` wrapper, for a host that already is one. */
  bare?: boolean
}) {
  const body = (<>
      <ul className="space-y-2">
        {rows.map((r) => {
          const step = unitOf(r.unit).step
          const canLess = r.count > step || (r.count > 0 && !!onClear)
          return (
            <li key={r.id ?? 'primary'} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-card bg-ink-2 px-3 py-2">
              {/* `min-w-40`: a `flex-1 min-w-0` column shrinks to nothing
                  rather than forcing the wrap. The name wraps, never
                  truncates: it is user text. */}
              <div className="min-w-40 flex-1 text-body font-medium break-words text-fg-1">{r.name}</div>
              <div className="flex items-center gap-1">
                {canLess ? (
                  <Button variant="ghost" size="icon-lg"
                    onClick={() => (r.count > step ? onStep(r.id, -step) : onClear?.(r.id))}
                    aria-label={r.count > step ? `Less ${r.name} today, ${formatAmount(step, r.unit)}` : `Remove ${r.name} today`}>
                    <Icon as={Minus} size="sm" />
                  </Button>
                ) : <span aria-hidden className="size-11" />}
                {/* The day's total, in the row's own unit. */}
                <output aria-live="polite" className="min-w-32 text-center text-body font-semibold tabular-nums"
                  style={{ color: onRaised(r.count > 0 ? 'red' : 'green') }}>
                  {r.count > 0 ? formatAmount(r.count, r.unit) : 'Clean today'}
                </output>
                <Button variant="secondary" size="icon-lg" onClick={() => onStep(r.id, step)}
                  aria-label={`More ${r.name} today, ${formatAmount(step, r.unit)}`}>
                  <Icon as={Plus} size="sm" />
                </Button>
              </div>
            </li>
          )
        })}
      </ul>
      <p className="mt-2 text-label text-fg-2">The first + of a day restarts that counter.</p>
</>)
  return bare ? body : (
    <Card hideInfo title="Count what happened">{body}</Card>
  )
}
