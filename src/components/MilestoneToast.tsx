import { useEffect, useRef, useState } from 'react'
import { useJournal } from '../store'
import { todayISO } from '../lib/date'
import { habitStreak, cleanStreak } from '../lib/stats'
import { Trophy } from '@/components/icons'
import { Icon } from '@/components/Icon'
import { isStreakMilestone, milestoneLabel } from '../lib/milestones'
import { onRaised } from '../lib/colors'

interface Celebration { habit: string; streak: number }

/**
 * Mounts globally (in the shell) and celebrates the moment any habit's streak
 * crosses a milestone (7, 30, 100… days) · the lovable.dev "milestone
 * celebration" mechanic. Watches streaks across renders via a ref so it fires
 * once, on the crossing, regardless of which view logged the habit.
 */
export function MilestoneToast() {
  const { data } = useJournal()
  const prev = useRef<Record<string, number> | null>(null)
  const [party, setParty] = useState<Celebration | null>(null)

  useEffect(() => {
    const today = todayISO()
    const next: Record<string, number> = {}
    let hit: Celebration | null = null
    for (const h of data.habits) {
      const s = h.avoid ? cleanStreak(data, h.id, today) : habitStreak(data, h.id, today)
      next[h.id] = s
      // Skip the very first pass (prev == null) so existing streaks don't fire on load.
      const was = prev.current ? (prev.current[h.id] ?? 0) : s
      if (s > was && isStreakMilestone(s)) hit = { habit: h.name, streak: s }
    }
    prev.current = next
    // Defer out of the effect body to avoid a synchronous cascading render.
    // Not while Finish the day is open: that flow has no celebration (Task 6).
    if (hit && !document.querySelector('[data-finish-day]')) queueMicrotask(() => setParty(hit))
  }, [data])

  useEffect(() => {
    if (!party) return
    const t = setTimeout(() => setParty(null), 3400)
    return () => clearTimeout(t)
  }, [party])

  if (!party) return null
  return (
    <div className="pointer-events-none fixed inset-0 z-[100] grid place-items-center" role="status" aria-live="polite">
      <div className="celebrate-pop flex flex-col items-center gap-1 rounded-card border border-line-strong bg-ink-1/95 px-7 py-5 text-center shadow-2xl backdrop-blur">
        {/* An icon, not an emoji (sub-screen review: no emoji in the interface). */}
        <span className="celebrate-confetti grid size-12 place-items-center rounded-control bg-sec-soft text-sec-text">
          <Icon as={Trophy} size="lg" />
        </span>
        <p className="font-display text-title text-fg-1">{milestoneLabel(party.streak)}!</p>
        <p className="text-body" style={{ color: onRaised('peach') }}>{party.habit} · keep it going</p>
      </div>
    </div>
  )
}
