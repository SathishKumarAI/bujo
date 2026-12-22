import { DEFAULT_FAST_TARGET, elapsedHours, fmtDuration } from '../../lib/fasting'
import { PROGRAMS } from '../../lib/programs'
import type { JournalData } from '../../lib/types'
import type { ViewId } from '../../components/shell/viewChrome'

/**
 * NEXT UP · the one suggestion Today's header makes (redesign brief 8.2).
 *
 * Owns the choice and its words. Does NOT own drawing it (`TodayHeader`) or
 * what "Not now" remembers (the header's sticky state).
 *
 * The order is the brief's, minus the two it names that have no record to
 * read yet (an event such as a tournament, and the weekly review):
 *
 * 1. Something running: a fast.
 * 2. The next day of a program in progress, when nothing is logged today.
 * 3. Old tasks, when more than ten are still open.
 * 4. The evening check-in, after 6 p.m.
 *
 * Only on the calendar's today: a past day has nothing to do next.
 */
export type NextUp = {
  /** Stable per suggestion, so "Not now" hides this one and not the next. */
  key: string
  title: string
  reason: string
  action: { label: string; to?: ViewId; does?: 'end-fast' | 'check-in' | 'sort-tasks' }
}

export const OLD_TASK_LIMIT = 10
const EVENING_HOUR = 18

export function nextUps(data: JournalData, day: string, now: Date): NextUp[] {
  const out: NextUp[] = []

  const active = data.settings.fastActiveStart
  if (active) {
    const target = data.settings.fastTargetHours ?? DEFAULT_FAST_TARGET
    out.push({
      key: 'fast',
      title: 'Fasting',
      reason: `${fmtDuration(elapsedHours(active, now.getTime()))} of ${target} hours so far.`,
      action: { label: 'End fast', does: 'end-fast' },
    })
  }

  const trained = data.workouts.some((w) => w.date === day) || (data.pickleball ?? []).some((p) => p.date === day)
  if (!trained) {
    // Same "day fully checked off" test as `TodayPlanCard`'s program chips.
    const done = data.settings.programDone ?? []
    for (const p of PROGRAMS) {
      let dayDone = 0
      let dayTotal = 0
      for (const w of p.weeks) for (const d of w.days) {
        if (!d.exercises.length) continue
        dayTotal++
        if (d.exercises.every((_, i) => done.includes(`${p.id}-w${w.week}d${d.day}-e${i}`))) dayDone++
      }
      if (dayDone > 0 && dayDone < dayTotal) {
        out.push({
          key: `program-${p.id}`,
          title: `${p.short}, day ${dayDone + 1}`,
          reason: `Day ${dayDone + 1} of ${dayTotal}. Nothing logged today yet.`,
          action: { label: 'Start workout', to: p.home },
        })
      }
    }
  }

  const old = data.entries.filter((e) => e.type === 'task' && e.status === 'open' && !e.collection && e.date && e.date < day).length
  if (old > OLD_TASK_LIMIT) {
    out.push({
      key: 'old-tasks',
      title: 'Sort old tasks',
      reason: `${old} open tasks from earlier days.`,
      action: { label: 'Sort tasks', does: 'sort-tasks' },
    })
  }

  const m = data.metrics.find((x) => x.date === day)
  if (now.getHours() >= EVENING_HOUR && (m?.mood == null || m?.stress == null || m?.energy == null)) {
    out.push({
      key: 'check-in',
      title: 'Evening check-in',
      reason: 'Mood, stress or energy is not set yet.',
      action: { label: 'Check in', does: 'check-in' },
    })
  }

  return out
}
