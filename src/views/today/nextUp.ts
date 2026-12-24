import { isOpenStatus } from '../../lib/bullets'
import { weekDaysOf } from '../../lib/date'
import { DEFAULT_FAST_TARGET, elapsedHours, fmtDuration } from '../../lib/fasting'
import { PROGRAMS } from '../../lib/programs'
import { recommendations } from '../../lib/recommend'
import type { JournalData } from '../../lib/types'
import type { ViewId } from '../../components/shell/viewChrome'
import { isViewShown } from '../../lib/trackChoices'

/**
 * NEXT UP · the one suggestion Today's header makes (redesign brief 8.2).
 *
 * Owns the choice and its words. Does NOT own drawing it (`TodayHeader`) or
 * what "Not now" remembers (the header's sticky state).
 *
 * The order: what is running or fixed in time first, then what can wait.
 *
 * 1. Something running: a fast. (A due backup goes right after it; the
 *    header adds it, because the rule reads this device's snooze.)
 * 2. An event on today's log ("Dentist at 3pm today"), open ones in log order.
 * 3. The next day of a program in progress, when nothing is logged today.
 * 4. The weekly review, on the last day of the week (`settings.weekStart`).
 * 5. Old tasks, when more than ten are still open.
 * 6. The evening check-in, after 6 p.m.
 * 7. The journal's suggestions (`lib/recommend.ts`: a backup, a reminder, a
 *    habit goal). They were the desktop corner menu's badge until 2026-12-22.
 *
 * Only on the calendar's today: a past day has nothing to do next.
 *
 * A suggestion whose page is off (Settings › What to track) is dropped: its
 * page is `action.to`, or the page its `does` opens (`DOES_PAGE`).
 */
export type NextUp = {
  /** Stable per suggestion, so "Not now" hides this one and not the next. */
  key: string
  title: string
  reason: string
  action: { label: string; to?: ViewId; does?: 'backup' | 'folder' | 'storage' | 'end-fast' | 'check-in' | 'sort-tasks' | 'show-log' | 'weekly-review' }
}

/** The page each `does` belongs to, for the What to track rule. */
const DOES_PAGE: Record<NonNullable<NextUp['action']['does']>, ViewId> = {
  backup: 'settings', storage: 'settings', folder: 'settings', 'end-fast': 'nutrition', 'check-in': 'today-checkin',
  'sort-tasks': 'today-tasks', 'show-log': 'today-tasks', 'weekly-review': 'insights',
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

  for (const e of data.entries) {
    if (e.type !== 'event' || e.date !== day || e.collection || e.status !== 'open') continue
    out.push({
      key: `event-${e.id}`,
      title: `${e.text} today`,
      reason: 'An event on today’s log.',
      action: { label: 'See the log', does: 'show-log' },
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

  if (weekDaysOf(day, data.settings.weekStart ?? 0)[6] === day) {
    out.push({
      key: 'weekly-review',
      title: 'Weekly review',
      reason: 'The last day of the week. Three steps.',
      action: { label: 'Start review', does: 'weekly-review' },
    })
  }

  const old = data.entries.filter((e) => e.type === 'task' && isOpenStatus(e.status) && !e.collection && e.date && e.date < day).length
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

  // The journal's suggestions: the corner menu's badge until 2026-12-22.
  for (const r of recommendations(data, day)) {
    if (!r.action) continue
    out.push({
      key: `rec-${r.id}`,
      // The header adds its own full stop after the title.
      title: r.text.replace(/\.$/, ''),
      reason: '',
      action: { label: `Open ${r.action.label}`, to: r.action.view },
    })
  }

  return out.filter((n) => isViewShown(n.action.to ?? (n.action.does ? DOES_PAGE[n.action.does] : 'today'), data.settings))
}
