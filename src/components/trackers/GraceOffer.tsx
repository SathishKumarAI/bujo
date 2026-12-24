import { useJournal } from '../../store'
import { useStickyState } from '../../lib/useStickyState'
import { Button } from '../ui/button'

/**
 * THE ONE-TIME "NEVER MISS TWICE" OFFER, in the habit editor (Cadence update,
 * Task 7). New habits get the rule on; habits made before that keep theirs,
 * and this asks once whether to turn it on for them too.
 *
 * Owns: the offer and its answer, kept in `bujo.ui.habits.graceOffer` (view
 * state, so it is per device and not synced). Either answer closes it for good.
 * Does not own: the rule (`habitStreak` in `lib/stats.ts`) or the per-habit
 * switch (`HabitEditor`).
 */
export function GraceOffer() {
  const { data, updateHabit } = useJournal()
  const [answer, setAnswer] = useStickyState('habits.graceOffer', 'open', ['open', 'done'])
  const without = data.habits.filter((h) => !h.avoid && !h.archived && !h.grace)
  if (answer !== 'open' || without.length === 0) return null
  return (
    <div role="group" aria-label="Never miss twice for all habits" className="space-y-2 rounded-card bg-sec-soft px-3 py-2 text-body text-fg-1">
      <p>Turn on Never miss twice for all your habits? One missed day will not break your streak.</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => { without.forEach((h) => updateHabit(h.id, { grace: true })); setAnswer('done') }}>Turn on for all</Button>
        <Button variant="ghost" onClick={() => setAnswer('done')}>No, thanks</Button>
      </div>
    </div>
  )
}
