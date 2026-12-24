import { useState } from 'react'
import { CaretLeft, CaretRight } from '@/components/icons'
import { Icon } from '@/components/Icon'
import { Input } from '../ui'
import type { CyclePoint } from '../../lib/types'
import {
  BLEEDS, FEELINGS, HELPS, bleedOf, bleedPatch, feelingPatch, helpedPatch, longDay, type Track,
} from '../../lib/cycleDay'
import { Answers } from './Answers'
import { DayMore } from './DayMore'
import { PadsCount } from './PadsCount'

/** Under the question when Heavy is pressed (the brief, Part 4), word for word. */
export const HEAVY_LINE = 'If you soak a pad or tampon every hour for more than two hours, call a doctor now.'

/**
 * TODAY, on the left of the Cycle page: the one place on the page that writes.
 *
 * Owns: the day heading and its arrows, "Are you bleeding today?", "How do
 * you feel?", the temperature and its "short night" flag, the ovulation test,
 * the "Add more about this day" fold, and the saved line. Does not own: what
 * an answer stores (`lib/cycleDay.ts`) or the extra questions (`DayMore.tsx`).
 *
 * The bleeding question is first so it needs one press and no scroll (the
 * brief's Done list, measured at 390 and 1440). Each press saves at once and
 * says so: "Saved for Wednesday, December 23."
 */
export function DayEditor({ date, today, entry, track, unit, onPatch, onPrev, onNext, onClear, helpedNote }: {
  date: string
  today: string
  entry: CyclePoint | undefined
  track: Track
  unit: string
  onPatch: (patch: Partial<CyclePoint>) => void
  onPrev: () => void
  onNext: () => void
  onClear?: () => void
  /** How often each thing helped, once five days are answered (`helpedSummary`). */
  helpedNote?: string | null
}) {
  const [saved, setSaved] = useState<{ date: string; text: string } | null>(null)
  const [more, setMore] = useState(false)
  const isToday = date === today
  const save = (p: Partial<CyclePoint>) => { onPatch(p); setSaved({ date, text: `Saved for ${longDay(date)}.` }) }
  const bleed = bleedOf(entry)
  const feelings = FEELINGS[track]

  return (
    <section aria-labelledby="cycle-day" className="min-w-0 border-t-[3px] border-fg-1 pt-4">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 id="cycle-day" className="text-title font-bold text-fg-1">
          {isToday ? `Today, ${longDay(date)}` : longDay(date)}
        </h2>
        <div className="flex shrink-0 gap-1">
          <button type="button" onClick={onPrev} aria-label="Previous day"
            className="grid size-11 place-items-center rounded-control text-fg-1 hover:bg-ink-2">
            <Icon as={CaretLeft} size="sm" />
          </button>
          <button type="button" onClick={onNext} disabled={isToday} aria-label="Next day"
            className="grid size-11 place-items-center rounded-control text-fg-1 hover:bg-ink-2 disabled:text-fg-3 disabled:hover:bg-transparent">
            <Icon as={CaretRight} size="sm" />
          </button>
        </div>
      </div>

      <div className="space-y-6">
        <Answers
          id="cycle-bleed"
          legend={isToday ? 'Are you bleeding today?' : 'Were you bleeding?'}
          meaning="bleed"
          options={BLEEDS}
          isOn={(id) => bleed === id}
          onPress={(id) => save(bleedPatch(entry, id as typeof BLEEDS[number]['id']))}
          after={<>
            {bleed === 'bleeding' && (
              <p className="mt-2 text-label text-fg-2">Saved as bleeding, with no amount. Press one to add the amount.</p>
            )}
            {bleed === 'heavy' && (
              <p className="mt-3 max-w-[62ch] border-l-4 border-fg-1 py-1 pl-4 text-body text-fg-1">{HEAVY_LINE}</p>
            )}
            {bleed === 'heavy' && (
              <PadsCount value={entry?.pads} today={isToday} onChange={(pads) => save({ pads })} />
            )}
          </>}
        />

        <Answers
          legend={isToday ? 'How do you feel?' : 'How did you feel?'}
          meaning="felt"
          options={[{ id: 'fine', label: 'Fine' }, ...feelings]}
          isOn={(id) => (id === 'fine' ? !!entry?.fine : !!feelings.find((f) => f.id === id)?.has(entry))}
          onPress={(id) => save(feelingPatch(entry, track, id))}
        />

        {feelings.some((f) => f.pain && f.has(entry)) && (
          <Answers
            legend="What helped?"
            meaning="felt"
            options={HELPS}
            isOn={(id) => !!entry?.helped?.includes(id)}
            onPress={(id) => save(helpedPatch(entry, id))}
            after={<p className="mt-2 max-w-[62ch] text-label text-fg-2">{helpedNote ?? 'After five days with an answer, this says how often each one helped.'}</p>}
          />
        )}

        {track === 'fertility' && (
          <fieldset className="min-w-0">
            <legend className="mb-2 text-body font-bold text-fg-1">
              <label htmlFor="cycle-temp">Waking temperature</label>
            </legend>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
              <span className="flex items-center gap-2">
                <Input
                  id="cycle-temp"
                  type="number"
                  step="0.01"
                  inputMode="decimal"
                  value={entry?.temp ?? ''}
                  onChange={(e) => save({ temp: e.target.value ? Number(e.target.value) : undefined })}
                  aria-describedby="cycle-temp-help"
                  className="num min-h-12 w-32 text-heading"
                />
                <span className="text-body text-fg-1">°{unit}</span>
              </span>
              <label className="flex min-h-11 items-center gap-3 text-body text-fg-1">
                <input type="checkbox" className="size-6 shrink-0 accent-[var(--color-primary)]"
                  checked={!!entry?.tempDisturbed}
                  onChange={(e) => save({ tempDisturbed: e.target.checked ? true : undefined })} />
                Short night, illness, alcohol or travel
              </label>
            </div>
            <p id="cycle-temp-help" className="mt-2 max-w-[62ch] text-label text-fg-2">
              Take it before you get out of bed. Ticked days are left out of the estimate.
            </p>
          </fieldset>
        )}

        {track === 'fertility' && (
          <Answers
            legend="Ovulation test"
            meaning="fertile"
            options={[
              { id: 'not-taken', label: 'Not taken' }, { id: 'negative', label: 'Negative' },
              { id: 'positive', label: 'Positive' }, { id: 'peak', label: 'Peak' },
            ]}
            isOn={(id) => entry?.lh === id}
            onPress={(id) => save({ lh: entry?.lh === id ? undefined : id as CyclePoint['lh'] })}
          />
        )}

        <div>
          <button type="button" aria-expanded={more} aria-controls="cycle-more" onClick={() => setMore(!more)}
            className="inline-flex min-h-11 items-center font-bold text-sec-text underline underline-offset-4">
            {more ? 'Hide the extra questions' : 'Add more about this day'}
          </button>
          {more && (
            <div id="cycle-more" className="mt-4">
              <DayMore entry={entry} track={track} onPatch={save} onClear={onClear} />
            </div>
          )}
        </div>
      </div>

      <p role="status" className="mt-4 min-h-7 text-body text-fg-2">{saved?.date === date ? saved.text : 'Press an answer again to clear it.'}</p>
    </section>
  )
}
