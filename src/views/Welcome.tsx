import { Check } from '@/components/icons'
import { Icon } from '@/components/Icon'
import { useState } from 'react'
import { useJournal } from '../store'
import { Button } from '../components/ui/button'
import { generateDemoData } from '../lib/demo'
import { applyTracks, TRACKS, TRACK_CHOICES, type TrackId } from '../lib/trackChoices'

/**
 * FIRST RUN · one question, then Today.
 *
 * Owns: asking "What do you want to keep track of?" and the small link to the
 * sample journal. Does NOT own what a pick means (`lib/trackChoices.ts`) or
 * other storage: the journal stays on this device, and Today offers a folder
 * after a week (`views/today/TodayHeader.tsx`, the `storage` Next up).
 *
 * Drawn on the page ground with the theme's tokens, like every other page:
 * no gradient, no glow, no star. Each choice is a real button with
 * `aria-pressed`, at least 56px tall, inside a fieldset with a legend.
 */
export function Welcome() {
  const { data, replaceAll, setSettings } = useJournal()
  const [picks, setPicks] = useState<TrackId[]>([])
  const toggle = (t: TrackId) => setPicks((p) => (p.includes(t) ? p.filter((x) => x !== t) : [...p, t]))

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-2xl flex-col justify-center px-4 py-10 text-fg-1">
      <p className="mb-6 text-title font-bold tracking-tight">Cadence</p>
      <fieldset className="border-t-[3px] border-fg-1 pt-5">
        <legend className="float-left mb-2 w-full font-display text-display font-medium tracking-tight">
          What do you want to keep track of?
        </legend>
        <p className="clear-both mb-5 text-body text-fg-2">Pick one or more. You can change this later in Settings.</p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {TRACKS.map((t) => {
            const on = picks.includes(t)
            const c = TRACK_CHOICES[t]
            return (
              <button
                key={t}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(t)}
                className={`flex min-h-16 flex-col items-start justify-center rounded-control border px-4 py-3 text-left ${on ? 'border-2 border-fg-1' : 'border-line-strong'}`}
              >
                <span className="flex w-full items-center justify-between gap-2 text-title font-semibold">
                  {c.label}
                  {on && <Icon as={Check} size="md" />}
                </span>
                <span className="text-body text-fg-2">{c.hint}</span>
              </button>
            )
          })}
        </div>
      </fieldset>
      <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
        <Button variant="primary" size="lg" onClick={() => replaceAll(applyTracks(data, picks))}>
          Start
        </Button>
        <button
          type="button"
          onClick={() => { replaceAll(generateDemoData()); setSettings({ storageMode: 'local', explore: true }) }}
          className="min-h-11 text-body underline underline-offset-4"
        >
          Explore with sample data
        </button>
      </div>
      <p className="mt-6 text-body text-fg-2">Your journal stays on this device. Nothing is sent anywhere.</p>
    </main>
  )
}
