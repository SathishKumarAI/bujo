import { Barbell } from '@/components/icons'
import { Card } from '../ui'
import { HOME_ROUTINES } from '../../lib/homeProgramming'

/**
 * CHOOSE A ROUTINE, desktop (round two redesign): every routine as a large
 * tile with its full name, "Dumbbell full body" and not "DB". A tap loads it
 * into today's session; the tile you loaded is filled.
 *
 * It replaced seven dense chips in the act column whose labels were cut to
 * fit 384px. The phone keeps its own routine cards (`SessionPhone`).
 *
 * `onBrowse` is the one link the brief allows for making your own routine
 * and browsing the library: both are the Movements guide, where every
 * movement has an Add.
 */
export function RoutineTiles({ value, onPick, onBrowse, count }: {
  value: string | null
  onPick: (id: string) => void
  onBrowse: () => void
  /** How many movements the library holds, for the link's label. */
  count: number
}) {
  return (
    <Card icon={Barbell} hideInfo title="Choose a routine" right={<span className="text-body text-fg-2">You can edit every exercise</span>}>
      <ul className="grid grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))] gap-3">
        {HOME_ROUTINES.map((r) => {
          const on = r.id === value
          const name = r.name.split(' · ')[0]
          return (
            <li key={r.id}>
              <button type="button" aria-pressed={on} onClick={() => onPick(r.id)}
                className={`flex h-full min-h-24 w-full flex-col items-start justify-end gap-0.5 rounded-card p-4 text-left transition-colors ${
                  on ? 'bg-sec-fill text-sec-on-fill' : 'bg-sec-soft text-sec-text hover:shadow-raise'
                }`}>
                <span className="text-heading font-bold">{name}</span>
                <span className="text-label">{r.focus}</span>
              </button>
            </li>
          )
        })}
      </ul>
      <button type="button" onClick={onBrowse}
        className="mt-3 min-h-11 text-body font-semibold text-sec-text underline-offset-2 hover:underline">
        Make your own from {count} movements
      </button>
    </Card>
  )
}
