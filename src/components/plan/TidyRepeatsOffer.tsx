import { useJournal } from '../../store'
import { Button } from '../ui/button'
import { repeatedTasks, TIDY_REPEATS_OFFER } from '../../lib/repeatedTasks'

/**
 * "Tidy 3 repeated tasks?" · made once, on Plan's old-tasks card.
 *
 * OWNS: drawing the offer and its two answers.
 * DOES NOT OWN: which tasks are repeats or what the fold writes
 * (`lib/repeatedTasks.ts`), or the Undo (the store's `tidyRepeats`).
 *
 * Both answers store `TIDY_REPEATS_OFFER` in `settings.declinedOffers`, so the
 * offer is made once. New repeats cannot pile up after it: a move onto a day
 * that holds the same open task no longer writes a copy (`migrateIn`).
 */
export function TidyRepeatsOffer() {
  const { data, tidyRepeats, declineOffer } = useJournal()
  if (data.settings.declinedOffers?.includes(TIDY_REPEATS_OFFER)) return null
  const groups = repeatedTasks(data.entries)
  if (!groups.length) return null
  const extra = groups.reduce((s, g) => s + g.length - 1, 0)
  const names = groups.slice(0, 3).map((g) => `${g[0].text} (${g.length} days)`)
  return (
    <section aria-label="Repeated tasks" className="mb-3 border border-line px-3 py-3">
      <h3 className="text-body font-semibold text-fg-1">
        {groups.length} {groups.length === 1 ? 'task is' : 'tasks are'} open on more than one day in a row
      </h3>
      <ul className="mt-1 list-disc space-y-1 pl-5 text-body text-fg-1">
        {names.map((n) => <li key={n}>{n}</li>)}
        {groups.length > 3 && <li>and {groups.length - 3} more</li>}
      </ul>
      <p className="mt-1 text-body text-fg-2">The newest day of each stays open. The {extra} older {extra === 1 ? 'one is' : 'ones are'} marked moved, so the history stays. Nothing is deleted.</p>
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
        <Button variant="secondary" onClick={tidyRepeats}>Keep one of each</Button>
        <button
          type="button"
          onClick={() => declineOffer(TIDY_REPEATS_OFFER)}
          className="min-h-11 text-body font-semibold text-sec-text hover:underline"
        >
          Leave them
        </button>
      </div>
    </section>
  )
}
