import { rangeText } from '../../lib/cycleDay'
import type { ComingItem } from '../../lib/cycleCompare'

/**
 * COMING UP · what usually happens next, from the same rule as Compare your
 * cycles (three full cycles, within seven days).
 *
 * Owns: the list and its footnote. Does not own the rule
 * (`lib/cycleCompare.ts` `comingUp`). Hidden for Changes near menopause by
 * the page. A feeling is a dot and the period a square, so the color is
 * never the only sign.
 */
export function ComingUp({ items, full }: { items: ComingItem[]; full: number }) {
  return (
    <section aria-labelledby="cycle-coming" className="border-t-[3px] border-fg-1 pt-4">
      <h2 id="cycle-coming" className="text-title font-bold text-fg-1">Coming up</h2>
      {items.length === 0 ? (
        <p className="mt-3 text-body text-fg-2">
          {full < 3 ? 'Three full cycles are needed to see what usually comes next.' : 'Nothing that usually comes back is due in the rest of this cycle.'}
        </p>
      ) : (
        <ul className="mt-2">
          {items.map((it) => (
            <li key={`${it.from}${it.text}`} className="grid grid-cols-[1rem_minmax(0,1fr)] items-center gap-x-4 gap-y-1 border-b border-line py-3 sm:grid-cols-[1rem_15rem_minmax(0,1fr)]">
              <i aria-hidden="true" className={it.kind === 'bleed' ? 'cyc-square' : 'cyc-dot'} />
              <span className="text-body font-bold text-fg-1">{rangeText(it.from, it.to)}</span>
              <span className="col-start-2 text-body text-fg-1 sm:col-start-3">{it.text}</span>
            </li>
          ))}
        </ul>
      )}
      {full >= 3 && (
        <p className="mt-3 text-label text-fg-2">Based on your last {full} full cycles. Your body may do something different.</p>
      )}
    </section>
  )
}
