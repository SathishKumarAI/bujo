import { Barbell } from '@/components/icons'
import { Icon } from '@/components/Icon'
import { Card, Input, Textarea } from '../ui'
import { StatefulButton } from '../ui/stateful'
import { EmptyFrame } from '../page'
import { onRaised } from '../../lib/colors'
import { HOME_ROUTINES } from '../../lib/homeProgramming'
import { exerciseById, FAMILY_SHORT } from '../../lib/homeExercises'

export interface SessionItem { id: string; name: string; reps: string }

/**
 * TODAY'S SESSION, desktop: the list a routine or an Add filled, edited and
 * logged. The routine picker is `RoutineTiles` above it since the round two
 * redesign (it was a chip row in here), so the view owns which routine is
 * loaded and passes it in for the how-to line.
 *
 * Lifted out of `views/HomeWorkout.tsx` when the page went onto the three-zone
 * contract, for the reason the workspace rule gives — the view was one file
 * holding the act, the library and the history, and changing the form meant
 * reading all of it.
 *
 * The state stays in the view: the library's Add button writes into the same
 * list this card renders, and two components owning one array is how they come
 * to disagree about what is in it.
 *
 * A routine fills the list in one tap. The ids come from `lib/homeProgramming.ts`
 * and the reps come from the library, so a routine cannot carry its own private
 * opinion of what a push-up set is — that is the shape of the bug the pull-up
 * page shipped when a view retyped the data module it should have read.
 */
export function SessionCard({
  items, onReps, onDrop,
  dur, onDur, notes, onNotes, onLog, routine,
}: {
  items: SessionItem[]
  onReps: (id: string, reps: string) => void
  onDrop: (id: string) => void
  dur: string
  onDur: (v: string) => void
  notes: string
  onNotes: (v: string) => void
  /** `false` means nothing was saved (the button then shows no check). */
  onLog: () => void | boolean
  /** The routine last loaded from `RoutineTiles`, for its how-to line. */
  routine: string | null
}) {
  const loaded = HOME_ROUTINES.find((x) => x.id === routine)

  return (
    <Card
      hideInfo
      title={<span className="inline-flex items-center gap-2"><Icon as={Barbell} size="md" className="text-sec-text" /> Today’s session</span>}
      subtitle={items.length ? `${items.length} exercise${items.length === 1 ? '' : 's'} ready to log` : undefined}
    >
      <div className="space-y-4">

        {/* `needs` and `how` had no call site at all — the routine told you how
            to run it and what to have in the room, and the page rendered
            neither. A routine you have just loaded is exactly when both are the
            next thing you want. */}
        {loaded && (
          <div className="rounded-card border border-line bg-ink-1 p-3">
            <div className="mb-1 flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-body font-medium text-fg-1">{loaded.name}</h3>
              <span className="rounded-pill bg-ink-2 px-2 py-1 text-label text-fg-2">{loaded.needs}</span>
            </div>
            <p className="text-label text-fg-2">{loaded.how}</p>
          </div>
        )}

        {items.length === 0 ? (
          <EmptyFrame>Pick a routine above, or add a movement from Ready to progress or the Movements guide.</EmptyFrame>
        ) : (
          <div className="space-y-2">
            {items.map((i, n) => {
              const ex = exerciseById(i.id)
              return (
              <div key={i.id} className="flex items-center gap-2 rounded-card bg-ink-2 py-2 pl-3 pr-1">
                {/* The index, because a session is an ORDER and the list was
                    four identical rows with nothing saying which came first. */}
                <span className="num w-4 shrink-0 text-label text-fg-3">{n + 1}</span>
                <label htmlFor={`hw-reps-${i.id}`} className="min-w-0 flex-1 truncate text-body text-fg-1" title={i.name}>{i.name}</label>
                {/* The movement family, in the gap that was doing nothing.
                    Measured on the built bundle: the name column took **218px
                    of a 384px row** to hold a word like "Plank", so ~180px sat
                    empty between the name and its reps. What belongs there is
                    what the session is MADE of — "push and pull in the same
                    quantity" is one of this page's own principles, and until
                    now the builder gave you no way to see the balance you were
                    building. */}
                {ex && (
                  <span className="hidden shrink-0 rounded-pill bg-ink-1 px-2 py-1 text-label text-fg-2 sm:inline-block" title={`${i.name} · ${FAMILY_SHORT[ex.family]}`}>
                    {FAMILY_SHORT[ex.family]}
                  </span>
                )}
                {/* The field TAKES the slack instead of sitting in a fixed
                    80px box beside it. `3×10 per side` is wider than 80px, so
                    it scrolled inside its own input — the value you came to
                    edit, unreadable, with ~180px of empty row next to it.
                    Measured across the library's twenty-one specs, the widest
                    (`3×30s per side`) needs **155px**, so the field is a fixed
                    **160px** and the NAME is what truncates — with a `title`,
                    and it is also in the field's own accessible name. The first
                    attempt let both flex and they competed: a long name left
                    the field at 88px for 122px of value, which is the same bug
                    one row over. Left-aligned, because a right-aligned overflow
                    hides the START of the value — the part that says how many
                    sets. The family tag drops below `sm`, where 324px cannot
                    hold name, tag, field and delete at once. */}
                <Input id={`hw-reps-${i.id}`} value={i.reps} onChange={(e) => onReps(i.id, e.target.value)} aria-label={`${i.name} sets and reps`} className="num w-40 shrink-0 py-1 text-left text-label" />
                <button type="button" onClick={() => onDrop(i.id)} aria-label={`Remove ${i.name}`} className="min-h-11 shrink-0 px-2 text-body font-semibold text-sec-text underline-offset-2 hover:underline">Remove</button>
              </div>
              )
            })}
            {/* The day is the page's `DayStrip`, above this card (COD-558).
                It was Today / Yesterday chips here — a second calendar. */}
            {/* Visible labels: a placeholder is not a label (round two brief). */}
            <label className="block text-body text-fg-2">Minutes, optional
              <Input type="number" value={dur} onChange={(e) => onDur(e.target.value)} className="mt-1" />
            </label>
            <label className="block text-body text-fg-2">Notes, optional
              <Textarea value={notes} onChange={(e) => onNotes(e.target.value)} placeholder="How did it go?" rows={2} className="mt-1" />
            </label>
            {/* The page's one filled button. */}
            <StatefulButton variant="primary" size="lg" onClick={onLog} className="press-3d w-full">Log workout</StatefulButton>
            <p className="text-center text-label" style={{ color: onRaised('green') }}>
              {items.length} exercise{items.length === 1 ? '' : 's'} will be written to your journal
            </p>
          </div>
        )}
      </div>
    </Card>
  )
}
