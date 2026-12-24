import { useJournal } from '../../store'
import { Button } from '../ui/button'
import { describeMerge, duplicateHabits, mergeOfferKey } from '../../lib/habitMerge'

/**
 * "Merge Water 2L into Water?" · the offer, once per pair, inside the Habits card.
 *
 * OWNS: drawing the first open offer and its two answers.
 * DOES NOT OWN: which habits look alike or what a merge writes
 * (`lib/habitMerge.ts`), or the Undo (the store's `mergeHabits`).
 *
 * Renders nothing when there is no pair, so a journal without look-alikes
 * never sees it. "Keep both" stores the pair in `settings.declinedOffers`.
 */
export function HabitMergeOffer() {
  const { data, mergeHabits, declineOffer } = useJournal()
  const pair = duplicateHabits(data)[0]
  if (!pair) return null
  const { from, into } = pair
  return (
    <section aria-label={`Merge ${from.name} into ${into.name}?`} className="mb-3 border border-line px-3 py-3">
      <h3 className="text-body font-semibold text-fg-1">Merge {from.name} into {into.name}?</h3>
      <p className="mt-1 text-body text-fg-2">They look like one habit. Nothing is lost:</p>
      <ul className="mt-1 list-disc space-y-1 pl-5 text-body text-fg-1">
        {describeMerge(data, pair).map((line) => <li key={line}>{line}</li>)}
      </ul>
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
        <Button variant="secondary" onClick={() => mergeHabits(from.id, into.id)}>Merge into {into.name}</Button>
        <button
          type="button"
          onClick={() => declineOffer(mergeOfferKey(from.id, into.id))}
          className="min-h-11 text-body font-semibold text-sec-text hover:underline"
        >
          Keep both
        </button>
      </div>
    </section>
  )
}
