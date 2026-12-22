import { plain } from '../../lib/plain'
import { Plus } from '@/components/icons'
import { Icon } from '@/components/Icon'
import { Card } from '../ui'
import { Button } from '../ui/button'
import { EQUIPMENT_LABEL, type HomeExercise } from '../../lib/homeExercises'
import type { Progression } from '../../lib/homeProgress'

/**
 * ZONE 1/2 · the movements you have outgrown, and the next one in each chain.
 *
 * The library has carried `easier`/`harder` on 30 of its 83 movements since it
 * was written, and `progressionChain` rendered that chain in the catalogue —
 * where you read it while browsing, which is the one moment you are not asking
 * "what should I do today". Nothing ever read the chain back against what had
 * actually been logged, so the page could show you an 83-movement library and
 * never once tell you to move on.
 *
 * **The evidence is on screen, as text.** `met 6 of 6 sessions · best 12`, not
 * an arrow with the sample size in a `title`: a tooltip loses to an arrow on a
 * desktop and does not exist at all on a phone, which is how a lapse once read
 * as a 5.0 → 6.5 improvement in this app. The claim being made here is "you
 * have completed this prescription N times", so N is the sentence.
 *
 * **The equipment is named** whenever the next movement needs any. This is a
 * *home* library — "what you have" is one of the three filters in the catalogue
 * for exactly that reason — and a suggestion to buy a kettlebell is not a
 * suggestion. It is stated rather than filtered because nothing persists which
 * kit you own yet (`exercisesForKit` exists and has no call site); when that
 * lands, this list should narrow instead of explain.
 *
 * Renders nothing when there is nothing to suggest. An empty "ready to
 * progress" frame is a page telling you it has an opinion when it does not.
 */
export function ProgressionNudge({ rows, onAdd, max = 3 }: {
  rows: Progression[]
  onAdd: (ex: HomeExercise) => void
  /** Rows drawn; the desktop passes 2. */
  max?: number
}) {
  if (rows.length === 0) return null

  /* `max`: the desktop draws two rows (round two redesign: "two rows with
     the new movement in bold"); the phone keeps three. The rest are counted
     in the title's figure rather than dropped silently: a count that shrinks
     with no explanation is how "3 of 5" becomes "there are only 3". */
  const shown = rows.slice(0, max)

  return (
    <Card
      hideInfo
      title="Ready to progress"
      right={<span className="text-body text-fg-2">{shown.length < rows.length ? `${shown.length} of ${rows.length}` : rows.length} movement{rows.length === 1 ? '' : 's'}</span>}
    >
      <ul className="divide-y divide-line">
        {shown.map((r) => (
          <li key={r.from.id} className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 py-3">
            <div className="min-w-0 flex-1">
              <p className="text-body font-semibold text-fg-1">{r.to.name}</p>
              {/* In words, not an arrow (owner, 2026-11-13: no symbols). */}
              <p className="text-body text-fg-2">
                Replaces {r.from.name.toLowerCase()}.{r.to.equipment !== 'none' && <> Needs {EQUIPMENT_LABEL[r.to.equipment].toLowerCase()}.</>}
              </p>
              {/* The sentence IS the evidence. `met` against `logged` rather
                  than `met` alone, so three good sessions out of nine cannot
                  read the same as three out of three. */}
              <p className="text-label text-fg-2">
                <span>{plain(r.target)}</span> met in <span className="num">{r.met}</span> of{' '}
                <span className="num">{r.logged}</span> session{r.logged === 1 ? '' : 's'}, best set{' '}
                <span className="num">{r.bestReps}</span>
              </p>
            </div>
            <Button
              variant="secondary"
              size="lg"
              onClick={() => onAdd(r.to)}
              className="shrink-0"
              /* Leads with the painted "Add 3 sets of 12". */
              aria-label={`Add ${plain(r.to.reps)} of ${r.to.name} to today’s session`}
            >
              <Icon as={Plus} size="sm" /> Add {plain(r.to.reps)}
            </Button>
          </li>
        ))}
      </ul>
    </Card>
  )
}
