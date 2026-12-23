import { useEffect, useRef } from 'react'
import { useJournal } from '../../store'
import { Cells, ToggleCell } from '../ui/cells'
import { OTHER_TRACKS, TRACKS, TRACK_CHOICES, switchLabel, switchOf, type TrackId } from '../../lib/trackChoices'
import type { ViewId } from '../shell/viewChrome'

/**
 * SETTINGS › WHAT TO TRACK: one switch per pick, plus Cycle and Recovery.
 *
 * Owns: the eight switches and the line that says which one a hidden page
 * needs. Does NOT own the rule (`isViewShown` in `lib/trackChoices.ts`) or
 * the menus that obey it (`shell/sections.ts` `gatesOf`).
 *
 * A switch only hides pages. The data stays, so turning a switch back on
 * shows everything as it was.
 *
 * `turnOn` is the page a link asked for while its switch was off (`App.tsx`
 * draws Settings in its place). That switch is marked and named, and turning
 * it on shows the page at once, because the URL still names it.
 */
export function TrackCells({ turnOn }: { turnOn?: ViewId }) {
  const { data, setSettings } = useJournal()
  const s = data.settings
  // No `tracks` is a journal from before the question: every pick is on.
  const on: readonly TrackId[] = s.tracks ?? TRACKS
  const want = turnOn ? switchOf(turnOn) : undefined
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (want) ref.current?.scrollIntoView?.({ block: 'center' })
  }, [want])
  const setTrack = (t: TrackId, v: boolean) => setSettings({ tracks: TRACKS.filter((x) => (x === t ? v : on.includes(x))) })

  return (
    <div ref={ref} className="flex flex-col gap-2">
      {want && <p role="status" className="px-1 text-body font-semibold text-fg-1">Turn on {switchLabel(want)} to see this page.</p>}
      <Cells title="What to track">
        {TRACKS.map((t) => (
          <ToggleCell key={t} title={TRACK_CHOICES[t].label} subtitle={TRACK_CHOICES[t].shows} wanted={want === t}
            on={on.includes(t)} onChange={(v) => setTrack(t, v)} />
        ))}
        <ToggleCell title={OTHER_TRACKS.cycle.label} subtitle={OTHER_TRACKS.cycle.shows} wanted={want === 'cycle'}
          on={s.cycleTrackerEnabled} onChange={(v) => setSettings({ cycleTrackerEnabled: v })} />
        <ToggleCell title={OTHER_TRACKS.recovery.label} subtitle={OTHER_TRACKS.recovery.shows} wanted={want === 'recovery'}
          on={s.nofapEnabled} onChange={(v) => setSettings({ nofapEnabled: v })} />
      </Cells>
    </div>
  )
}
