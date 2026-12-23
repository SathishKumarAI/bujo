import { useState } from 'react'
import { Check, Lock, Target } from '@/components/icons'
import { Icon } from '@/components/Icon'
import { useJournal } from '../store'
import { Card } from './ui'
import { Button } from './ui/button'
import { ACHIEVEMENTS, achievementProgress } from '../lib/achievements'

/** Earned badges drawn before "Show N more earned". */
const EARNED_SHOWN = 6

/**
 * Achievement badges (HarambeFit-inspired). Everything is derived from
 * existing journal data · no new state.
 *
 * Sub-screen review (Records): ONE tile style. "Next to earn" comes first,
 * closest first, each with a progress bar and a count ("72 of 100 entries");
 * a first-time badge with no count says what earns it. "Earned" follows, each
 * with a check, six shown and a "Show N more earned" button. The per-badge
 * colours and icons are gone: a padlock or a check, and the words.
 *
 * Locked and earned differ in the TEXT, not only the glyph: the glyph cell
 * carries `role="img"` named Locked or Unlocked, and the two lists have
 * headings. No opacity on a locked tile (it composited text to 1.82:1).
 */
export function AchievementsCard({ className }: { className?: string } = {}) {
  const { data } = useJournal()
  const [all, setAll] = useState(false)
  const next = ACHIEVEMENTS.filter((a) => !a.earned(data))
    .map((a) => ({ a, p: achievementProgress(a, data) }))
    .sort((x, y) => (y.p?.frac ?? -1) - (x.p?.frac ?? -1))
  const earned = ACHIEVEMENTS.filter((a) => a.earned(data))
  const shown = all ? earned : earned.slice(0, EARNED_SHOWN)
  const more = earned.length - shown.length

  return (
    <Card icon={Target} band hideInfo className={className} title="Achievements" subtitle={`${earned.length} of ${ACHIEVEMENTS.length} earned`}>
      {next.length > 0 && (
        <>
          <h3 className="mb-2 text-body font-semibold text-fg-1">Next to earn</h3>
          <ul className="grid grid-cols-1 gap-3 @min-[40rem]/page:grid-cols-2">
            {next.map(({ a, p }) => (
              <li key={a.id} className="rounded-card border border-line p-4">
                <div className="flex items-start gap-3">
                  <span role="img" aria-label="Locked" className="mt-1 text-fg-2"><Icon as={Lock} size="sm" /></span>
                  <div className="min-w-0">
                    <p className="text-body leading-snug font-medium text-fg-1">{a.label}</p>
                    <p className="text-label text-fg-2">{p && a.goal ? `${p.have} of ${a.goal.need} ${a.goal.unit}` : a.desc}</p>
                  </div>
                </div>
                <div className="mt-3 h-2 overflow-hidden rounded-pill bg-ink-2" aria-hidden="true">
                  <div className="h-full rounded-pill bg-sec-fill" style={{ width: `${(p?.frac ?? 0) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
      {earned.length > 0 && (
        <>
          <h3 className={`mb-2 text-body font-semibold text-fg-1 ${next.length > 0 ? 'mt-5' : ''}`}>Earned</h3>
          <ul className="grid grid-cols-1 gap-3 @min-[40rem]/page:grid-cols-2">
            {shown.map((a) => (
              <li key={a.id} className="flex items-start gap-3 rounded-card bg-ink-2 p-4">
                <span role="img" aria-label="Unlocked" className="mt-1 text-fg-1"><Icon as={Check} size="sm" /></span>
                <div className="min-w-0">
                  <p className="text-body leading-snug font-medium text-fg-1">{a.label}</p>
                  <p className="line-clamp-2 text-label text-fg-2">{a.desc}</p>
                </div>
              </li>
            ))}
          </ul>
          {(more > 0 || all) && earned.length > EARNED_SHOWN && (
            <Button variant="ghost" className="mt-3 min-h-11 px-0 text-sec-text" aria-expanded={all} onClick={() => setAll((o) => !o)}>
              {all ? 'Show fewer' : `Show ${more} more earned`}
            </Button>
          )}
        </>
      )}
    </Card>
  )
}
