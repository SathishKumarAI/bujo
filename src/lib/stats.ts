import type { Habit, HabitType, JournalData } from './types'
import { fullLabelOf } from '../domain/activities'
import { addDays, dayDiff, isFutureDay, todayISO, weekDaysOf } from './date'
import { isScheduledOn } from './schedule'
import { stampDays, stampOn } from './habitLink'

// ── Habit completion (single source of truth across all layouts) ─────────────

/** Daily target for count/timer habits (≥1); rating habits are scored out of 5. */
export function habitTarget(h: Habit): number {
  if ((h.type ?? 'check') === 'rating') return 5
  return h.target && h.target > 0 ? h.target : 1
}

/** Raw logged value for a habit on a day. check → 1/0; others → habitValues. */
export function habitValueOn(data: JournalData, h: Habit, day: string): number {
  if ((h.type ?? 'check') === 'check') return (data.habitLog[day] ?? []).includes(h.id) || stampOn(data, h, day) ? 1 : 0
  return data.habitValues?.[day]?.[h.id] ?? 0
}

/** Did the habit hit its bar that day? check/rating → any value; count/timer → ≥ target. */
export function habitDoneOn(data: JournalData, h: Habit, day: string): boolean {
  const type = h.type ?? 'check'
  const v = habitValueOn(data, h, day)
  if (type === 'check' || type === 'rating') return v > 0
  // A limit habit reads its target as a ceiling, so `v <= target` would make
  // every UNTOUCHED day a win — `habitValueOn` returns 0 for a day nobody
  // recorded, and 0 is under every limit. That is the whole history before the
  // app was installed, plus every day the user simply forgot, counted as
  // willpower. Require the day to have been recorded; `limitStatus` is the
  // three-state version callers render.
  if (type === 'limit') return habitRecordedOn(data, h, day) && v <= habitTarget(h)
  return v >= habitTarget(h)
}

/**
 * Was this day skipped ("Skip this day", or the editor's "Skip today")? A
 * skipped day counts neither as done nor as missed: it is not due. A done day
 * wins over a skip, so a tile never shows a stamp that the count leaves out.
 * A quit habit is never skipped: its day is kept or slipped.
 */
export function habitSkippedOn(data: JournalData, h: Habit, day: string): boolean {
  return !h.avoid && (data.habitSkips?.[h.id] ?? []).includes(day) && !habitDoneOn(data, h, day)
}

/** Every day a check habit reads done: hand ticks in `habitLog` plus linked stamps. */
export function habitCheckDays(data: JournalData, h: Habit): string[] {
  const days = new Set(stampDays(data, h))
  for (const [d, ids] of Object.entries(data.habitLog)) if (ids.includes(h.id)) days.add(d)
  return [...days]
}

/**
 * Whether a numeric day was actually written, as opposed to reading 0 because
 * nothing is there. Only meaningful for the numeric types — a `check` habit has
 * no "recorded 0" state, so absence and zero are the same fact for it.
 */
export function habitRecordedOn(data: JournalData, h: Habit, day: string): boolean {
  if ((h.type ?? 'check') === 'check') return (data.habitLog[day] ?? []).includes(h.id) || stampOn(data, h, day) != null
  return data.habitValues?.[day]?.[h.id] != null
}

/**
 * A limit habit's day in three states, because "under" and "no record" are
 * different claims and collapsing them is how a streak gets invented. Returns
 * null for any other habit type so a caller cannot silently apply limit
 * semantics to a target habit.
 */
export function limitStatus(
  data: JournalData,
  h: Habit,
  day: string,
): 'under' | 'over' | 'unlogged' | null {
  if ((h.type ?? 'check') !== 'limit') return null
  if (!habitRecordedOn(data, h, day)) return 'unlogged'
  return habitValueOn(data, h, day) <= habitTarget(h) ? 'under' : 'over'
}

/**
 * Habit types whose day is a number the user steps up and down, rather than a
 * single done/not-done tap. Written once because the union was retyped inline
 * at nine call sites before `limit` existed, and a tenth would have been missed.
 */
export function isNumericHabit(h: Habit): boolean {
  const t = h.type ?? 'check'
  return t === 'count' || t === 'timer' || t === 'rating' || t === 'limit'
}

/** Numeric habits the user drives with a −/+ stepper (rating has its own scale). */
export function isSteppableHabit(h: Habit): boolean {
  const t = h.type ?? 'check'
  return t === 'count' || t === 'timer' || t === 'limit'
}

/**
 * Map a habit's value to a 0–4 heatmap intensity level. Pure; unit-tested.
 * check → on/off; count/timer → fraction of target in thirds; rating → value/5.
 */
export function habitIntensity(type: HabitType, value: number, target: number): 0 | 1 | 2 | 3 | 4 {
  if (type === 'check') return value > 0 ? 4 : 0
  if (value <= 0) return 0
  if (type === 'rating') {
    if (value <= 1) return 1
    if (value <= 2) return 2
    if (value <= 3) return 3
    return 4
  }
  const r = value / (target > 0 ? target : 1)
  if (r < 0.34) return 1
  if (r < 0.67) return 2
  if (r < 1) return 3
  return 4
}

/** Look up a habit by id (helper for the id-keyed stats fns below). */
function habitById(data: JournalData, habitId: string): Habit | undefined {
  return data.habits.find((h) => h.id === habitId)
}

/**
 * Next value for a numeric quick-toggle: steps up (timer in 5s once the goal is
 * ≥20 min, else by 1) and clamps to the target so a non-divisible target is
 * still reachable; once at the target, the next tap wraps back to 0. Single
 * source of truth for TodayStrip, the classic grid, and the activity view.
 *
 * `limit` inverts the clamp — see below.
 */
export function nextHabitValue(type: HabitType, target: number, current: number): number {
  // A limit is a ceiling you CAN exceed — clamping at the target would make it
  // impossible to record the slip the card exists to show. So it steps one past
  // the limit (that is the "3 of 2 cups max" state) and the next tap resets.
  if (type === 'limit') return current > target ? 0 : current + 1
  if (current >= target) return 0
  const step = type === 'timer' ? (target >= 20 ? 5 : 1) : 1
  return Math.min(current + step, target)
}

/** Days that have ANY activity (entry, metric, gratitude, memory, workout, habit). */
export function activeDays(data: JournalData): Set<string> {
  const days = new Set<string>()
  data.entries.forEach((e) => e.date && days.add(e.date))
  data.metrics.forEach((m) => days.add(m.date))
  data.gratitude.forEach((g) => g.text && days.add(g.date))
  data.memories.forEach((m) => m.text && days.add(m.date))
  data.workouts.forEach((w) => days.add(w.date))
  ;(data.pickleball ?? []).forEach((p) => days.add(p.date))
  Object.entries(data.habitLog).forEach(([d, ids]) => ids.length && days.add(d))
  return days
}

/**
 * The seven days of `today`'s week, each marked logged or not — the rail's
 * week strip.
 *
 * A future day is never logged, even though `activeDays` contains it: a task or
 * event dated ahead of today makes that date "active", so on a Sunday, Friday's
 * dinner plan lit Friday's cell and the strip claimed a day that had not
 * happened yet. Scheduling is not logging.
 */
export function loggedWeek(
  data: JournalData,
  today = todayISO(),
  weekStart: 0 | 1 = 0,
): { date: string; logged: boolean; future: boolean }[] {
  const days = activeDays(data)
  return weekDaysOf(today, weekStart).map((date) => {
    const future = isFutureDay(date, today)
    return { date, future, logged: !future && days.has(date) }
  })
}

/** Current consecutive-day logging streak ending today (or yesterday). */
export function currentStreak(data: JournalData, today = todayISO()): number {
  const days = activeDays(data)
  if (days.size === 0) return 0
  // Allow the streak to "count" even if today isn't logged yet.
  let cursor = days.has(today) ? today : addDays(today, -1)
  let streak = 0
  while (days.has(cursor)) {
    streak += 1
    cursor = addDays(cursor, -1)
  }
  return streak
}

/** Longest streak ever recorded. */
export function longestStreak(data: JournalData): number {
  const days = [...activeDays(data)].sort()
  let best = 0
  let run = 0
  let prev: string | null = null
  for (const d of days) {
    run = prev && dayDiff(prev, d) === 1 ? run + 1 : 1
    best = Math.max(best, run)
    prev = d
  }
  return best
}

/** Task completion rate (done / non-dropped tasks). */
export function taskCompletion(data: JournalData): { done: number; total: number; pct: number } {
  const tasks = data.entries.filter((e) => e.type === 'task' && e.status !== 'dropped')
  const done = tasks.filter((e) => e.status === 'done').length
  const total = tasks.length
  return { done, total, pct: total ? Math.round((done / total) * 100) : 0 }
}

/** Habit completion % over the last `window` days. */
export function habitConsistency(
  data: JournalData,
  habitId: string,
  startedOn: string,
  window = 30,
  today = todayISO(),
): number {
  const h = habitById(data, habitId)
  let hit = 0
  let possible = 0
  for (let i = 0; i < window; i++) {
    const day = addDays(today, -i)
    if (dayDiff(startedOn, day) < 0) continue // before tracking began
    if (h && habitSkippedOn(data, h, day)) continue // skipped: not due
    possible += 1
    if (h ? habitDoneOn(data, h, day) : (data.habitLog[day] ?? []).includes(habitId)) hit += 1
  }
  return possible ? Math.round((hit / possible) * 100) : 0
}

/**
 * Current streak for a single habit, ending today (or yesterday while today is
 * still unlogged). Counted in SCHEDULED days: a Mon/Wed/Fri habit done all
 * three is a streak of 3, and the Tuesday between is neutral. It used to walk
 * calendar days and break on every unscheduled one, so that habit read 1
 * forever (measured 2026-12-13). Days in `habitSkips` are neutral too
 * (planned rest), unless the day was done anyway (`habitSkippedOn`). With `habit.grace`, one missed scheduled day is forgiven
 * and two in a row break it ("never miss twice"); the forgiven day does not
 * count. The most recent miss is forgiven while today can still repair it.
 */
export function habitStreak(
  data: JournalData,
  habitId: string,
  today = todayISO(),
): number {
  const h = habitById(data, habitId)
  const done = (d: string) => (h ? habitDoneOn(data, h, d) : (data.habitLog[d] ?? []).includes(habitId))
  const skipped = (d: string) => (data.habitSkips?.[habitId] ?? []).includes(d) && !done(d)
  const due = (d: string) => !h || isScheduledOn(h, d)
  let cursor = done(today) ? today : addDays(today, -1)
  let streak = 0
  let missed = false
  let first = true
  // Bounded: a habit with no start date must not walk back forever.
  for (let i = 0; i < 3660; i++, cursor = addDays(cursor, -1)) {
    if (h && cursor < h.startedOn) break
    if (!due(cursor) || skipped(cursor)) continue
    if (done(cursor)) { streak += 1; missed = false }
    else if (h?.grace && !missed && (streak > 0 || first)) missed = true
    else break
    first = false
  }
  return streak
}

/**
 * Clean-day streak for an "avoid" habit: consecutive days up to today with NO
 * slip (the habit was not logged), not counting days before it started. This is
 * the positive counterpart of {@link habitStreak} — for quit habits, staying
 * clean is the win.
 */
export function cleanStreak(
  data: JournalData,
  habitId: string,
  today = todayISO(),
): number {
  const h = habitById(data, habitId)
  const slipped = (d: string) => (h ? habitDoneOn(data, h, d) : (data.habitLog[d] ?? []).includes(habitId))
  let cursor = today
  let streak = 0
  // Bounded by startedOn in practice; the cap is a guard for habits with no
  // start date so an all-clean history can't loop forever.
  while (streak < 3660 && !(h && cursor < h.startedOn) && !slipped(cursor)) {
    streak += 1
    cursor = addDays(cursor, -1)
  }
  return streak
}

/**
 * The single most-urgent reminder for today, or null when nothing's at risk.
 * Priority: a long habit streak about to break › an active challenge's
 * unfinished day › the plain "log today" nudge. Pure — drives the banner + OS
 * notification (R2-8 smarter notifications).
 */
export function reminderMessage(
  data: JournalData,
  today = todayISO(),
): { title: string; body: string } | null {

  let risk: { name: string; streak: number } | null = null
  // 1. Streak at risk — longest unfinished scheduled habit streak ≥ 3.
  //
  // `avoid` habits are EXCLUDED, and this is the bug this guard exists for.
  // Without it the banner read **"Log Alcohol today to keep your 3-day streak
  // alive"** — a notification asking you to drink, with the slip counted as
  // the streak. For a quit habit there is no daily action to nudge: the win is
  // doing nothing, `cleanStreak` is its streak function, and it cannot be "at
  // risk" of anything you fail to press.
  //
  // `atRiskHabits` — sixty lines down THIS FILE — has had `if (h.archived ||
  // h.avoid) continue` all along. Two functions, one concept, one file, and
  // only one of them checked. When a predicate is spelled out twice, the
  // second copy is where the exception gets forgotten.
  for (const h of data.habits) {
    if (h.avoid) continue
    if (h.archived) continue
    if (!isScheduledOn(h, today)) continue
    const doneToday = habitDoneOn(data, h, today)
    const skippedToday = (data.habitSkips?.[h.id] ?? []).includes(today)
    if (doneToday || skippedToday) continue
    const streak = habitStreak(data, h.id, addDays(today, -1))
    if (streak >= 3 && (!risk || streak > risk.streak)) risk = { name: h.name, streak }
  }
  if (risk) {
    return {
      title: `${risk.streak}-day ${risk.name} streak at risk`,
      body: `Log ${risk.name} today to keep your ${risk.streak}-day streak alive.`,
    }
  }

  // 2. Active challenge with an unfinished day.
  for (const c of data.challenges ?? []) {
    if (c.archived) continue
    const day = dayDiff(c.startDate, today) + 1
    if (day < 1 || day > c.durationDays) continue
    const done = (data.challengeLog?.[c.id]?.[today] ?? []).length
    if (done >= c.rules.length) continue
    return {
      title: `${c.name}: Day ${day}`,
      body: `${c.rules.length - done} of ${c.rules.length} rules left today — don't break the chain.`,
    }
  }

  return null
}

/**
 * Overall habit completion for one day: of the check-habits scheduled that day
 * (active weekday + already started + not archived), how many were done.
 * An avoid habit is done when no slip is logged; on a future day it is left out.
 * `ratio` is 0–1, or null when nothing was scheduled (renders blank, not "missed").
 */
export function dayCompletion(
  data: JournalData,
  date: string,
  today = todayISO(),
): { done: number; total: number; ratio: number | null } {
  // An AVOID habit's log entry is a SLIP, so it is done when the day has NO
  // entry (COD-692: this used to count a slip as done). A day that has not
  // happened yet has kept nothing, so a future day leaves avoid habits out.
  const future = date > today
  const scheduled = data.habits.filter((h) =>
    !h.archived &&
    (h.type ?? 'check') === 'check' &&
    !(h.avoid && future) &&
    isScheduledOn(h, date),
  )
  if (scheduled.length === 0) return { done: 0, total: 0, ratio: null }
  const log = data.habitLog[date] ?? []
  const done = scheduled.filter((h) => (h.avoid ? !log.includes(h.id) : habitDoneOn(data, h, date))).length
  return { done, total: scheduled.length, ratio: done / scheduled.length }
}

/** Average completion ratio (0–1) per weekday (0=Sun…6=Sat) over a window. */
export function weekdayConsistency(data: JournalData, window = 90, today = todayISO()): (number | null)[] {
  const sum = Array(7).fill(0)
  const count = Array(7).fill(0)
  for (let i = 0; i < window; i++) {
    const day = addDays(today, -i)
    const c = dayCompletion(data, day)
    if (c.ratio == null) continue
    const dow = new Date(day + 'T00:00').getDay()
    sum[dow] += c.ratio
    count[dow] += 1
  }
  // `null`, not 0, where the weekday had nothing scheduled — the same
  // distinction `moodByWeekday` below has always made. Collapsing the two
  // states let "Best weekdays" draw a bar at zero for a day the user was never
  // asked to do anything on, which reads as a failure that did not happen.
  return sum.map((s, i) => (count[i] ? s / count[i] : null))
}

/** Average logged mood (0–10) per weekday (0=Sun…6=Sat); null where none. */
export function moodByWeekday(data: JournalData): (number | null)[] {
  const sum = Array(7).fill(0)
  const count = Array(7).fill(0)
  for (const m of data.metrics) {
    if (m.mood == null) continue
    const dow = new Date(m.date + 'T00:00').getDay()
    sum[dow] += m.mood
    count[dow] += 1
  }
  return sum.map((s, i) => (count[i] ? s / count[i] : null))
}

/** Count of activities by type (push/pull/legs/cardio/pickleball/…), for a distribution. */
export function workoutSplitCounts(data: JournalData): { split: string; count: number }[] {
  const tally: Record<string, number> = {}
  for (const w of data.workouts) {
    const key = w.split ?? w.activity
    tally[key] = (tally[key] ?? 0) + 1
  }
  const pickle = (data.pickleball ?? []).length
  if (pickle) tally['pickleball'] = (tally['pickleball'] ?? 0) + pickle
  return Object.entries(tally).map(([split, count]) => ({ split, count })).sort((a, b) => b.count - a.count)
}

/** Average completion ratio (0–1) per calendar month for the last `months`. */
export function monthlyCompletion(data: JournalData, months = 6, today = todayISO()): { ym: string; ratio: number | null }[] {
  const [y0, m0] = today.split('-').map(Number)
  const out: { ym: string; ratio: number | null }[] = []
  for (let k = months - 1; k >= 0; k--) {
    const d = new Date(y0, m0 - 1 - k, 1)
    const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    let sum = 0
    let n = 0
    for (const day of monthDaysUpTo(ym, today)) {
      const c = dayCompletion(data, day)
      if (c.ratio == null) continue
      sum += c.ratio
      n += 1
    }
    // `null` for a month in which nothing was ever scheduled — before any
    // habit's `startedOn`, say. Reporting it as 0 made "Monthly trend" open
    // with two months of apparent total failure that simply predate the data.
    out.push({ ym, ratio: n ? sum / n : null })
  }
  return out
}

function monthDaysUpTo(ym: string, today: string): string[] {
  const [y, m] = ym.split('-').map(Number)
  const last = new Date(y, m, 0).getDate()
  const days: string[] = []
  for (let d = 1; d <= last; d++) {
    const iso = `${ym}-${String(d).padStart(2, '0')}`
    if (iso <= today) days.push(iso)
  }
  return days
}

/** Completions of a habit within the last `days` (rolling week by default). */
export function weeklyHabitCount(
  data: JournalData,
  habitId: string,
  today = todayISO(),
  days = 7,
): number {
  const h = habitById(data, habitId)
  let n = 0
  for (let i = 0; i < days; i++) {
    const d = addDays(today, -i)
    if (h ? habitDoneOn(data, h, d) : (data.habitLog[d] ?? []).includes(habitId)) n += 1
  }
  return n
}

/** Completions of a habit by weekday (index 0=Sun … 6=Sat) over its history. */
export function habitDayOfWeekBreakdown(data: JournalData, habitId: string): number[] {
  const counts = [0, 0, 0, 0, 0, 0, 0]
  const h = habitById(data, habitId)
  // Numeric habits (count/timer/rating) log to habitValues, not habitLog.
  if (h && (h.type ?? 'check') !== 'check') {
    for (const day of Object.keys(data.habitValues ?? {})) {
      if (habitDoneOn(data, h, day)) counts[new Date(day + 'T00:00:00').getDay()] += 1
    }
    return counts
  }
  const days = h ? habitCheckDays(data, h) : Object.entries(data.habitLog).filter(([, ids]) => ids.includes(habitId)).map(([d]) => d)
  for (const day of days) counts[new Date(day + 'T00:00:00').getDay()] += 1
  return counts
}

/** "On this day" — entries/memories from the same month+day in prior periods. */
export function onThisDay(data: JournalData, today = todayISO()) {
  const mmdd = today.slice(5) // "MM-DD"
  const hits = {
    entries: data.entries.filter((e) => e.date && e.date.slice(5) === mmdd && e.date !== today),
    memories: data.memories.filter((m) => m.date.slice(5) === mmdd && m.date !== today && m.text),
    gratitude: data.gratitude.filter((g) => g.date.slice(5) === mmdd && g.date !== today && g.text),
  }
  return hits
}

/** Full-text search across entries, memories, gratitude, workouts. */
export function search(data: JournalData, q: string) {
  const needle = q.trim().toLowerCase()
  if (!needle) return [] as { date: string; kind: string; text: string }[]
  const out: { date: string; kind: string; text: string }[] = []
  data.entries.forEach((e) => {
    if (e.text.toLowerCase().includes(needle)) out.push({ date: e.date, kind: e.type, text: e.text })
  })
  data.memories.forEach((m) => {
    if (m.text.toLowerCase().includes(needle)) out.push({ date: m.date, kind: 'memory', text: m.text })
  })
  data.gratitude.forEach((g) => {
    if (g.text.toLowerCase().includes(needle)) out.push({ date: g.date, kind: 'gratitude', text: g.text })
  })
  data.workouts.forEach((w) => {
    // Search the *label*, not the key: someone looking for "home workout" or
    // "pull-ups" is typing what the UI showed them, not `homeWorkout`.
    //
    // The sub-activity is in the blob for the same reason. "intervals" and
    // "tabata" are exactly the words someone searches for, and they are now
    // the only place that distinction is recorded — leaving `kind` out would
    // make a field the form asks for unfindable by the search beside it.
    const blob = `${fullLabelOf(w.activity, w.subActivity)} ${w.notes} ${w.sets.join(' ')}`.toLowerCase()
    if (blob.includes(needle)) out.push({ date: w.date, kind: 'workout', text: `${fullLabelOf(w.activity, w.subActivity)} — ${w.notes}` })
  })
  return out.sort((a, b) => (a.date < b.date ? 1 : -1))
}
