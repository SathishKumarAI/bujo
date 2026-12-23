import type { JournalData } from './types'
import { activeDays, habitDoneOn } from './stats'
import { stampDays } from './habitLink'
import { addDays, fromISODay, todayISO, ymOf } from './date'

// ── Activity heatmap (GitHub-style) ──────────────────────────────────────────

export interface HeatCell {
  date: string
  count: number
  level: 0 | 1 | 2 | 3 | 4
}

/** Count of items logged on a day (entries + metric + gratitude + memory + workout + habits). */
export function dayActivity(data: JournalData): Map<string, number> {
  const m = new Map<string, number>()
  const bump = (d?: string, n = 1) => d && m.set(d, (m.get(d) ?? 0) + n)
  data.entries.forEach((e) => bump(e.date))
  data.metrics.forEach((x) => bump(x.date))
  data.gratitude.forEach((g) => g.text && bump(g.date))
  data.memories.forEach((x) => x.text && bump(x.date))
  data.workouts.forEach((w) => bump(w.date, 2))
  Object.entries(data.habitLog).forEach(([d, ids]) => bump(d, ids.length))
  data.habits.forEach((h) => stampDays(data, h).forEach((d) => !(data.habitLog[d] ?? []).includes(h.id) && bump(d)))
  return m
}

/**
 * Bucket day values into the 0–4 intensity ramp by QUARTILE over the non-zero
 * values present, rather than by scaling linearly against the maximum.
 *
 * Linear scaling reads well only when the values are evenly spread, and
 * training volume never is. One 90-minute ride among a month of 25-minute runs
 * puts the max at 90, which drops every ordinary session into the lightest
 * step — the grid then says "one good day, nothing else", which is the opposite
 * of what a training history is for. Quartiles rank the days against each
 * other, so a typical day always lands mid-ramp and the shape of the habit
 * survives one outlier.
 *
 * Zero stays level 0 and is excluded from the quartile maths: a rest day is not
 * a quiet training day, it is the absence of one, and letting rest days into
 * the distribution drags every threshold down.
 */
export function quartileLevels(values: number[]): (v: number) => 0 | 1 | 2 | 3 | 4 {
  const nonZero = values.filter((v) => v > 0).sort((a, b) => a - b)
  if (nonZero.length === 0) return () => 0
  // Nearest-rank quantiles: index = ceil(q · n) − 1, NOT floor(q · n).
  // Floor puts the q-th value one rank too high, which pushes the top cut onto
  // the maximum itself — so the largest value tests as "≤ q3" and level 4 can
  // never be reached. Caught by the even-distribution test, which expected
  // 1/2/3/4 and got 1/1/2/3.
  //
  // With very few values the cuts collapse onto each other, which is correct —
  // three sessions cannot express four tiers, and inventing spread would be a
  // lie about the data.
  const at = (q: number) => nonZero[Math.max(0, Math.ceil(q * nonZero.length) - 1)]
  const q1 = at(0.25)
  const q2 = at(0.5)
  const q3 = at(0.75)
  return (v: number) => {
    if (v <= 0) return 0
    if (v <= q1) return 1
    if (v <= q2) return 2
    if (v <= q3) return 3
    return 4
  }
}

/** Build N weeks of heatmap cells ending today (column-major, Sun-first weeks). */
export function buildHeatmap(data: JournalData, weeks = 26, today = todayISO()): HeatCell[][] {
  const counts = dayActivity(data)
  // Find the Sunday on/before (today - weeks*7).
  const start = addDays(today, -(weeks * 7 - 1))
  const startDow = fromISODay(start).getDay()
  const gridStart = addDays(start, -startDow)
  const cols: HeatCell[][] = []
  for (let w = 0; w < weeks + 1; w++) {
    const col: HeatCell[] = []
    for (let d = 0; d < 7; d++) {
      const date = addDays(gridStart, w * 7 + d)
      if (date > today) break
      const count = counts.get(date) ?? 0
      const level = (count === 0 ? 0 : count < 2 ? 1 : count < 4 ? 2 : count < 6 ? 3 : 4) as HeatCell['level']
      col.push({ date, count, level })
    }
    if (col.length) cols.push(col)
  }
  return cols
}

// ── Weekly averages for the radar ────────────────────────────────────────────

export interface RadarPoint {
  axis: string
  value: number // 0–10 normalised
}

export function weeklyRadar(data: JournalData, today = todayISO()): RadarPoint[] {
  const last7 = new Set(Array.from({ length: 7 }, (_, i) => addDays(today, -i)))
  const recent = data.metrics.filter((m) => last7.has(m.date))
  const avg = (xs: (number | undefined)[]) => {
    const v = xs.filter((x): x is number => x != null)
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0
  }
  const mood = avg(recent.map((m) => m.mood))
  const stressVals = recent.map((m) => m.stress).filter((x): x is number => x != null)
  // No stress data → 0 (not a false "perfectly calm" 10 from 10 − 0).
  const calm = stressVals.length ? 10 - avg(stressVals) : 0
  const sleep = avg(recent.map((m) => m.sleep))
  // Habit adherence over the week, normalised 0–10. Active habits only.
  const activeHabits = data.habits.filter((h) => !h.archived)
  let hits = 0
  let slots = 0
  for (const day of last7) {
    slots += activeHabits.length
    hits += activeHabits.filter((h) => (h.type ?? 'check') === 'check' && habitDoneOn(data, h, day)).length
  }
  const habits = slots ? Math.min(10, (hits / slots) * 10) : 0
  // Activity: days logged this week, normalised 0–10.
  const logged = [...activeDays(data)].filter((d) => last7.has(d)).length
  const consistency = (logged / 7) * 10
  return [
    { axis: 'Mood', value: round(mood) },
    { axis: 'Calm', value: round(calm) },
    { axis: 'Sleep', value: round(sleep) },
    { axis: 'Habits', value: round(habits) },
    { axis: 'Consistency', value: round(consistency) },
  ]
}

const round = (n: number) => Math.round(n * 10) / 10

// ── Sleep vs mood scatter ────────────────────────────────────────────────────

export function sleepMoodScatter(data: JournalData): { sleep: number; mood: number }[] {
  return data.metrics
    .filter((m) => m.sleep != null && m.mood != null)
    .map((m) => ({ sleep: m.sleep as number, mood: m.mood as number }))
}

// ── Tag frequency ────────────────────────────────────────────────────────────

/**
 * Share of a week's tasks that got closed, per week.
 *
 * A **rate**, not the raw counts, because the raw counts answer "how busy was
 * I" and the question here is "am I finishing what I start" — a week with two
 * tasks both done is a better week than one with nine tasks and four done, and
 * a bar chart of counts says the opposite.
 *
 * `pct` is null for a week with no tasks at all. Not 0: a week you did not
 * plan anything is not a week you failed everything, and the chart draws a gap
 * rather than a crash to the floor. (`count ? sum / count : 0` is the exact
 * shape that made Trackers' monthly trend open on a fabricated 0%.)
 *
 * A task counts toward the week of its `date` — when it was due — rather than
 * when it was ticked, because that is the week it belonged to.
 */
export function taskCompletionByWeek(
  data: JournalData,
  weeks = 12,
  today = todayISO(),
): { week: string; start: string; pct: number | null; done: number; total: number }[] {
  const out: { week: string; start: string; pct: number | null; done: number; total: number }[] = []
  // Local days through `addDays`: `toISOString()` on a local midnight is the
  // UTC day, one day early east of Greenwich, which shifted every bucket.
  const sunday = addDays(today, -fromISODay(today).getDay())
  for (let w = weeks - 1; w >= 0; w--) {
    const a = addDays(sunday, -w * 7)
    const b = addDays(a, 7)
    const tasks = data.entries.filter((e) => e.type === 'task' && e.date && e.date >= a && e.date < b)
    const done = tasks.filter((e) => e.status === 'done').length
    out.push({
      week: a.slice(5),
      start: a,
      done,
      total: tasks.length,
      pct: tasks.length ? Math.round((done / tasks.length) * 100) : null,
    })
  }
  return out
}

export function tagCounts(data: JournalData): { tag: string; count: number }[] {
  const m = new Map<string, number>()
  data.entries.forEach((e) => e.tags.forEach((t) => m.set(t, (m.get(t) ?? 0) + 1)))
  return [...m.entries()].map(([tag, count]) => ({ tag, count })).sort((a, b) => b.count - a.count)
}

// ── Mood calendar (current month) ────────────────────────────────────────────

export function moodByDay(data: JournalData): Map<string, number> {
  const m = new Map<string, number>()
  data.metrics.forEach((x) => x.mood != null && m.set(x.date, x.mood))
  return m
}

export { ymOf }
