import { asks, kindsFor, labelOf, MODE_COPY, optionsFor, watchNameOf, type ActivityKey, type Mode } from '../../domain/activities'
import { VideoLink } from '../VideoLink'
import { activityQuery } from '../../lib/video'
import { Textarea } from '../ui'
import { NumField } from './NumField'
import { StatefulButton } from '../ui/stateful'
import { ChipPick } from '../ui/quickpick'
import { PlusMinus } from './PlusMinus'
import { EffortChips } from './Effort'
import { RevealLink } from './TrainCard'
import { useReveal } from './useReveal'
import type { ActivityDraft } from './draft'
import type { DistanceUnit } from '../../lib/types'
import { cn } from '../../lib/cn'

/** How many activities draw as tiles; the rest are one menu beside them. */
const TILES = 4

/**
 * THE LOG FORM for a session, round two: three things asked, the rest behind
 * one link.
 *
 * Owns: which fields a session asks for, read from the activity registry
 * (`ACTIVITIES[activity].required`), so Yoga drops distance and Run keeps it
 * without a conditional on an activity literal here. Does NOT own the draft
 * (`draft.ts`) or what saving does.
 *
 * Asked up front: the activity (tiles, the ones you use first), minutes and
 * distance with minus and plus. Behind "Add … effort or notes", opening in
 * place: the activity's type, effort as four words, notes, calories, a
 * "watch how" link and the day (`day`). It opens by itself when any of those
 * already holds something, so an edited session never hides its own notes.
 *
 * Used twice: Fitness's log and the history card's editor ("Edit this
 * session"), so a corrected session cannot be a shape the log never writes.
 */
export function ActivityForm({
  mode,
  modes,
  draft,
  onChange,
  onSubmit,
  unit,
  submitLabel = 'Save session',
  heading,
  right,
  day,
  recent = [],
}: {
  mode: Mode
  /** Every mode whose activities are offered; the draft's mode follows the pick. */
  modes?: Mode[]
  draft: ActivityDraft
  onChange: (patch: Partial<ActivityDraft>) => void
  /** `false` means nothing was saved (the button then shows no check). */
  onSubmit: () => void | boolean
  unit: DistanceUnit
  submitLabel?: string
  /** Overrides `MODE_COPY[mode].formHeading`; the history editor passes "Edit this session". */
  heading?: React.ReactNode
  /** Beside the heading: the day being logged, or a link. */
  right?: React.ReactNode
  /** The page's `DayStrip`, drawn in the details IN PLACE OF the Date field. */
  day?: React.ReactNode
  /** Activity keys, most recently used first: these become the tiles. */
  recent?: string[]
}) {
  const { activity } = draft
  const kinds = kindsFor(activity)
  const watch = watchNameOf(activity, draft.subActivity)
  const filled = !!(draft.subActivity || draft.rpe || draft.notes.trim() || draft.calories)
  // The history editor has no day strip, so its date is in here: open it.
  const more = useReveal(filled || !day)

  // `optionsFor` keeps the current activity in its own list, so an edited
  // session whose activity is no longer offered still shows as chosen.
  const options = (modes ?? [mode]).flatMap((m) => optionsFor(m, activity))
  const unique = options.filter(([k], i) => options.findIndex(([x]) => x === k) === i)
  const rank = (k: string) => { const i = recent.indexOf(k); return i < 0 ? recent.length + unique.findIndex(([x]) => x === k) : i }
  const ordered = [...unique].sort(([a], [b]) => rank(a) - rank(b))
  const tiles = ordered.slice(0, TILES)
  if (!tiles.some(([k]) => k === activity)) {
    const cur = ordered.find(([k]) => k === activity)
    if (cur) tiles[TILES - 1] = cur
  }
  const rest = ordered.filter(([k]) => !tiles.some(([t]) => t === k))
  // Changing the activity CLEARS the sub-activity: Run · Intervals switched to
  // Yoga must not store a yoga session of kind "Intervals".
  const pick = (k: ActivityKey) => onChange({ activity: k, subActivity: '' })
  const moreLabel = kinds.length ? `Add ${labelOf(activity).toLowerCase()} type, effort or notes` : 'Add effort or notes'

  return (
    <section className="@container/log flex flex-col gap-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-heading font-bold text-fg-1">{heading ?? MODE_COPY[mode].formHeading}</h2>
        {right && <div className="text-body text-fg-2">{right}</div>}
      </div>

      <div role="group" aria-label="Activity" className="grid grid-cols-2 gap-2 @min-[30rem]/log:grid-cols-4">
        {tiles.map(([k, a]) => (
          <button
            key={k}
            type="button"
            aria-pressed={k === activity}
            onClick={() => pick(k)}
            className={cn(
              'min-h-14 rounded-control px-4 text-left text-body font-semibold transition-colors',
              k === activity ? 'bg-sec-fill text-sec-on-fill' : 'bg-sec-soft text-sec-text hover:brightness-95',
            )}
          >
            {a.label}
          </button>
        ))}
      </div>
      {rest.length > 0 && (
        <label className="-mt-2 flex flex-wrap items-center gap-2 text-body text-fg-1">
          Something else
          <select
            value={rest.some(([k]) => k === activity) ? activity : ''}
            onChange={(e) => { if (e.target.value) pick(e.target.value as ActivityKey) }}
            className="min-h-11 rounded-control border border-input bg-card px-3 text-body text-fg-1"
          >
            <option value="">Choose</option>
            {rest.map(([k, a]) => <option key={k} value={k}>{a.label}</option>)}
          </select>
        </label>
      )}

      {(asks(activity, 'durationMin') || asks(activity, 'distanceKm')) && (
        <div className="flex flex-wrap gap-x-8 gap-y-4">
          {asks(activity, 'durationMin') && (
            <PlusMinus label="Minutes" step={5} max={1440} placeholder="0"
              value={draft.duration} onChange={(duration) => onChange({ duration })} />
          )}
          {asks(activity, 'distanceKm') && (
            <PlusMinus label={unit === 'mi' ? 'Miles' : 'Kilometers'} step={0.5} max={1000} placeholder="0"
              value={draft.distance} onChange={(distance) => onChange({ distance })} />
          )}
        </div>
      )}

      {asks(activity, 'sets') && (
        <label className="block text-body text-fg-1">
          Sets
          <Textarea value={draft.sets} onChange={(e) => onChange({ sets: e.target.value })}
            placeholder={'Bench press 5x5 @ 60kg\nDip 3x8'} rows={3} className="mt-1" />
        </label>
      )}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {/* The page's one filled main button. It shows its own receipt. */}
        <StatefulButton variant="primary" size="lg" onClick={onSubmit} className="press-3d">
          {submitLabel}
        </StatefulButton>
        <RevealLink {...more.button}>{moreLabel}</RevealLink>
      </div>

      {more.open && (
        <div {...more.panel} className="collapse-in flex flex-col gap-4 border-t border-line pt-4 [&_button]:min-h-11 [&_input]:min-h-11">
          {kinds.length > 0 && (
            <ChipPick
              label={`${labelOf(activity)} type`}
              value={draft.subActivity}
              onChange={(k) => onChange({ subActivity: k === draft.subActivity ? '' : k })}
              options={kinds.map((k) => ({ value: k, label: k }))}
              hint="Optional. Tap again to clear."
            />
          )}
          <EffortChips value={draft.rpe} onChange={(rpe) => onChange({ rpe })} />
          <label className="block text-body font-medium text-fg-1">
            Notes
            <Textarea value={draft.notes} onChange={(e) => onChange({ notes: e.target.value })}
              placeholder={MODE_COPY[mode].notesPlaceholder} rows={2} className="mt-1 font-normal" />
          </label>
          <NumField label="Calories" suffix="kcal" step="10" placeholder="450"
            value={draft.calories} onChange={(calories) => onChange({ calories })} />
          {watch && <VideoLink name={watch} query={activityQuery(watch)} label="Watch form" className="self-start" />}
          {day ?? (
            <label className="block text-body font-medium text-fg-1">
              Date
              <input type="date" value={draft.date} onChange={(e) => onChange({ date: e.target.value })}
                className="mt-1 block min-h-11 rounded-control border border-input bg-card px-3 font-normal text-fg-1" />
            </label>
          )}
        </div>
      )}
      <p className="sr-only">Logging {labelOf(activity)}</p>
    </section>
  )
}
