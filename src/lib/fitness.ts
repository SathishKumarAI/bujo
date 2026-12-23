import type { JournalData, Routine, Split } from './types'
import { musclesForExercise } from './muscleMap'
import { allMusclesForExercise, muscleRolesFor, muscleWorkFor } from './exerciseMuscles'

/* Re-exported so the five modules importing it from here keep working. The
   matcher moved to a leaf to break the `fitness` ↔ `exerciseMuscles` cycle; it
   did not change. */
export { musclesForExercise } from './muscleMap'

/**
 * Muscles worked by a name that was actually LOGGED, as opposed to a name read
 * off the library to enumerate what is detectable at all.
 *
 * The keyword table answers first and its answer is never overridden, so no
 * number this app has already printed moves. `exerciseMuscles`'s curated roles
 * table is consulted **only when the matcher finds nothing** — which is the case
 * for **32 of the 83 home movements** (Dead bug, Bird dog, Hollow hold, Russian
 * twists, Mountain climbers, Burpees, Jump rope, Wall sit, Step-ups, Kettlebell
 * swing and 22 more), every one of which fed zero muscles into every count on
 * this page the moment COD-315 started writing their sets.
 *
 * Deliberately NOT a blanket swap to the roles table. Measured across the 42
 * names in `EXERCISE_LIBRARY`, **35 differ** and the differences run both ways —
 * `Romanian Deadlift` is `[8,9,10,11,12]` by keyword and `[6,8,11,12]` by table,
 * dropping traps and quads. The table is probably the better answer; silently
 * re-basing every muscle chart a user has already read is not this ticket's to
 * decide. COD-316.
 */
function musclesOfLogged(name: string): number[] {
  const byKeyword = musclesForExercise(name)
  return byKeyword.length > 0 ? byKeyword : allMusclesForExercise(name)
}

/** PPL split metadata: label + accent color token + emoji. */
// Icons live in `components/glyphs.ts` (SPLIT_GLYPHS); this stays pure data.
export const SPLITS: { id: Split; label: string; color: string }[] = [
  { id: 'push', label: 'Push', color: 'red' },
  { id: 'pull', label: 'Pull', color: 'blue' },
  { id: 'legs', label: 'Legs', color: 'green' },
  { id: 'upper', label: 'Upper', color: 'peach' },
  { id: 'lower', label: 'Lower', color: 'teal' },
  { id: 'full', label: 'Full body', color: 'mauve' },
  { id: 'other', label: 'Other', color: 'subtext0' },
]

export function splitMeta(id?: Split) {
  return SPLITS.find((s) => s.id === id) ?? SPLITS[6]
}

/** Default Push/Pull/Legs routines, ready to load. */
export const PPL_PRESETS: Omit<Routine, 'id'>[] = [
  { name: 'Push Day', split: 'push', exercises: ['Bench Press', 'Overhead Press', 'Incline Bench', 'Lateral Raise', 'Tricep Extension', 'Dip'] },
  { name: 'Pull Day', split: 'pull', exercises: ['Deadlift', 'Pull-up', 'Barbell Row', 'Lat Pulldown', 'Face Pull', 'Bicep Curl'] },
  { name: 'Leg Day', split: 'legs', exercises: ['Squat', 'Romanian Deadlift', 'Leg Press', 'Lunge', 'Leg Curl', 'Calf Raise'] },
]

/** Suggest the next PPL day based on the most recent gym session. */
export function nextSplit(data: JournalData): Split {
  const order: Split[] = ['push', 'pull', 'legs']
  const last = [...data.workouts]
    .filter((w) => w.split && order.includes(w.split))
    .sort((a, b) => (a.date < b.date ? 1 : -1))[0]
  if (!last?.split) return 'push'
  const i = order.indexOf(last.split)
  return order[(i + 1) % order.length]
}

/** Pre-loaded common exercises for zero-friction logging (GRIT-style). */
export const EXERCISE_LIBRARY = [
  'Bench Press', 'Squat', 'Deadlift', 'Overhead Press', 'Barbell Row',
  'Pull-up', 'Chin-up', 'Dip', 'Lat Pulldown', 'Bicep Curl', 'Tricep Extension',
  'Leg Press', 'Lunge', 'Romanian Deadlift', 'Hip Thrust', 'Calf Raise',
  'Plank', 'Push-up', 'Face Pull', 'Lateral Raise', 'Incline Bench', 'Leg Curl',
  // Pull-up program & progressions (from the training PDFs)
  'Pull-up assessment', 'Jumping pull-ups', 'Partner assisted pull-ups',
  'Body-weight negatives', 'Jumping negatives', 'Weighted negatives',
  'Partial ROM pull-ups (bottom)', 'Partial ROM pull-ups (top)',
  'Dead hangs', 'Scapular retractions', 'Hollow Rocks', 'Modified L-Sits',
  'Hanging leg raises', 'Toes-to-bar', 'Burpees', 'Air squats',
  'Jump rope', 'Sprints', 'Mountain climbers', 'Hollow hold',
]

export interface PR {
  exercise: string
  weight: number
  reps: number
  date: string
}

/**
 * Parse a set line like "Bench 5x5 @ 60kg" into { exercise, reps, weight }.
 * Tolerant of `x`/`×`, optional unit, and extra spacing.
 */
export function parseSet(line: string): { exercise: string; sets: number; reps: number; weight: number } | null {
  const m = line.match(/^(.+?)\s+(\d+)\s*[x×]\s*(\d+)\s*@\s*([\d.]+)/i)
  if (!m) return null
  // `sets` — the N in "5x5" — used to be matched and **thrown away**: the
  // regex had `\d+` uncaptured, so every caller that counted got one per
  // LINE, which is one per exercise. Measured on the demo journal the day it
  // was found: "Sets this week" read 9 against a true 39, and weekly volume
  // 3,083lb against 14,025lb. The page's signature visual is hard sets
  // against a 10–20 landmark, so every muscle sat at 1–5 and the card told
  // anyone with a legacy journal they were massively under-training.
  //
  // Nothing failed, because one-per-line is a plausible number. It only
  // showed when the demo started writing `setRows` — the structured path —
  // beside the strings and the same journal produced two answers.
  return { exercise: m[1].trim(), sets: Math.max(1, Number(m[2])), reps: Number(m[3]), weight: Number(m[4]) }
}

/** Personal records: heaviest logged weight per exercise across all workouts. */
export function personalRecords(data: JournalData): PR[] {
  const best = new Map<string, PR>()
  for (const w of data.workouts) {
    for (const line of w.sets) {
      const parsed = parseSet(line)
      if (!parsed) continue
      const key = parsed.exercise.toLowerCase()
      const cur = best.get(key)
      if (!cur || parsed.weight > cur.weight) {
        best.set(key, { exercise: parsed.exercise, weight: parsed.weight, reps: parsed.reps, date: w.date })
      }
    }
  }
  return [...best.values()].sort((a, b) => b.weight - a.weight)
}

/** Estimated one-rep max (Epley formula). Rounded to the nearest 0.5. */
export function epley1RM(weight: number, reps: number): number {
  if (reps <= 1) return weight
  return Math.round(weight * (1 + reps / 30) * 2) / 2
}

// ── Cardio / activity analytics (v2) ─────────────────────────────────────────
import { addDays, dayDiff, todayISO } from './date'

/** Pace as "m:ss /unit" from distance + duration. '' if not derivable. */
export function pace(distanceKm?: number, durationMin?: number, unit: 'km' | 'mi' = 'km'): string {
  if (!distanceKm || !durationMin || distanceKm <= 0) return ''
  const dist = unit === 'mi' ? distanceKm / 1.60934 : distanceKm
  if (dist <= 0) return ''
  const minPer = durationMin / dist
  const m = Math.floor(minPer)
  const s = Math.round((minPer - m) * 60)
  return `${m}:${String(s).padStart(2, '0')} /${unit}`
}

/** Active minutes within the last `days` — workouts + pickleball sessions count. */
export function weeklyActiveMinutes(data: JournalData, today = todayISO(), days = 7): number {
  const inWindow = (date: string) => { const diff = dayDiff(date, today); return diff >= 0 && diff < days }
  const workout = data.workouts.filter((w) => inWindow(w.date)).reduce((s, w) => s + (w.durationMin ?? 0), 0)
  const pickle = (data.pickleball ?? []).filter((p) => inWindow(p.date)).reduce((s, p) => s + (p.durationMin ?? 0), 0)
  return workout + pickle
}


export interface CardioPBs {
  longestKm: number
  mostCalories: number
  mostMinutes: number
}

/** All-time cardio personal bests across logged workouts. */
export function cardioPBs(data: JournalData): CardioPBs {
  return data.workouts.reduce<CardioPBs>(
    (b, w) => ({
      longestKm: Math.max(b.longestKm, w.distanceKm ?? 0),
      mostCalories: Math.max(b.mostCalories, w.calories ?? 0),
      mostMinutes: Math.max(b.mostMinutes, w.durationMin ?? 0),
    }),
    { longestKm: 0, mostCalories: 0, mostMinutes: 0 },
  )
}

// ── Plate calculator (v3) ────────────────────────────────────────────────────
/** Plates to load PER SIDE to reach `target` on a `bar`, greedily, whole reps of each. */
export function platesPerSide(target: number, bar = 20, plates = [25, 20, 15, 10, 5, 2.5, 1.25]): number[] {
  let perSide = (target - bar) / 2
  if (perSide <= 0) return []
  const out: number[] = []
  for (const p of [...plates].sort((a, b) => b - a)) {
    while (perSide >= p - 1e-9) { out.push(p); perSide = Math.round((perSide - p) * 100) / 100 }
  }
  return out
}

/**
 * True when the empty bar already weighs more than the requested target, so the
 * "closest loadable" (the bare bar) is HEAVIER than asked. UI should warn here
 * rather than silently presenting an over-target weight as a clean match.
 */
export function barExceedsTarget(target: number, bar = 20): boolean {
  return bar > target
}

// ── Structured sets (Lyfta-style) ────────────────────────────────────────────
import type { WorkoutSet } from './types'

/** The most recent logged set for an exercise (from setRows, or parsed legacy strings). */
export function lastSetFor(data: JournalData, exercise: string, beforeDate?: string): { weight: number; reps: number; date: string } | null {
  const ex = exercise.trim().toLowerCase()
  if (!ex) return null
  const sorted = [...data.workouts]
    .filter((w) => !beforeDate || w.date < beforeDate)
    .sort((a, b) => (a.date < b.date ? 1 : -1))
  for (const w of sorted) {
    const rows = (w.setRows ?? []).filter((r) => r.exercise.trim().toLowerCase() === ex && r.weight != null && r.reps != null && r.kind !== 'warmup')
    // Most recent set = the last entry logged that day, not the heaviest.
    const row = rows[rows.length - 1]
    if (row) return { weight: row.weight!, reps: row.reps!, date: w.date }
    // Legacy string fallback — also take the last matching line in the day.
    for (let i = w.sets.length - 1; i >= 0; i--) {
      const p = parseSet(w.sets[i])
      if (p && p.exercise.toLowerCase() === ex) return { weight: p.weight, reps: p.reps, date: w.date }
    }
  }
  return null
}

/** Total working-set volume (Σ weight × reps) for a set list. */
export function sessionVolume(rows: WorkoutSet[]): number {
  return rows.filter((r) => r.kind !== 'warmup').reduce((a, r) => a + (r.weight ?? 0) * (r.reps ?? 0), 0)
}

export interface SessionSummary {
  /** Total working-set volume (Σ weight × reps; warm-ups excluded). */
  volume: number
  /** Count of working sets that have both a weight and reps logged. */
  sets: number
  /** Heaviest single working set (by weight, ties broken by reps), or null. */
  topSet: { exercise: string; weight: number; reps: number } | null
}

/**
 * Post-session rollup for a finished workout: total working volume, working-set
 * count, and the heaviest single set. Warm-ups are excluded throughout so the
 * numbers reflect the actual training stimulus. Pure — derives only from rows.
 */
export function sessionSummary(rows: WorkoutSet[]): SessionSummary {
  const working = rows.filter((r) => r.kind !== 'warmup' && (r.weight ?? 0) > 0 && (r.reps ?? 0) > 0)
  let topSet: SessionSummary['topSet'] = null
  for (const r of working) {
    const w = r.weight!, reps = r.reps!
    if (!topSet || w > topSet.weight || (w === topSet.weight && reps > topSet.reps)) {
      topSet = { exercise: r.exercise.trim(), weight: w, reps }
    }
  }
  return { volume: sessionVolume(rows), sets: working.length, topSet }
}

/**
 * Auto warm-up ramp for a working weight: a bare-bar set plus 40/60/80% steps,
 * each rounded to the nearest loadable `step` (defaults to 2.5 — the smallest
 * common plate pair). The bare bar and any duplicate/over-target rungs are
 * dropped so the ramp is strictly ascending and never meets or exceeds the
 * working weight. Returns [] when the target isn't above the bar. Pure.
 */
export function warmupRamp(working: number, bar = 20, step = 2.5): { pct: number; weight: number }[] {
  if (!(working > bar)) return []
  const round = (w: number) => Math.max(bar, Math.round(w / step) * step)
  const out: { pct: number; weight: number }[] = []
  const seen = new Set<number>()
  for (const pct of [0, 40, 60, 80]) {
    const weight = pct === 0 ? bar : round(working * (pct / 100))
    if (weight >= working) continue // never ramp to or past the work set
    if (seen.has(weight)) continue // collapse rungs that round to the same load
    seen.add(weight)
    out.push({ pct, weight })
  }
  return out
}

/** Best (heaviest) logged weight per day for an exercise — for a progression chart. */
export function exerciseProgression(data: JournalData, exercise: string): { date: string; weight: number }[] {
  const ex = exercise.trim().toLowerCase()
  const byDay = new Map<string, number>()
  for (const w of data.workouts) {
    let best = 0
    for (const r of w.setRows ?? []) if (r.exercise.trim().toLowerCase() === ex) best = Math.max(best, r.weight ?? 0)
    for (const line of w.sets) { const p = parseSet(line); if (p && p.exercise.toLowerCase() === ex) best = Math.max(best, p.weight) }
    if (best > 0) byDay.set(w.date, Math.max(byDay.get(w.date) ?? 0, best))
  }
  // Sorted on the full ISO date BEFORE it is cut to MM-DD: sorting the label put
  // January ahead of December in any trend that crossed New Year (COD-704).
  return [...byDay.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, weight]) => ({ date: date.slice(5), weight }))
}

/** Working-set volume for a whole workout (uses structured rows, else parses strings). */
export function workoutVolume(w: import('./types').Workout): number {
  if (w.setRows?.length) return sessionVolume(w.setRows)
  return w.sets.reduce((a, line) => { const p = parseSet(line); return a + (p ? p.sets * p.weight * p.reps : 0) }, 0)
}

/** Weekly training volume for the last `weeks` (oldest→newest, whole numbers). */
export function weeklyVolumeSeries(data: JournalData, today = todayISO(), weeks = 8): { label: string; volume: number }[] {
  return Array.from({ length: weeks }, (_, i) => {
    const end = addDays(today, -7 * (weeks - 1 - i))
    const volume = data.workouts
      .filter((w) => { const d = dayDiff(w.date, end); return d >= 0 && d < 7 })
      .reduce((a, w) => a + workoutVolume(w), 0)
    return { label: end.slice(5), volume: Math.round(volume) }
  })
}

/**
 * True when (weight, reps) beats the existing best for `exercise`. Compares both
 * the heaviest logged weight AND the estimated 1RM (so a strong rep PR at lighter
 * weight still counts). The very first ever set for an exercise is a PR; ties are
 * NOT (you have to actually beat it). Case-insensitive on the exercise name.
 */
export function isNewPR(data: JournalData, exercise: string, weight: number, reps: number): boolean {
  const ex = exercise.trim().toLowerCase()
  if (!ex || !(weight > 0) || !(reps > 0)) return false
  const cur = personalRecords(data).find((p) => p.exercise.toLowerCase() === ex)
  if (!cur) return true // first-ever logged set for this lift
  if (weight > cur.weight) return true
  // Rep PR at equal-or-lighter weight: beat the estimated 1RM, not just match it.
  return epley1RM(weight, reps) > epley1RM(cur.weight, cur.reps)
}


// ── Weekly hard-sets per muscle (F: #158) ────────────────────────────────────
/** Hypertrophy landmark: a productive weekly hard-set range per muscle group. */
export const MUSCLE_SET_LANDMARK = { min: 10, max: 20 } as const

export interface MuscleSetCount {
  /** wger muscle id. */
  muscle: number
  /** Count of working sets hitting this muscle in the window. */
  sets: number
}

/**
 * Hard (working) sets per muscle group over the last `days`, attributing every
 * non-warm-up logged set to each muscle its exercise trains (via
 * musclesForExercise). A set that works three muscles counts once toward each —
 * the standard "sets per muscle" volume convention. Sorted by set count desc,
 * then muscle id for stable ties. Reads structured setRows first, falling back
 * to parsed legacy `sets` strings so older sessions still count. Pure.
 */
export function weeklySetsPerMuscle(data: JournalData, today = todayISO(), days = 7): MuscleSetCount[] {
  const inWindow = (date: string) => { const diff = dayDiff(date, today); return diff >= 0 && diff < days }
  const counts = new Map<number, number>()
  const add = (exercise: string, n = 1) => {
    for (const id of musclesOfLogged(exercise)) counts.set(id, (counts.get(id) ?? 0) + n)
  }
  for (const w of data.workouts) {
    if (!inWindow(w.date)) continue
    const rows = w.setRows ?? []
    if (rows.length) {
      for (const r of rows) if (r.kind !== 'warmup' && r.exercise.trim()) add(r.exercise)
    } else {
      for (const line of w.sets) { const p = parseSet(line); if (p) add(p.exercise, p.sets) }
    }
  }
  return [...counts.entries()]
    .map(([muscle, sets]) => ({ muscle, sets }))
    .sort((a, b) => (b.sets - a.sets) || (a.muscle - b.muscle))
}

// ── Estimated-1RM progression (F: #101) ──────────────────────────────────────
export interface MuscleLoad {
  /** wger muscle id. */
  muscle: number
  /** Sets where this muscle was the PRIMARY mover. */
  direct: number
  /** Sets where it assisted. */
  indirect: number
  /** `direct + indirect / 2`, rounded to half a set. The figure graded. */
  load: number
}

/**
 * WEEKLY LOAD PER MUSCLE, COUNTING AN ASSIST AS HALF A SET.
 *
 * `weeklySetsPerMuscle` adds a whole set to **every** muscle a lift touches,
 * which is the right answer to "was this muscle involved" and the wrong one to
 * "did this muscle get its ten to twenty". Measured on the demo journal: 134
 * working sets in a week rendered as traps 96, lats 91, biceps 76 — nine of
 * twelve muscles permanently over a target of 20, in red, on the page's
 * signature card. The arithmetic was right and the card was useless (COD-330).
 *
 * A deadlift set is a hamstring set and half a trap set. That is the convention
 * the 10–20 landmark is stated in — direct sets count one, indirect count a
 * half — so the figure the card grades has to be counted the same way or the
 * comparison is two different currencies, which is the trap CLAUDE.md records
 * from the recovery ledger.
 *
 * **`muscleWorkFor` is the source**, because it already resolves the awkward
 * half: curated primary/secondary roles where they exist, and the older
 * keyword table as all-primary where they do not — "exactly as much as it
 * knows", which is also exactly what we want counted here. `unroled` reports
 * how much of the week came from that fallback, so the card can say how much
 * of its own figure is a guess rather than implying precision it does not have.
 *
 * `weeklySetsPerMuscle` is deliberately left alone: it has four other callers
 * and re-basing every muscle number the app has printed is COD-316's problem,
 * not this card's.
 */
export function weeklyMuscleLoad(data: JournalData, today = todayISO(), days = 7): {
  rows: MuscleLoad[]
  /** Working sets counted. */
  sets: number
  /** Of those, how many had no curated roles and were counted all-primary. */
  unroled: number
} {
  const inWindow = (date: string) => { const diff = dayDiff(date, today); return diff >= 0 && diff < days }
  const direct = new Map<number, number>()
  const indirect = new Map<number, number>()
  let sets = 0
  let unroled = 0

  const add = (exercise: string, n = 1) => {
    const work = muscleWorkFor(exercise)
    if (!work) return
    sets += n
    if (!muscleRolesFor(exercise)) unroled += n
    for (const id of work.primary) direct.set(id, (direct.get(id) ?? 0) + n)
    for (const id of work.secondary) indirect.set(id, (indirect.get(id) ?? 0) + n)
  }

  for (const w of data.workouts) {
    if (!inWindow(w.date)) continue
    const rows = w.setRows ?? []
    if (rows.length) {
      for (const r of rows) if (r.kind !== 'warmup' && r.exercise.trim()) add(r.exercise)
    } else {
      for (const line of w.sets) { const p = parseSet(line); if (p) add(p.exercise, p.sets) }
    }
  }

  const ids = new Set([...direct.keys(), ...indirect.keys()])
  const rows = [...ids]
    .map((muscle) => {
      const d = direct.get(muscle) ?? 0
      const i = indirect.get(muscle) ?? 0
      return { muscle, direct: d, indirect: i, load: Math.round((d + i / 2) * 2) / 2 }
    })
    .sort((a, b) => (b.load - a.load) || (a.muscle - b.muscle))

  return { rows, sets, unroled }
}

/**
 * Best estimated 1-rep max per day for an exercise (Epley over every logged
 * working set that day), ascending by date — a strength-trend line that credits
 * rep PRs, not just heaviest weight. Warm-ups are excluded; legacy `sets`
 * strings are parsed as a fallback. Returns `{ date: 'MM-DD', e1rm }[]`. Pure.
 */
export function e1rmProgression(data: JournalData, exercise: string): { date: string; e1rm: number }[] {
  const ex = exercise.trim().toLowerCase()
  if (!ex) return []
  const byDay = new Map<string, number>()
  for (const w of data.workouts) {
    let best = 0
    for (const r of w.setRows ?? []) {
      if (r.kind === 'warmup') continue
      if (r.exercise.trim().toLowerCase() !== ex) continue
      if ((r.weight ?? 0) > 0 && (r.reps ?? 0) > 0) best = Math.max(best, epley1RM(r.weight!, r.reps!))
    }
    if (!(w.setRows ?? []).length) {
      for (const line of w.sets) { const p = parseSet(line); if (p && p.exercise.toLowerCase() === ex) best = Math.max(best, epley1RM(p.weight, p.reps)) }
    }
    if (best > 0) byDay.set(w.date, Math.max(byDay.get(w.date) ?? 0, best))
  }
  return [...byDay.entries()]
    .sort(([a], [b]) => a.localeCompare(b)) // full date, not MM-DD (COD-704)
    .map(([date, e1rm]) => ({ date: date.slice(5), e1rm }))
}

// ── Training-day heatmap (F: #162) ───────────────────────────────────────────
export interface HeatCell {
  /** ISO day. */
  date: string
  /** Working-set volume trained that day (0 = rest day). */
  volume: number
  /** Quantised intensity 0–4 for a GitHub-style colour ramp (0 = no training). */
  level: 0 | 1 | 2 | 3 | 4
}


// ── Cardio PB badges with the date earned (F: #251) ──────────────────────────
export interface CardioBadge {
  key: 'longestKm' | 'mostMinutes' | 'mostCalories'
  label: string
  value: number
  /** ISO day the best was set, or null if no qualifying session exists. */
  date: string | null
}


// ── Big-three powerlifting total (F: #359) ───────────────────────────────────
export interface BigThreeLift {
  /** Canonical lift label (Squat / Bench / Deadlift). */
  lift: 'Squat' | 'Bench' | 'Deadlift'
  /** Heaviest matching PR weight, or 0 if never logged. */
  weight: number
  /** Date that PR was set, or null. */
  date: string | null
}

export interface BigThreeTotal {
  lifts: BigThreeLift[]
  /** Σ of the three best weights (lifts not yet logged count as 0). */
  total: number
  /** True once all three lifts have at least one logged set. */
  complete: boolean
}

/**
 * The classic powerlifting total: best squat + bench + deadlift. Matches each
 * lift against personalRecords() by keyword (so "Barbell Bench Press",
 * "Back Squat", "Conventional Deadlift" all map correctly), taking the heaviest
 * qualifying PR per lift. Missing lifts contribute 0 and carry a null date so the
 * UI can prompt the user to log them. `complete` is true only when all three
 * have a PR. Pure — derived from logged PRs.
 */
export function bigThreeTotal(data: JournalData): BigThreeTotal {
  const prs = personalRecords(data)
  const find = (match: (name: string) => boolean): { weight: number; date: string | null } => {
    let best = { weight: 0, date: null as string | null }
    for (const p of prs) {
      if (match(p.exercise.toLowerCase()) && p.weight > best.weight) best = { weight: p.weight, date: p.date }
    }
    return best
  }
  const squat = find((n) => n.includes('squat'))
  // Exclude Romanian/stiff-leg variants from the competition deadlift figure.
  const dead = find((n) => n.includes('deadlift') && !n.includes('romanian') && !n.includes('stiff'))
  const bench = find((n) => n.includes('bench'))
  const lifts: BigThreeLift[] = [
    { lift: 'Squat', weight: squat.weight, date: squat.date },
    { lift: 'Bench', weight: bench.weight, date: bench.date },
    { lift: 'Deadlift', weight: dead.weight, date: dead.date },
  ]
  return {
    lifts,
    total: Math.round((squat.weight + bench.weight + dead.weight) * 10) / 10,
    complete: lifts.every((l) => l.weight > 0),
  }
}

// ── Relative strength: PR ÷ bodyweight (F: #360) ─────────────────────────────
/** Common strength-standard bands by bodyweight multiple (barbell, rough). */
const STRENGTH_BANDS: { min: number; label: string }[] = [
  { min: 2, label: 'Elite' },
  { min: 1.5, label: 'Advanced' },
  { min: 1, label: 'Intermediate' },
  { min: 0.5, label: 'Novice' },
  { min: 0, label: 'Beginner' },
]

/** The strength-standard band for a bodyweight multiple. */
export function strengthBand(ratio: number): string {
  return (STRENGTH_BANDS.find((b) => ratio >= b.min) ?? STRENGTH_BANDS[STRENGTH_BANDS.length - 1]).label
}

export interface RelativeStrength {
  exercise: string
  weight: number
  /** Heaviest-PR weight ÷ latest logged bodyweight, rounded to 2dp. */
  ratio: number
  /** Strength-standard band label for that ratio. */
  band: string
}

/** Latest logged bodyweight (most recent BodyMetric with a weight), or null. */
export function latestBodyweight(data: JournalData): number | null {
  const rows = data.bodyMetrics.filter((b) => b.weight != null).sort((a, b) => (a.date < b.date ? 1 : -1))
  return rows[0]?.weight ?? null
}

/**
 * Strength-to-bodyweight ratios for every lift with a PR, using the most recent
 * logged bodyweight as the divisor. Each row carries the raw PR weight, the ratio
 * (PR ÷ bodyweight), and a coarse strength-standard band. Sorted by ratio desc so
 * the strongest relative lifts lead. Returns [] when no bodyweight is logged (the
 * ratio is undefined without it). Pure.
 */
export function relativeStrength(data: JournalData): RelativeStrength[] {
  const bw = latestBodyweight(data)
  if (!bw || bw <= 0) return []
  return personalRecords(data)
    .map((p) => {
      const ratio = Math.round((p.weight / bw) * 100) / 100
      return { exercise: p.exercise, weight: p.weight, ratio, band: strengthBand(ratio) }
    })
    .sort((a, b) => b.ratio - a.ratio)
}

// ── Neglected-muscle alert (F: #297) ─────────────────────────────────────────
export interface NeglectedMuscle {
  /** wger muscle id with no working sets in the window. */
  muscle: number
  /** Days since the muscle was last trained, or null if never. */
  daysSince: number | null
}

/**
 * Muscle groups that have received ZERO working sets in the last `days`, so the
 * UI can nudge balanced training. Only the muscles our keyword mapper actually
 * recognises across the exercise library are candidates (we can't flag what we
 * can't detect). `daysSince` is the gap to the most recent prior session that hit
 * the muscle (null if never trained at all). Sorted longest-neglected first, then
 * by muscle id. Reads structured rows, falling back to legacy strings. Pure.
 */
export function neglectedMuscles(data: JournalData, today = todayISO(), days = 10): NeglectedMuscle[] {
  // Every muscle id reachable from the known library is a candidate.
  const candidates = new Set<number>()
  for (const ex of EXERCISE_LIBRARY) for (const id of musclesForExercise(ex)) candidates.add(id)
  const inWindow = (date: string) => { const diff = dayDiff(date, today); return diff >= 0 && diff < days }
  const trainedInWindow = new Set<number>()
  const lastTrained = new Map<number, string>() // muscle → latest date ever trained
  for (const w of data.workouts) {
    const rows = w.setRows ?? []
    const exercises = rows.length
      ? rows.filter((r) => r.kind !== 'warmup' && r.exercise.trim()).map((r) => r.exercise)
      : w.sets.map((line) => parseSet(line)?.exercise).filter((e): e is string => !!e)
    for (const ex of exercises) {
      for (const id of musclesOfLogged(ex)) {
        if (inWindow(w.date)) trainedInWindow.add(id)
        const cur = lastTrained.get(id)
        if (!cur || w.date > cur) lastTrained.set(id, w.date)
      }
    }
  }
  return [...candidates]
    .filter((id) => !trainedInWindow.has(id))
    .map((id) => {
      const last = lastTrained.get(id)
      return { muscle: id, daysSince: last ? dayDiff(last, today) : null }
    })
    .sort((a, b) => {
      // never-trained (null) sort last? No — surface them as most neglected (first).
      const ad = a.daysSince ?? Infinity, bd = b.daysSince ?? Infinity
      return (bd - ad) || (a.muscle - b.muscle)
    })
}

// ── Stalled-lift detector (F: #479) ──────────────────────────────────────────
export interface StalledLift {
  exercise: string
  /** The ceiling the lift is stuck under — its best weight ever. */
  top: number
  /** Sessions logged **since** the last new top set. This is the stall length. */
  sessions: number
  /** Most recent session date for the lift. */
  lastDate: string
}

/**
 * Lifts that have not set a new top weight in their last `sessions` sessions.
 *
 * One definition does both jobs: walk `exerciseProgression` (best weight per
 * training day, ascending), find the last day that beat everything before it,
 * and count the days after it. That count **is** the stall length, and the lift
 * is stalled when it reaches `sessions`.
 *
 * It used to be two definitions that disagreed, which is why the card could say
 * "no new top set in the last 3+ sessions" beside a number that meant something
 * else. Flagging asked "is the latest day a new high over the trailing window",
 * so a lift that PR'd two days ago and held was called stalled; the number
 * beside it counted every trailing day *at or below* the current top, so the
 * session where the PR was actually set was counted as part of the plateau.
 * `60, 65, 65, 65` reported "4 sessions" stuck — including the one that went up.
 *
 * A lift needs more than `sessions` logged days to qualify: with exactly three
 * days and no improvement there is no earlier high to have stalled *from*, and
 * "you have never PR'd this lift" is a different sentence than the card says.
 *
 * Sorted by stall length desc then name. Pure — derived from logged progression.
 */
export function stalledLifts(data: JournalData, sessions = 3): StalledLift[] {
  // Distinct exercise names across structured rows + legacy strings.
  const names = new Set<string>()
  for (const w of data.workouts) {
    for (const r of w.setRows ?? []) if (r.exercise.trim()) names.add(r.exercise.trim())
    for (const line of w.sets) { const p = parseSet(line); if (p) names.add(p.exercise.trim()) }
  }
  const out: StalledLift[] = []
  for (const name of names) {
    const prog = exerciseProgression(data, name) // {date:'MM-DD', weight} ascending
    if (prog.length <= sessions) continue
    // The last day that beat every day before it. Day 0 counts as a high — the
    // first time you load a bar you have never lifted more.
    let lastHigh = 0
    let best = prog[0].weight
    for (let i = 1; i < prog.length; i++) {
      if (prog[i].weight > best) { best = prog[i].weight; lastHigh = i }
    }
    const since = prog.length - 1 - lastHigh
    if (since < sessions) continue
    out.push({ exercise: name, top: best, sessions: since, lastDate: prog[prog.length - 1].date })
  }
  return out.sort((a, b) => (b.sessions - a.sessions) || (a.exercise < b.exercise ? -1 : 1))
}

// ── Rep-PR tracking · best reps at each weight (F: #426) ─────────────────────
export interface RepPR {
  /** The load this record was set at (kg/lb, user's unit). */
  weight: number
  /** Most reps ever logged at that weight. */
  reps: number
  /** Date the rep record was first achieved. */
  date: string
}

/**
 * Rep records for one exercise: the most reps ever performed at each distinct
 * weight, so high-rep gains register even when the bar weight doesn't change.
 * Walks every working set (structured rows first, parsed legacy strings as a
 * fallback), keeping the best rep count per weight and the *earliest* date that
 * rep count was reached (a later equal effort doesn't reset the date). Warm-ups
 * are excluded. Sorted heaviest weight first. Pure — derived from logged sets.
 */
export function repPRs(data: JournalData, exercise: string): RepPR[] {
  const ex = exercise.trim().toLowerCase()
  if (!ex) return []
  const best = new Map<number, { reps: number; date: string }>()
  const consider = (weight: number, reps: number, date: string) => {
    if (!(weight > 0) || !(reps > 0)) return
    const cur = best.get(weight)
    if (!cur || reps > cur.reps || (reps === cur.reps && date < cur.date)) {
      best.set(weight, { reps, date })
    }
  }
  for (const w of [...data.workouts].sort((a, b) => (a.date < b.date ? -1 : 1))) {
    const rows = w.setRows ?? []
    if (rows.length) {
      for (const r of rows) {
        if (r.kind === 'warmup') continue
        if (r.exercise.trim().toLowerCase() !== ex) continue
        consider(r.weight ?? 0, r.reps ?? 0, w.date)
      }
    } else {
      for (const line of w.sets) {
        const p = parseSet(line)
        if (p && p.exercise.toLowerCase() === ex) consider(p.weight, p.reps, w.date)
      }
    }
  }
  return [...best.entries()]
    .map(([weight, v]) => ({ weight, reps: v.reps, date: v.date }))
    .sort((a, b) => b.weight - a.weight)
}

// ── Movement-category volume radar (F: #419) ─────────────────────────────────
export type MovementCategory = 'Push' | 'Pull' | 'Legs' | 'Core'

/** Which movement category an exercise's muscles fall into (push/pull/legs/core). */
const CATEGORY_MUSCLES: Record<MovementCategory, number[]> = {
  Push: [4, 2, 5], // chest, shoulders, triceps
  Pull: [12, 1, 9, 13], // lats, biceps, traps, forearms
  Legs: [10, 11, 8, 7, 15], // quads, hams, glutes, calves
  Core: [6, 14], // abs, obliques
}

export interface CategoryVolume {
  category: MovementCategory
  /** Working-set volume (Σ weight × reps) attributed to this category in the window. */
  volume: number
}

/**
 * Weekly working-set volume split across the four movement categories
 * (Push / Pull / Legs / Core) — a quadrant view for spotting imbalances, ideal
 * for a radar chart. Each set's volume is attributed to a category when any of
 * its trained muscles (via musclesForExercise) belongs to that category; a set
 * spanning two categories counts toward both (e.g. a deadlift hits Pull + Legs),
 * matching how lifters reason about movement balance. Always returns all four
 * categories in fixed order so the radar shape is stable. Warm-ups excluded.
 * Reads structured rows, falling back to parsed legacy strings. Pure.
 */
export function volumeByCategory(data: JournalData, today = todayISO(), days = 7): CategoryVolume[] {
  const inWindow = (date: string) => { const diff = dayDiff(date, today); return diff >= 0 && diff < days }
  const order: MovementCategory[] = ['Push', 'Pull', 'Legs', 'Core']
  const totals = new Map<MovementCategory, number>(order.map((c) => [c, 0]))
  const add = (exercise: string, vol: number) => {
    if (!(vol > 0)) return
    const muscles = musclesOfLogged(exercise)
    for (const cat of order) {
      if (CATEGORY_MUSCLES[cat].some((m) => muscles.includes(m))) {
        totals.set(cat, (totals.get(cat) ?? 0) + vol)
      }
    }
  }
  for (const w of data.workouts) {
    if (!inWindow(w.date)) continue
    const rows = w.setRows ?? []
    if (rows.length) {
      for (const r of rows) {
        if (r.kind === 'warmup' || !r.exercise.trim()) continue
        add(r.exercise, (r.weight ?? 0) * (r.reps ?? 0))
      }
    } else {
      for (const line of w.sets) { const p = parseSet(line); if (p) add(p.exercise, p.sets * p.weight * p.reps) }
    }
  }
  return order.map((category) => ({ category, volume: Math.round(totals.get(category) ?? 0) }))
}

// ── Muscle-recovery readiness map (F: #467) ──────────────────────────────────
export type RecoveryState = 'fresh' | 'recovering' | 'fatigued'

export interface MuscleRecovery {
  /** wger muscle id. */
  muscle: number
  /** Days since this muscle was last given a working set, or null if never. */
  daysSince: number | null
  /**
   * Readiness band: <1 day = fatigued (trained today/yesterday), 1 day = still
   * recovering, ≥2 days (or never) = fresh and ready to train.
   */
  state: RecoveryState
}

/** Readiness band for a recovery gap (days since last trained, null = never). */
export function recoveryState(daysSince: number | null): RecoveryState {
  if (daysSince == null) return 'fresh'
  if (daysSince < 1) return 'fatigued'
  if (daysSince < 2) return 'recovering'
  return 'fresh'
}

/**
 * Recovery readiness for every muscle the exercise library can detect: how many
 * days since each was last given a working set, plus a coarse readiness band
 * (fatigued / recovering / fresh). Lets the UI colour a body map by what's ready
 * to train again. Never-trained muscles read as `fresh` with a null gap (nothing
 * to recover from). Warm-ups don't count as a training stimulus. Sorted freshest
 * (longest rest) first, then muscle id. Reads structured rows, falling back to
 * parsed legacy strings. Pure — derived from logged sessions.
 */
export function muscleRecovery(data: JournalData, today = todayISO()): MuscleRecovery[] {
  const candidates = new Set<number>()
  for (const ex of EXERCISE_LIBRARY) for (const id of musclesForExercise(ex)) candidates.add(id)
  const lastTrained = new Map<number, string>()
  for (const w of data.workouts) {
    const rows = w.setRows ?? []
    const exercises = rows.length
      ? rows.filter((r) => r.kind !== 'warmup' && r.exercise.trim()).map((r) => r.exercise)
      : w.sets.map((line) => parseSet(line)?.exercise).filter((e): e is string => !!e)
    for (const ex of exercises) {
      for (const id of musclesOfLogged(ex)) {
        const cur = lastTrained.get(id)
        if (!cur || w.date > cur) lastTrained.set(id, w.date)
      }
    }
  }
  return [...candidates]
    .map((muscle) => {
      const last = lastTrained.get(muscle)
      const daysSince = last ? dayDiff(last, today) : null
      return { muscle, daysSince, state: recoveryState(daysSince) }
    })
    .sort((a, b) => {
      const ad = a.daysSince ?? Infinity, bd = b.daysSince ?? Infinity
      return (bd - ad) || (a.muscle - b.muscle)
    })
}

// ── Exercise frequency + train/rest ratio (F: #102 / #474) ───────────────────
export interface ExerciseFreq {
  exercise: string
  /** Number of distinct training days this exercise appeared in the window. */
  days: number
  /** Total working sets logged for it in the window. */
  sets: number
}

/**
 * How often each exercise was trained in the last `days`: distinct training days
 * it appeared on and its total working-set count. Surfaces your most- and
 * least-frequent movements so neglected staples are obvious. A day counts once
 * toward `days` no matter how many sets it held. Warm-ups excluded. Sorted by
 * day-count desc, then sets desc, then name. Reads structured rows, falling back
 * to parsed legacy strings. Pure.
 */
export function exerciseFrequency(data: JournalData, today = todayISO(), days = 28): ExerciseFreq[] {
  const inWindow = (date: string) => { const diff = dayDiff(date, today); return diff >= 0 && diff < days }
  // exercise → { days set, set count }
  const stat = new Map<string, { display: string; days: Set<string>; sets: number }>()
  const bump = (exercise: string, date: string) => {
    const name = exercise.trim()
    if (!name) return
    const key = name.toLowerCase()
    const cur = stat.get(key) ?? { display: name, days: new Set<string>(), sets: 0 }
    cur.days.add(date)
    cur.sets += 1
    stat.set(key, cur)
  }
  for (const w of data.workouts) {
    if (!inWindow(w.date)) continue
    const rows = w.setRows ?? []
    if (rows.length) {
      for (const r of rows) if (r.kind !== 'warmup' && r.exercise.trim()) bump(r.exercise, w.date)
    } else {
      for (const line of w.sets) { const p = parseSet(line); if (p) bump(p.exercise, w.date) }
    }
  }
  return [...stat.values()]
    .map((s) => ({ exercise: s.display, days: s.days.size, sets: s.sets }))
    .sort((a, b) => (b.days - a.days) || (b.sets - a.sets) || (a.exercise < b.exercise ? -1 : 1))
}

export interface TrainRestRatio {
  /** Distinct days with at least one workout in the window. */
  trainDays: number
  /** Days in the window with no workout logged. */
  restDays: number
  /** Length of the window in days. */
  window: number
  /** trainDays ÷ window as a 0–1 fraction (rounded 2dp). */
  ratio: number
}

/**
 * Train-day vs rest-day balance over the last `days`: how many distinct days had
 * a workout, how many were rest, and the training fraction. Useful for spotting
 * both under-training and a lack of recovery. Any workout (cardio, strength,
 * home) counts a day as trained; multiple sessions on one day still count once.
 * The window is inclusive of today. Pure — derived from workout dates.
 */
export function trainRestRatio(data: JournalData, today = todayISO(), days = 28): TrainRestRatio {
  const window = Math.max(1, days)
  const inWindow = (date: string) => { const diff = dayDiff(date, today); return diff >= 0 && diff < window }
  const trained = new Set<string>()
  for (const w of data.workouts) if (inWindow(w.date)) trained.add(w.date)
  const trainDays = trained.size
  return {
    trainDays,
    restDays: window - trainDays,
    window,
    ratio: Math.round((trainDays / window) * 100) / 100,
  }
}

