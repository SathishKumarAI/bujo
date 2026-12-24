import type { Habit, JournalData, Relapse, AddictionStreak } from './types'
import { addDays, dayDiff, fromISODay, todayISO } from './date'
import { STREAK_MILESTONES as MILESTONE_DAYS } from './milestones'
import { habitDoneOn, habitSkippedOn, habitStreak, weeklyHabitCount } from './stats'
import { habitsDueOn, isScheduledOn } from './schedule'
import { urgeDisplay } from './urge'

/**
 * Streak (abstinence) analytics — pure + testable. Goes beyond "days since the
 * last reset": lifetime clean days across all streaks, milestone progress, the
 * recovery-benefits timeline, and trigger patterns. Private, judgement-free.
 */

/** Common urge / temptation types for the quick-pick. Users can type any custom
 *  value too — anything they log appears alongside these. */
/**
 * Addictions people actually track, so adding one is a prompt rather than a
 * blank field and a typo.
 *
 * The input accepted free text and offered nothing, which is fine for the one
 * you already had in mind and useless for "what else should I be watching".
 * A `datalist`, not a chip row: this is a suggestion list, and your own words
 * still win.
 */
export const ADDICTION_PRESETS = [
  'Porn', 'Masturbation', 'Alcohol', 'Nicotine', 'Vaping', 'Cannabis',
  'Sugar', 'Junk food', 'Caffeine', 'Energy drinks', 'Doomscrolling',
  'Social media', 'Short-form video', 'Gaming', 'Gambling', 'Online shopping',
  'Nail biting', 'Late-night snacking', 'Binge watching', 'News',
] as const

/**
 * COD-251 CLOSED: this list is now a SUBSET of `ADDICTION_PRESETS`, not a
 * second vocabulary.
 *
 * It used to say "Smoking" where the addiction list says "Nicotine", so a
 * default user who tracked Nicotine and logged a Smoking urge joined nothing —
 * every per-addiction urge view was empty and looked like "no urges at any
 * hour" (a measurement) rather than "nothing is labelled this" (a gap).
 *
 * The real fix is `UrgeWin.addictionId`, which joins by id and cannot drift.
 * This list stays because a user with no addictions configured still needs
 * something to tap, and the test below keeps it honest.
 */
export const URGE_PRESETS: readonly string[] = [
  'Porn', 'Masturbation', 'Nicotine', 'Vaping', 'Alcohol',
  'Junk food', 'Sugar', 'Doomscrolling', 'Social media', 'Short-form video',
  'Gaming', 'Caffeine',
]

/**
 * Tier a numeric habit day falls into (BUJO #280): a count/timer habit can have
 * an optional `floor` (a minimum "showed up" threshold) below its stretch
 * `target`. A day's `value` is then:
 *   - 'none'   — below the floor (or no progress)
 *   - 'floor'  — met the floor but not the full target
 *   - 'target' — hit the stretch target
 * Pure. `floor` undefined (or ≥ target, or ≤ 0) collapses to today's behaviour:
 * only 'none' / 'target' are ever returned, so back-compat is exact.
 */
export function goalTier(
  value: number,
  floor: number | undefined,
  target: number,
): 'none' | 'floor' | 'target' {
  if (target > 0 && value >= target) return 'target'
  if (floor != null && floor > 0 && floor < target && value >= floor) return 'floor'
  return 'none'
}

/**
 * Money saved by abstaining (#123): clean days × cost/day, rounded to whole
 * currency units. Pure. Returns 0 for a missing/zero/negative rate or non-
 * positive clean days, so callers can render unconditionally without NaN.
 */
export function moneySaved(cleanDays: number, costPerDay: number | undefined): number {
  if (!costPerDay || costPerDay <= 0 || cleanDays <= 0) return 0
  return Math.round(cleanDays * costPerDay)
}

export interface Milestone { day: number; label: string; benefit: string }

/** Milestone ladder with a short "what improves" note (educational, motivating). */
export const STREAK_MILESTONES: Milestone[] = [
  { day: 1, label: 'Day one', benefit: 'The decision is made. Momentum starts here.' },
  { day: 3, label: '72 hours', benefit: 'Cravings peak around now — ride them out; they pass.' },
  { day: 7, label: 'One week', benefit: 'Energy and sleep start to even out.' },
  { day: 14, label: 'Two weeks', benefit: 'Sharper focus and a steadier mood.' },
  { day: 30, label: 'One month', benefit: 'Confidence and motivation climb noticeably.' },
  { day: 60, label: 'Two months', benefit: 'New habits feel automatic; urges are quieter.' },
  { day: 90, label: 'Ninety days', benefit: 'A full reset — this is your new baseline.' },
  { day: 180, label: 'Half a year', benefit: 'Lasting change; the old pattern feels distant.' },
  { day: 365, label: 'One year', benefit: 'Identity-level change. You did the hard thing.' },
]

export interface StreakStats {
  current: number
  best: number
  /** The record before the current run: `best` without the live streak in it. */
  prevBest: number
  /** Lifetime clean days across every streak (not just the current one). */
  totalClean: number
  relapseCount: number
  urges: number
  next?: Milestone
  prevDay: number
  /** 0–100 progress from the previous milestone to the next. */
  progressPct: number
  daysToNext: number
  /** Average days between relapses (0 if fewer than 2). */
  avgGap: number
  /** Most common triggers, most-frequent first. */
  topTriggers: { trigger: string; count: number }[]
}

export function streakStats(data: JournalData, today = todayISO()): StreakStats {
  const s = data.nofap
  return streakStatsFor(s.startedOn, s.best, s.relapses, today, (s.urgesResisted ?? 0) + (s.urgeLog?.length ?? 0))
}

/**
 * Pure streak analytics for ANY single streak (the main one or a per-addiction
 * one, BUJO-199). Pass its startedOn / stored best / relapses; `urges` is the
 * resisted-urge total to surface (0 for per-addiction streaks that share the
 * global urge log).
 */
export function streakStatsFor(
  startedOn: string,
  storedBest: number,
  relapses: Relapse[],
  today = todayISO(),
  urges = 0,
): StreakStats {
  const current = Math.max(0, dayDiff(startedOn, today))

  // Normalise relapse dates for gap maths: ignore anything before tracking began
  // (the user's original start day — relapses can't predate it), then sort
  // ascending and drop duplicates so out-of-order / repeated logs don't skew gaps.
  const sorted = relapses
    .map((r) => r.date)
    .filter((d) => dayDiff(startedOn, d) <= 0) // on/before the current start day
    .sort()
  const dates: string[] = []
  for (const d of sorted) {
    if (dates[dates.length - 1] === d) continue // duplicate
    dates.push(d)
  }

  // Lifetime clean days: the current run + each completed streak (the gap
  // between consecutive relapses, since a relapse resets the start to that day).
  // Also track the longest completed gap so a long PAST streak counts toward best.
  let completed = 0
  let longestGap = 0
  for (let i = 1; i < dates.length; i++) {
    const gap = Math.max(0, dayDiff(dates[i - 1], dates[i]))
    completed += gap
    longestGap = Math.max(longestGap, gap)
  }
  const totalClean = current + completed

  // Best = the longest streak ever: the stored best, the live run, OR the
  // longest historical gap between relapses (which the stored best may predate).
  //
  // `?? 0` AND `Number.isFinite`, because `Math.max(undefined, 10, 14)` is
  // **NaN** — not a smaller number, not a throw, a value that renders as
  // "Personal best NaN" and makes every comparison downstream false, so
  // `recordApproach` reports tier `far` on a streak that is actually a record.
  // The type says `best: number` and is right about the code; it cannot say
  // anything about a journal written before the field existed, or restored
  // from a partial import. Found when a test fixture omitted it and the
  // sentence under this came out as "best null".
  const seed = Number.isFinite(storedBest) ? storedBest : 0
  const best = Math.max(seed, current, longestGap)
  const prevBest = Math.max(seed, longestGap)

  const gaps = dates.length - 1
  const avgGap = gaps >= 1 ? Math.round(completed / gaps) : 0

  const next = STREAK_MILESTONES.find((m) => m.day > current)
  const prevDay = [...STREAK_MILESTONES].reverse().find((m) => m.day <= current)?.day ?? 0
  /*
    PROGRESS TOWARD THE MILESTONE THE PAGE NAMES, measured from zero.

    It used to measure from the PREVIOUS milestone: `(current - prevDay) /
    (next.day - prevDay)`. At 16 days that is `(16 - 14) / 16` = **13%**, drawn
    directly under a line reading "Next: One month · 14 days to go" — and a
    reader seeing 16, 30 and a bar reads the bar as 16 of 30. Reported as "the
    progress ring and bar look wrong", and the reader was right: not because
    segment progress is a bad idea, but because nothing on the card said that
    is what it was, and the sentence beside it implied the other one.

    Measuring from zero also stops the bar jumping backwards to ~0 on the day
    you REACH a milestone, which reads as losing progress for gaining one.

    `prevDay` stays on the result — it is what `recordApproach` and the ladder
    use to know which rung you are on.
  */
  const progressPct = next ? Math.min(100, Math.round((current / next.day) * 100)) : 100
  const daysToNext = next ? next.day - current : 0

  const counts = new Map<string, number>()
  for (const r of relapses) {
    const t = (r.trigger || '').trim().toLowerCase()
    if (t) counts.set(t, (counts.get(t) ?? 0) + 1)
  }
  const topTriggers = [...counts.entries()]
    .map(([trigger, count]) => ({ trigger, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5)

  return { current, best, prevBest, totalClean, relapseCount: relapses.length, urges, next, prevDay, progressPct, daysToNext, avgGap, topTriggers }
}

/** Per-addiction streak stats (BUJO-199). Shares the global urge log, so urges=0 here. */
export function addictionStats(a: AddictionStreak, today = todayISO()): StreakStats {
  return streakStatsFor(a.startedOn, a.best, a.relapses, today, 0)
}

/**
 * Nearest upcoming habit-streak milestone for a clean-day / build streak. Uses
 * the celebratory milestone ladder in milestones.ts (3, 7, 14, 30, …). Returns
 * the next rung the streak hasn't reached yet plus how many days remain, or null
 * once every milestone is passed. Pure — powers the per-habit "nearest milestone"
 * badge (e.g. for quit/avoid habits' clean-day counter).
 */
export function nextHabitMilestone(streak: number): { day: number; daysToGo: number } | null {
  const day = (MILESTONE_DAYS as readonly number[]).find((m) => m > streak)
  if (day === undefined) return null
  return { day, daysToGo: day - streak }
}

/**
 * Comeback streak (BUJO trackers): how a build-habit is doing AFTER a lapse.
 * Walks the habit's scheduled days back from `today`; the *current run* is the
 * unbroken tail of done scheduled days, and a "comeback" is any time the user
 * resumes (a done scheduled day immediately preceded by a missed scheduled one).
 * `comebackCount` is the lifetime number of such restarts; `recovering` flags
 * the encouraging "back on track — Nd" state: there's a current run AND at least
 * one earlier break, so the user has genuinely bounced back (not a clean run from
 * day one). Pure + unit-tested. Only meaningful for build habits — quit/avoid
 * habits already have their own clean-streak logic, so callers pass those by
 * choice. `window` bounds the lookback (365 days by default).
 */
export interface HabitComeback {
  /** Consecutive done scheduled days ending today (or the last scheduled day). */
  current: number
  /** Lifetime count of restarts after a missed scheduled day. */
  comebackCount: number
  /** True when there's a live run AND a prior break — show "back on track". */
  recovering: boolean
}

export function habitComeback(
  data: JournalData,
  habit: Habit,
  today = todayISO(),
  window = 365,
): HabitComeback {
  // Collect scheduled days oldest→newest within the window (cap at startedOn).
  const sched: { day: string; done: boolean }[] = []
  for (let i = window - 1; i >= 0; i--) {
    const day = addDays(today, -i)
    if (day < habit.startedOn) continue
    if (!isScheduledOn(habit, day)) continue
    sched.push({ day, done: habitDoneOn(data, habit, day) })
  }

  // Current run: unbroken tail of done days.
  let current = 0
  for (let i = sched.length - 1; i >= 0; i--) {
    if (!sched[i].done) break
    current += 1
  }

  // Comebacks: a done day whose previous scheduled day was missed.
  let comebackCount = 0
  let sawMiss = false
  for (const s of sched) {
    if (!s.done) { sawMiss = true; continue }
    if (sawMiss) { comebackCount += 1; sawMiss = false }
  }

  // "Recovering" = there is a live run and at least one earlier break, i.e. the
  // run doesn't reach the very first scheduled day.
  const recovering = current > 0 && current < sched.length && sched.some((s) => !s.done)
  return { current, comebackCount, recovering }
}

/**
 * All-time longest done-streak for a build habit (BUJO #290), scanning its
 * scheduled days back from `today` within `window`. Walks oldest→newest counting
 * the longest run of consecutive *done* scheduled days; a missed scheduled day
 * resets the run (planned skips are treated as neutral — they neither extend nor
 * break the run, mirroring habitStreak's skip handling). Pure; pairs with the
 * live `habitStreak` so the leaderboard can show "current vs best ever".
 */
export function longestStreakEver(
  data: JournalData,
  habit: Habit,
  today = todayISO(),
  window = 365,
): number {
  const skips = data.habitSkips?.[habit.id] ?? []
  let best = 0
  let run = 0
  // `grace`: one missed scheduled day is bridged, two in a row reset the run
  // (the same rule `habitStreak` applies, read in the other direction).
  let missed = false
  for (let i = window - 1; i >= 0; i--) {
    const day = addDays(today, -i)
    if (day < habit.startedOn) continue
    if (!isScheduledOn(habit, day)) continue
    if (skips.includes(day)) continue // planned skip: neutral
    if (habitDoneOn(data, habit, day)) {
      run += 1
      missed = false
      if (run > best) best = run
    } else if (habit.grace && !missed && run > 0) {
      missed = true
    } else {
      run = 0
      missed = false
    }
  }
  return best
}

/**
 * Calendar days since the habit was last *missed* on a scheduled day (BUJO
 * trackers · "days since last miss"). Distinct from the streak: it counts real
 * calendar days from the most recent scheduled-but-not-done day to `today`,
 * ignoring off-schedule days and planned skips. Returns null when there is no
 * miss on record within `window` (a clean run from the start, or brand-new).
 * `today` itself is excluded — an unlogged today isn't yet a "miss". Pure.
 */
export function daysSinceLastMiss(
  data: JournalData,
  habit: Habit,
  today = todayISO(),
  window = 365,
): number | null {
  const skips = data.habitSkips?.[habit.id] ?? []
  // Walk newest→oldest starting yesterday; the first missed scheduled day is the
  // most recent miss, and its distance to today is the answer.
  for (let i = 1; i < window; i++) {
    const day = addDays(today, -i)
    if (day < habit.startedOn) break
    if (!isScheduledOn(habit, day)) continue
    if (skips.includes(day)) continue
    if (!habitDoneOn(data, habit, day)) return i
  }
  return null
}

/**
 * Build habits scheduled today whose streak is still alive (>= 2 days, ending
 * yesterday) but which haven't been logged yet today (BUJO at-risk nudge). These
 * are the ones a single missed day would break, so they're worth surfacing.
 * Skips archived + avoid habits (quit habits have their own clean-streak logic)
 * and anything already done today. Pure; sorted by streak descending.
 */
export function atRiskHabits(
  data: JournalData,
  today = todayISO(),
): { habit: Habit; streak: number }[] {
  const out: { habit: Habit; streak: number }[] = []
  for (const h of data.habits) {
    if (h.archived || h.avoid) continue
    if (!isScheduledOn(h, today)) continue
    if (habitDoneOn(data, h, today)) continue // already logged → not at risk
    // habitStreak with today unlogged returns the run ending yesterday.
    const streak = habitStreak(data, h.id, today)
    if (streak >= 2) out.push({ habit: h, streak })
  }
  return out.sort((a, b) => b.streak - a.streak)
}

export interface WeeklyGoalProgress {
  /** Done days within the current calendar week (up to and including today). */
  done: number
  /** The habit's weeklyGoal (>= 1; falls back to 1 if unset/0). */
  goal: number
  /** 0–100 progress toward the goal, capped at 100. */
  pct: number
}

/**
 * This-week completions vs a habit's weeklyGoal (BUJO weekly-goal ring). Counts
 * the done days from the start of the current week (Sunday, weekStart=0) through
 * `today` — future days in the week aren't counted yet. Off-schedule days simply
 * never get done, so they don't inflate the count. Pure; returns pct=100 when the
 * goal is met. If the habit has no weeklyGoal, goal defaults to 1 so callers that
 * pass such a habit still get a sane (non-NaN) result.
 */
export function weeklyGoalProgress(
  data: JournalData,
  habit: Habit,
  today = todayISO(),
  weekStart: 0 | 1 = 0,
): WeeklyGoalProgress {
  const goal = habit.weeklyGoal && habit.weeklyGoal > 0 ? habit.weeklyGoal : 1
  // Offset back to the first day of the week containing `today`.
  const dow = fromISODay(today).getDay()
  const offset = weekStart === 1 ? (dow + 6) % 7 : dow
  let done = 0
  for (let i = 0; i <= offset; i++) {
    const day = addDays(today, -i)
    if (habitDoneOn(data, habit, day)) done += 1
  }
  const pct = Math.min(100, Math.round((done / goal) * 100))
  return { done, goal, pct }
}

/** Milestones already reached at `current` days. */
export function unlockedBenefits(current: number): Milestone[] {
  return STREAK_MILESTONES.filter((m) => current >= m.day)
}

/**
 * Urges resisted broken down by addiction/type (from the dated urge log),
 * most-resisted first. Powers the per-addiction visualization.
 */
export function urgesByType(data: JournalData): { type: string; count: number }[] {
  const counts = new Map<string, number>()
  for (const u of data.nofap.urgeLog ?? []) {
    // One name per thing: the same name the urge list shows (`urgeDisplay`).
    const t = urgeDisplay(u, data.nofap.addictions).name || 'Other'
    const key = t.charAt(0).toUpperCase() + t.slice(1)
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  return [...counts.entries()]
    .map(([type, count]) => ({ type, count }))
    .sort((a, b) => b.count - a.count)
}

/** HALT states in display order with a friendly label. */
export const HALT_STATES = [
  { id: 'hungry', label: 'Hungry' },
  { id: 'angry', label: 'Angry' },
  { id: 'lonely', label: 'Lonely' },
  { id: 'tired', label: 'Tired' },
] as const

export type HaltState = (typeof HALT_STATES)[number]['id']

/**
 * How often each HALT state (Hungry / Angry / Lonely / Tired) accompanied a
 * logged urge, most-frequent first. A single urge can flag several states. Pure;
 * powers the "which unmet need drives your urges" tally. States with zero counts
 * are dropped.
 */
export function haltTally(data: JournalData): { state: HaltState; label: string; count: number }[] {
  const counts = new Map<HaltState, number>()
  for (const u of data.nofap.urgeLog ?? []) {
    for (const h of u.halt ?? []) counts.set(h, (counts.get(h) ?? 0) + 1)
  }
  return HALT_STATES
    .map((s) => ({ state: s.id, label: s.label, count: counts.get(s.id) ?? 0 }))
    .filter((x) => x.count > 0)
    .sort((a, b) => b.count - a.count)
}

/**
 * Whether an avoid habit was KEPT on `day`: no slip logged, or, for a cap
 * (`weeklyGoal`), the week up to that day stayed at or under it. Day ink
 * (`docs/handoff/CADENCE-PROMPT.md`, item 1): a limit earns its stamp only once its
 * day is over, so callers ask this of past days only.
 */
export function limitKeptOn(data: JournalData, h: Habit, day: string): boolean {
  return h.weeklyGoal ? weeklyHabitCount(data, h.id, day) <= h.weeklyGoal : !habitDoneOn(data, h, day)
}

export interface DayHabitSummary {
  /** Habits scheduled on this day: build habits, plus avoid habits once the day is over. */
  due: number
  /** How many of those are done. */
  done: number
  /** 0–100, and `null` when nothing is due — "no habits" is not "0% done". */
  pct: number | null
  /** Streaks a single missed day would break: `atRiskHabits(...).length`. */
  atRisk: number
}

/**
 * THE DAY'S HABIT LINE, computed once.
 *
 * Today's masthead, its habits card and its progress bar were each about to
 * derive "3 of 8 done" for themselves, which is how two numbers a few hundred
 * pixels apart start disagreeing — the duplication the masthead rewrite already
 * removed once, coming back as arithmetic instead of as markup.
 *
 * An avoid habit is never counted by `habitDoneOn`, which is true when you
 * LOGGED it, i.e. when you slipped. It counts only on a PAST day, as done when
 * kept (`limitKeptOn`), because that is when its tile draws a stamp: the
 * stamps on Today and this number must agree (`docs/handoff/CADENCE-PROMPT.md`).
 *
 * `pct` is null rather than 0 when nothing is scheduled. A journal with no
 * habits has not failed at them, and "0%" in the masthead is a verdict on a
 * question nobody asked — the `count ? sum / count : 0` trap, which this file
 * already fixed once in `monthlyCompletion`.
 */
export function dayHabitSummary(
  data: JournalData,
  day = todayISO(),
  /** Trackers' "show archived" setting, so the masthead and the habits card
   *  cannot disagree when it is on — the failure this helper exists to stop. */
  opts: { includeArchived?: boolean } = {},
): DayHabitSummary {
  const over = day < todayISO()
  // A skipped day is neither done nor missed, so it is not due (`habitSkippedOn`).
  const due = habitsDueOn(data, day, { includeArchived: opts.includeArchived }).filter((h) => (over || !h.avoid) && !habitSkippedOn(data, h, day))
  const done = due.filter((h) => (h.avoid ? limitKeptOn(data, h, day) : habitDoneOn(data, h, day))).length
  return {
    due: due.length,
    done,
    pct: due.length > 0 ? Math.round((done / due.length) * 100) : null,
    atRisk: atRiskHabits(data, day).length,
  }
}

/**
 * WHERE THE STREAK RESTARTS once a reset is corrected or removed.
 *
 * `startedOn` is not an independent fact: `logRelapse` sets it to the reset's
 * date, so the current streak counts from the latest reset. Edit that reset's
 * day, or delete it, and `startedOn` has to move with it — otherwise the page
 * counts from a day that no longer has a reset on it, which is
 * `USER-CONTROL.md`'s "an edit rewrites EVERY stored shape, not the one the
 * list renders" with the streak as the shape nobody rewrote.
 *
 * Three cases, and the third is the one worth naming:
 *
 * | after the edit | restarts from |
 * |---|---|
 * | some resets remain | the latest of them |
 * | none remain | `firstStartedOn` — the day tracking began |
 * | none remain and nothing recorded it | today, so the streak is 0 and not negative |
 *
 * The second case is why this takes the whole streak rather than just the
 * list: deleting your only reset should put you back to the day you started,
 * not to the day you deleted it.
 */
export function restartFrom(
  s: { startedOn: string; firstStartedOn?: string; relapses: Relapse[] },
  relapses: Relapse[],
  today = todayISO(),
): string {
  let latest = ''
  for (const r of relapses) if (r.date > latest) latest = r.date
  if (latest) return latest
  return s.firstStartedOn || earliestOf(s.relapses) || today
}

/** The oldest reset on record, or '' — the only trace of when tracking began. */
function earliestOf(relapses: Relapse[]): string {
  let first = ''
  for (const r of relapses) if (!first || r.date < first) first = r.date
  return first
}
