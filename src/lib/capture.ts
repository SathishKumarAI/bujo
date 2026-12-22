// One local, deterministic parser for every input mode (typed, tapped, spoken).
// Pure + framework-free so it's trivially unit-tested; the UI (CaptureBar) and,
// later, voice both funnel raw text through `parseCapture`. No network, no LLM.
//
// Pipeline: trim → run ordered matchers → first confident match wins → else a
// plain journal bullet (lossless fallback — input is never dropped). Add a new
// value type by adding a matcher; nothing else changes.

import type { ActivityKey } from '../domain/activities'
import { addDays } from './date'

export type CaptureKind = 'gym' | 'cardio' | 'metric' | 'habit' | 'food' | 'task' | 'bullet'

interface Base {
  raw: string
  /** 0..1 — how sure the matcher is. The UI shows the target + lets the user edit. */
  confidence: number
}

export interface GymCapture extends Base {
  kind: 'gym'
  exercise: string
  weight?: number
  reps?: number
  rpe?: number
  unit: 'kg' | 'lb'
}
export interface CardioCapture extends Base {
  kind: 'cardio'
  activity: ActivityKey
  /** Already canonical km — `matchCardio` converts a spoken "5 mi" on the way in. */
  distanceKm?: number
  durationMin?: number
}
export interface MetricCapture extends Base {
  kind: 'metric'
  mood?: number
  sleep?: number
  stress?: number
}
export interface HabitCapture extends Base {
  kind: 'habit'
  habit: string
  /** Count for count-habits; absent = a simple done toggle. */
  value?: number
}
export interface FoodCapture extends Base {
  kind: 'food'
  /** The library or custom food's full name, exactly as `ctx.foods` lists it. */
  food: string
  servings: number
}
/** A task with a day named in it: "call mom Friday". */
export interface TaskCapture extends Base {
  kind: 'task'
  text: string
  /** ISO day: the NEXT such weekday after `ctx.today`, never today itself. */
  date: string
}
export interface BulletCapture extends Base {
  kind: 'bullet'
}

export type CaptureResult =
  | GymCapture
  | CardioCapture
  | MetricCapture
  | HabitCapture
  | FoodCapture
  | TaskCapture
  | BulletCapture

export interface CaptureCtx {
  /** Known exercise names (library + recents) for name normalization. */
  exercises: string[]
  /** Known habit names, for the habit matcher. */
  habits: string[]
  /** Default weight unit; a kg/lb suffix in the text overrides it. */
  unit?: 'kg' | 'lb'
  /**
   * Clamp out-of-range metric values into the scale. **True by default, and
   * false for anything that is not a person watching their own typing.**
   *
   * The capture bar shows what it parsed and lets you edit it before you
   * submit, so clamping "mood 77" to 10 there is a helpful correction a human
   * immediately sees. Down a microphone there is no such loop: dictation
   * mis-hears numbers constantly ("seven" → "77"), and a clamp would turn a
   * mis-hear into a confident, in-range, fabricated perfect day that nothing
   * downstream can tell from a real one. The voice path passes `false` so the
   * value survives to the import validator, which rejects rather than clamps —
   * for exactly this reason. See `lib/ingest/validate.ts`.
   */
  clampValues?: boolean
  /** Known food names (library + custom), for "had poha". */
  foods?: string[]
  /** ISO today, for "call mom Friday". Without it a dated task stays a note. */
  today?: string
}

// ── helpers ──────────────────────────────────────────────────────────────────

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n))

const NUM_WORDS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16,
  seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50,
  sixty: 60, seventy: 70, eighty: 80, ninety: 90,
}

/**
 * Turn dictated phrasing into the compact grammar the matchers expect, so voice
 * input parses like typed input: number words → digits ("eighty five" → 85),
 * unit words → suffixes ("kilos" → kg), connectors → operators ("by" → x).
 * Used only for the structured matchers — the journal-bullet fallback keeps the
 * user's original words untouched.
 */
export function normalizeSpoken(text: string): string {
  const tokens = text.toLowerCase().split(/\s+/)
  const out: string[] = []
  for (let i = 0; i < tokens.length; i++) {
    const w = tokens[i].replace(/[.,!?]+$/, '')
    if (['kilos', 'kilo', 'kgs', 'kilogram', 'kilograms'].includes(w)) { out.push('kg'); continue }
    if (['pounds', 'pound', 'lbs'].includes(w)) { out.push('lb'); continue }
    if (w === 'by' || w === 'times') { out.push('x'); continue }
    if (w in NUM_WORDS) {
      let val = NUM_WORDS[w]
      const next = (tokens[i + 1] ?? '').replace(/[.,!?]+$/, '')
      // tens + ones: "eighty five" → 85
      if (val >= 20 && val % 10 === 0 && next in NUM_WORDS && NUM_WORDS[next] < 10) {
        val += NUM_WORDS[next]; i++
      }
      // "two hundred" → 200, "hundred" alone → 100
      if ((tokens[i + 1] ?? '').replace(/[.,!?]+$/, '') === 'hundred') { val *= 100; i++ }
      out.push(String(val))
      continue
    }
    if (w === 'hundred') { out.push('100'); continue }
    out.push(tokens[i])
  }
  return out.join(' ')
}

function titleCase(s: string): string {
  return s.trim().replace(/\b\w/g, (c) => c.toUpperCase())
}

/** Common gym shorthand → canonical names (extend freely). */
const EXERCISE_ALIASES: Record<string, string> = {
  bench: 'Bench Press',
  bp: 'Bench Press',
  ohp: 'Overhead Press',
  press: 'Overhead Press',
  squat: 'Squat',
  squats: 'Squat',
  dl: 'Deadlift',
  deadlift: 'Deadlift',
  rdl: 'Romanian Deadlift',
  row: 'Barbell Row',
  rows: 'Barbell Row',
  curl: 'Bicep Curl',
  curls: 'Bicep Curl',
  pullup: 'Pull-up',
  pullups: 'Pull-up',
  chinup: 'Chin-up',
}

/** Resolve a typed exercise name to a canonical one: alias → library → titlecase. */
export function normalizeExercise(name: string, library: string[]): string {
  const lc = name.toLowerCase().trim()
  if (!lc) return ''
  if (EXERCISE_ALIASES[lc]) return EXERCISE_ALIASES[lc]
  const exact = library.find((e) => e.toLowerCase() === lc)
  if (exact) return exact
  const starts = library.find((e) => e.toLowerCase().startsWith(lc))
  if (starts) return starts
  const includes = library.find((e) => lc.length >= 3 && e.toLowerCase().includes(lc))
  if (includes) return includes
  return titleCase(name)
}

function isKnownExercise(name: string, library: string[]): boolean {
  const lc = name.toLowerCase().trim()
  return !!EXERCISE_ALIASES[lc] || library.some((e) => e.toLowerCase() === lc || e.toLowerCase().startsWith(lc))
}

/** Bodyweight moves count reps, not load — so a bare `pullups 12` means 12 reps. */
function isBodyweight(name: string): boolean {
  const canon = (EXERCISE_ALIASES[name.toLowerCase().trim()] ?? name).toLowerCase()
  return /pull-?up|chin-?up|push-?up|dip|sit-?up|burpee|plank/.test(canon)
}

// ── matchers (return null when they don't apply) ─────────────────────────────

/**
 * `bench 80x5 @8`, `ohp 40kg x 8 rpe7`, `squat 100×5` (weight × reps), plus the
 * single-number forms `bench 80kg` (weight only) and `pullups 12` (reps only).
 * The bare forms are ambiguous with habit-count / metric lines, so they require
 * a KNOWN exercise name; the `weight×reps` form is unambiguous and always wins.
 */
function matchGym(text: string, ctx: CaptureCtx): GymCapture | null {
  const rpe = text.match(/(?:@|rpe\s*)(\d+(?:\.\d+)?)/i)
  const rpeVal = rpe ? clamp(Number(rpe[1]), 1, 10) : undefined

  // weight × reps — the canonical form.
  const m = text.match(/^(.+?)\s+(\d+(?:\.\d+)?)\s*(kg|lb|lbs)?\s*[x×]\s*(\d+)\b/i)
  if (m) {
    const name = m[1].trim()
    if (!name) return null
    const unitSuffix = m[3]?.toLowerCase()
    const unit: 'kg' | 'lb' = unitSuffix ? (unitSuffix.startsWith('lb') ? 'lb' : 'kg') : ctx.unit ?? 'kg'
    const known = isKnownExercise(name, ctx.exercises)
    return {
      kind: 'gym',
      raw: text,
      confidence: known ? 0.95 : 0.7,
      exercise: normalizeExercise(name, ctx.exercises),
      weight: Number(m[2]),
      reps: Number(m[4]),
      rpe: rpeVal,
      unit,
    }
  }

  // Single-number form: `<exercise> <number>[unit]`. Gate on a known exercise so
  // `water 6` (habit) / `mood 7` (metric) don't get swallowed.
  const s = text.match(/^(.+?)\s+(\d+(?:\.\d+)?)\s*(kg|lb|lbs)?\s*$/i)
  if (!s) return null
  const name = s[1].trim()
  if (!name || !isKnownExercise(name, ctx.exercises)) return null
  const num = Number(s[2])
  const unitSuffix = s[3]?.toLowerCase()
  // A bare number is weight (`bench 80`) for weighted lifts but reps for
  // bodyweight moves (`pullups 12`); an explicit weight unit is always weight.
  const isWeight = !!unitSuffix || !isBodyweight(name)
  const unit: 'kg' | 'lb' = unitSuffix ? (unitSuffix.startsWith('lb') ? 'lb' : 'kg') : ctx.unit ?? 'kg'
  return {
    kind: 'gym',
    raw: text,
    confidence: 0.8,
    exercise: normalizeExercise(name, ctx.exercises),
    weight: isWeight ? num : undefined,
    reps: isWeight ? undefined : num,
    rpe: rpeVal,
    unit,
  }
}

/** Spoken/typed verb → activity registry key. */
const CARDIO_WORDS: Record<string, ActivityKey> = {
  ran: 'run', run: 'run', running: 'run', jog: 'run', jogged: 'run',
  walk: 'walk', walked: 'walk', walking: 'walk',
  cycle: 'cycle', cycled: 'cycle', cycling: 'cycle', bike: 'cycle', biked: 'cycle',
  swim: 'swim', swam: 'swim', swimming: 'swim',
  row: 'row', rowed: 'row', rowing: 'row',
  hike: 'hike', hiked: 'hike', hiking: 'hike',
}

/** `ran 5k 28min`, `walk 30min`, `cycled 12km`. */
function matchCardio(text: string): CardioCapture | null {
  const lc = text.toLowerCase()
  const word = Object.keys(CARDIO_WORDS).find((w) => new RegExp(`\\b${w}\\b`).test(lc))
  if (!word) return null
  const dist = lc.match(/(\d+(?:\.\d+)?)\s*(k|km|mi|mile|miles)\b/)
  let distanceKm: number | undefined
  if (dist) {
    const v = Number(dist[1])
    distanceKm = /^mi/.test(dist[2]) ? Math.round(v * 1.609 * 100) / 100 : v
  }
  const hrs = lc.match(/(\d+(?:\.\d+)?)\s*(h|hr|hour|hours)\b/)
  const mins = lc.match(/(\d+)\s*(m|min|mins|minute|minutes)\b/)
  let durationMin: number | undefined
  if (hrs || mins) durationMin = (hrs ? Number(hrs[1]) * 60 : 0) + (mins ? Number(mins[1]) : 0)
  return {
    kind: 'cardio',
    raw: text,
    confidence: distanceKm != null || durationMin != null ? 0.85 : 0.6,
    activity: CARDIO_WORDS[word],
    distanceKm,
    durationMin,
  }
}

/** `mood 7`, `slept 8h`, `sleep 7`, `stress 3` — one or more in a line. */
function matchMetric(text: string, clampValues = true): MetricCapture | null {
  const lc = text.toLowerCase()
  const mood = lc.match(/\bmood\s*(\d+(?:\.\d+)?)/)
  const sleep = lc.match(/\b(?:slept|sleep)\s*(\d+(?:\.\d+)?)\s*h?\b/)
  const stress = lc.match(/\bstress\s*(\d+(?:\.\d+)?)/)
  if (!mood && !sleep && !stress) return null
  const keep = (n: number, lo: number, hi: number) => (clampValues ? clamp(n, lo, hi) : n)
  return {
    kind: 'metric',
    raw: text,
    confidence: 0.85,
    mood: mood ? keep(Number(mood[1]), 0, 10) : undefined,
    sleep: sleep ? keep(Number(sleep[1]), 0, 24) : undefined,
    stress: stress ? keep(Number(stress[1]), 0, 10) : undefined,
  }
}

/** Text matches a known habit name, with an optional trailing count (`water 6`). */
function matchHabit(text: string, habits: string[]): HabitCapture | null {
  if (!habits.length) return null
  const countM = text.match(/^(.*?)\s+(\d+)\s*$/)
  const namePart = (countM ? countM[1] : text).toLowerCase().trim()
  if (!namePart) return null
  // Require an EXACT (case-insensitive) habit-name match. A prefix match would
  // toggle the wrong habit on submit ("med" → "Meditate"); autocomplete handles
  // partial typing in the UI. "water plants" stays a task, not the Water habit.
  const habit = habits.find((h) => h.toLowerCase() === namePart)
  if (!habit) return null
  return {
    kind: 'habit',
    raw: text,
    confidence: 0.7,
    habit,
    value: countM ? Number(countM[2]) : undefined,
  }
}

/** "had poha", "ate 2 idli": a known food, by its short name or its full one. */
function matchFood(text: string, foods: string[] = []): FoodCapture | null {
  const m = /^(?:had|ate|eat|eating)\s+(?:(\d+)\s+|an?\s+|some\s+)?(.+)$/i.exec(text)
  if (!m || !foods.length) return null
  const want = m[2].trim().toLowerCase()
  const short = (n: string) => n.replace(/\s+\(.*$/, '').replace(/\s+\/\s.*$/, '').trim().toLowerCase()
  const food = foods.find((f) => short(f) === want) ?? foods.find((f) => f.toLowerCase() === want)
  if (!food) return null
  return { kind: 'food', raw: text, confidence: 0.85, food, servings: m[1] ? Number(m[1]) : 1 }
}

const WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']

/** "call mom Friday", "t pay rent tomorrow": a task for that day. */
function matchDatedTask(text: string, today?: string): TaskCapture | null {
  if (!today) return null
  const m = /^(?:t\s+)?(.*\S)\s+(?:on\s+)?(today|tomorrow|(sun|mon|tue|wed|thu|fri|sat)[a-z]*)$/i.exec(text)
  if (!m) return null
  const word = m[2].toLowerCase()
  let date: string
  if (word === 'today') date = today
  else if (word === 'tomorrow') date = addDays(today, 1)
  else {
    const want = WEEKDAYS.indexOf(m[3].toLowerCase())
    const now = new Date(today + 'T00:00').getDay()
    date = addDays(today, ((want - now + 7) % 7) || 7)
  }
  return { kind: 'task', raw: text, confidence: 0.7, text: m[1], date }
}

/**
 * Why this parse must not be saved, or null when it may. Only ever set when
 * `clampValues` is false: a clamped value is already in range.
 */
export function captureProblem(r: CaptureResult): string | null {
  if (r.kind !== 'metric') return null
  if (r.mood != null && (r.mood < 0 || r.mood > 10)) return 'Mood goes from 0 to 10'
  if (r.stress != null && (r.stress < 0 || r.stress > 10)) return 'Stress goes from 0 to 10'
  if (r.sleep != null && (r.sleep < 0 || r.sleep > 24)) return 'Sleep goes from 0 to 24 hours'
  return null
}

/** Always matches — lossless fallback. Explicit bullet signifiers raise confidence. */
function matchBullet(text: string): BulletCapture {
  const explicit = /^(?:[ten]|[*!^])\s+/i.test(text)
  return { kind: 'bullet', raw: text, confidence: explicit ? 0.5 : 0.3 }
}

// ── entry point ──────────────────────────────────────────────────────────────

/**
 * Parse one line of free input into a routed, editable result.
 *
 * Structured matchers run against a spoken-normalized copy (so dictation parses
 * like typed shorthand); the bullet fallback keeps the user's original words.
 */
export function parseCapture(input: string, ctx: CaptureCtx): CaptureResult {
  const text = input.trim()
  if (!text) return { kind: 'bullet', raw: '', confidence: 0 }
  const norm = normalizeSpoken(text)
  return (
    matchGym(norm, ctx) ??
    matchCardio(norm) ??
    matchMetric(norm, ctx.clampValues ?? true) ??
    matchHabit(norm, ctx.habits) ??
    matchFood(text, ctx.foods) ??
    matchDatedTask(text, ctx.today) ??
    matchBullet(text)
  )
}
