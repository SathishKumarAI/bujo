import type { ReactNode } from 'react'
import { Textarea } from '../ui'
import { StatefulButton } from '../ui/stateful'
import { RevealLink, TrainCard } from '../page/TrainCard'
import { useReveal } from '../page/useReveal'
import { PlusMinus } from '../page/PlusMinus'
import { EffortChips } from '../page/Effort'
import { SessionFields } from './SessionFields'
import type { SessionDraft } from './sessionDraft'
import { Seg } from '../ui/seg'

/**
 * PICKLEBALL'S LOG, desktop, round two: format, games won, games lost and
 * minutes, then on the page (Day ink prompt, item 2): the day, partner and
 * place (recent names first), effort and notes. Level, scoring, points and
 * opponents open from one link. Then Save session.
 *
 * Owns: the order of the asks. Does NOT own the session fields
 * (`SessionFields`, the one form a session has, also used by the history
 * editor) or what saving does (`log` in the view).
 */
export function LogCard({ f, set, onLog, day, dayLabel, recentPartners, allPartners, recentVenues, allVenues, yesterday }: {
  f: SessionDraft
  set: (p: Partial<SessionDraft>) => void
  onLog: () => void | boolean
  /** The page's `DayStrip`. */
  day: ReactNode
  /** "Today", or the day the strip has chosen. */
  dayLabel: string
  recentPartners: string[]
  allPartners: string[]
  recentVenues: string[]
  allVenues: string[]
  yesterday: string
}) {
  // Level, scoring and points stay one link away; what the prompt names is on the page.
  const details = !!(f.opponent || f.pointsFor || f.pointsAgainst)
  const more = useReveal(false)
  return (
    <TrainCard title="Log a session" right={dayLabel}>
      {/* Two choices, so a segmented control (`ui/seg.tsx`). */}
      <Seg label="Format" className="mb-5 max-w-xs" value={f.format}
        onChange={(v) => { if (v) set({ format: v }) }}
        options={[{ value: 'doubles', label: 'Doubles' }, { value: 'singles', label: 'Singles' }] as const} />
      <div className="flex flex-wrap gap-x-8 gap-y-4">
        <PlusMinus label="Games won" max={30} value={f.gamesWon} onChange={(gamesWon) => set({ gamesWon })} />
        <PlusMinus label="Games lost" max={30} value={f.gamesLost} onChange={(gamesLost) => set({ gamesLost })} />
        <PlusMinus label="Minutes" step={5} max={600} value={f.durationMin} onChange={(durationMin) => set({ durationMin })} />
      </div>
      {/* Partner, place and notes on the page, not behind a link (Day ink prompt, item 2). */}
      <div className="mt-5 flex flex-col gap-4 border-t border-line pt-4 [&_button]:min-h-11 [&_input]:min-h-11">
          {day}
          <SessionFields
            f={f}
            set={set}
            recentPartners={recentPartners}
            allPartners={allPartners}
            recentVenues={recentVenues}
            allVenues={allVenues}
            yesterday={yesterday}
            sections={['who']}
            noDate
          />
          <EffortChips value={f.rpe} onChange={(rpe) => set({ rpe })} />
          <label className="block text-body font-medium text-fg-1">
            Notes
            <Textarea value={f.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="How did it go?" rows={2} className="mt-1 font-normal" />
          </label>
          <RevealLink {...more.button}>Add level, scoring or points{details && !more.open ? ' (some filled in)' : ''}</RevealLink>
          {more.open && (
            <div {...more.panel} className="collapse-in flex flex-col gap-4">
              <SessionFields f={f} set={set} recentPartners={recentPartners} allPartners={allPartners} recentVenues={recentVenues} allVenues={allVenues} yesterday={yesterday} sections={['details']} noDate detailsOpen />
            </div>
          )}
      </div>
      <div className="mt-5">
        <StatefulButton variant="primary" size="lg" onClick={onLog} className="press-3d">Save session</StatefulButton>
      </div>
    </TrainCard>
  )
}
