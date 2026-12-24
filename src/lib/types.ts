// ── Core domain types for the bullet journal ────────────────────────────────

import type { ActivityKey } from '../domain/activities'

/** Ryder Carroll rapid-logging bullet kinds. */
export type BulletType = 'task' | 'event' | 'note'

/** Lifecycle of a task bullet (events/notes stay "open"). */
export type EntryStatus =
  | 'open' // ·  task not yet done
  | 'started' // /  task begun, not finished: still open for overdue and migration
  | 'done' // ✕  completed
  | 'migrated' // >  moved forward (to a future month/day)
  | 'scheduled' // <  moved into the Future Log
  | 'dropped' // ~  irrelevant, struck through

/** A single rapid-log entry. */
export interface Entry {
  id: string
  /** ISO day the entry lives on, e.g. "2026-06-10". Empty for collection-only entries. */
  date: string
  type: BulletType
  text: string
  status: EntryStatus
  important: boolean // ! signifier
  memory: boolean // ▲ quick-memory signifier
  tags: string[] // parsed #tags
  /** Optional collection id this entry belongs to (custom pages, future log). */
  collection?: string
  /** If migrated/threaded, the id of the entry this one came from. */
  originId?: string
  /** If generated from a recurrence rule, that rule's id. */
  recurringId?: string
  createdAt: string
}

/** A recurring task/event rule that auto-populates each day it applies. */
export interface Recurrence {
  id: string
  text: string
  type: BulletType
  important: boolean
  freq: 'daily' | 'weekly'
  /** For weekly: 0=Sun … 6=Sat. */
  weekdays: number[]
  startedOn: string
  /** Last ISO day we materialised entries up to (avoids duplicates). */
  lastGenerated?: string
}

export type HabitCategory = 'stimulant' | 'food' | 'movement' | 'wellness' | 'custom'
/**
 * Every category, in the order the tracker groups them. Beside the union
 * deliberately: the two have to agree, and they were previously written out a
 * third and a fourth time — `CATEGORIES` in `views/Trackers.tsx` and
 * `CATEGORY_ORDER` in `components/ActivityLayout.tsx`, identical and with
 * nothing keeping them so. Same shape as the palette that lived in two files
 * and drifted (see CLAUDE.md). Adding a category means editing this line and
 * the one above it, and the compiler checks you did both.
 */
export const HABIT_CATEGORIES: HabitCategory[] = ['stimulant', 'food', 'movement', 'wellness', 'custom']
/** The name a person reads for each stored code. The code stays the stored value. */
export const HABIT_CATEGORY_LABEL: Record<HabitCategory, string> = {
  stimulant: 'Stimulants', food: 'Food', movement: 'Movement', wellness: 'Wellness', custom: 'Other',
}
/** check = a yes/no dot; count = a number toward a daily target. */
/**
 * How a day's value is recorded and judged.
 *
 * `limit` is the only one that reads its target as a CEILING — "at most 2 cups"
 * rather than "at least 8 glasses" — and the only one for which an unrecorded
 * day is not a silent success. See `habitDoneOn`.
 *
 * Distinct from `Habit.avoid`, which is binary abstinence (a logged day is a
 * slip); a limit habit is a quantity you are allowed some of.
 */
export type HabitType = 'check' | 'count' | 'timer' | 'rating' | 'limit'

/** A trackable habit / stimulant / food shown in the dot-grid. */
export interface Habit {
  id: string
  name: string
  /** Grouping shown as a section header in the tracker. */
  category: HabitCategory
  color: string // Catppuccin token name, e.g. "mauve"
  /** ISO day tracking began; days before this render as blank, not "missed". */
  startedOn: string
  // ── customisation (all optional, additive) ──
  type?: HabitType // default 'check'
  /** Daily goal for count/timer habits (e.g. 8 glasses). For `type: 'limit'`
   *  this is the CEILING instead — the most you may have and still win the day. */
  target?: number
  /** Minimum "showed up" threshold for count/timer habits (< target). A day that
   *  meets the floor but not the target reads as "met floor", a partial win. */
  floor?: number
  unit?: string // e.g. "glasses", "min"
  /** Weekdays the habit is scheduled (0=Sun…6=Sat). Empty/undefined = every day. */
  activeDays?: number[]
  /**
   * Repeat every N days, counted from `startedOn` (2 = every other day).
   * Set, it replaces the weekday rule: an interval does not land on fixed
   * weekdays. Loop and Streaks offer it; App Store reviews ask for it.
   */
  everyDays?: number
  archived?: boolean
  order?: number // manual sort within a category
  /** Target completions per week (shows a weekly-goal meter when set). */
  weeklyGoal?: number
  /**
   * "Never miss twice": one missed scheduled day does not break the streak;
   * two in a row do. The forgiven day does not count toward the streak.
   * Streaks' 2-Day Rule; Finch's reviews name a reset long streak as the pain
   * point. Opt-in per habit, so no existing streak changes meaning silently.
   */
  grace?: boolean
  /** Optional emoji shown beside the habit name. */
  emoji?: string
  /**
   * Polarity. When true this is a habit to QUIT/avoid (alcohol, smoking,
   * doomscrolling): logging a day = a slip (bad), success = staying clean, and
   * the streak counts clean days. Default/undefined = a normal "build" habit.
   */
  avoid?: boolean
  /** Part of day this habit belongs to (Habitify-style). Default = anytime. */
  timeOfDay?: 'morning' | 'afternoon' | 'evening' | 'anytime'
  /** Habit-stacking cue / implementation intention, e.g. "After morning coffee". */
  cue?: string
  /**
   * Where an entry elsewhere fills this habit. A stable key, never the name:
   * 'exercise' (any logged workout), 'reading' (a page update),
   * 'recurrence:<id>' (a daily task done) or 'challenge:<id>:<rule index>'.
   * Read at display time by `lib/habitLink.ts`; nothing is copied into the log.
   */
  link?: string
  /** Switch the link off for this habit. The key stays so it can come back. */
  linkOff?: boolean
  /** First ISO day the link counts. Earlier days stay as they were, until the person asks. */
  linkFrom?: string
}

/**
 * WHY A MOOD MOVED · the conditions a person can tick on the day's check-in.
 *
 * Nine, chosen to be the things that actually show up in a journal rather than
 * a clinical taxonomy: three physical/relational drags (`slept-badly`,
 * `illness`, `lonely`), three social or financial (`argument`, `money`,
 * `no-plans`), one work (`work-stress`), and **two that push a day up**
 * (`good-news`, `exercised`). The upward ones matter as much as the downward:
 * a list of only bad reasons produces a chart in which every bar points the
 * same way and nothing can be compared against anything.
 *
 * The list is closed so the days are countable; `moodReasonNote` is the escape
 * hatch so a closed list never blocks a real answer. The ordered list and the
 * labels live in `lib/moodPatterns.ts` — the union is here because
 * `DailyMetric` must not import from a module that reads it.
 */
export type MoodReason =
  | 'slept-badly'
  | 'argument'
  | 'work-stress'
  | 'money'
  | 'illness'
  | 'good-news'
  | 'lonely'
  | 'exercised'
  | 'no-plans'

/** Per-day 0–10 wellbeing metrics for the line chart. */
/** One food as it was logged, so it can be taken back off. */
export interface LoggedFood {
  id: string
  name: string
  /** Total for the servings below — not per serving. */
  kcal: number
  protein: number
  carbs: number
  fat: number
  /**
   * How many servings this row is.
   *
   * Asked for as "let's say I had a lot of rice today, so I want to edit, add
   * more rice on top of it". Before this the only way to log a second helping
   * was a second row, so a day of rice read as four identical lines and the
   * review's "what it was made of" counted four foods instead of one food four
   * times.
   *
   * The macro fields stay the TOTAL rather than the per-serving amount, because
   * every reader on the page adds them up and a reader that had to multiply
   * would be a second place to get the multiplication wrong. Optional and
   * absent means one — a row logged before this existed is one serving, which
   * is exactly what it was.
   */
  servings?: number
}

export interface DailyMetric {
  date: string // ISO day, primary key
  mood?: number // 0 bad … 10 great
  /**
   * What the person says moved the mood that day. Several can be true at once
   * — a bad night AND a deadline — so it is a set, not one choice.
   *
   * **Optional, additive, no migration**, the same discipline as
   * `Relapse.count`: absent means "not asked", which is every day written
   * before this field existed and every day someone rates a mood without
   * ticking anything. Nothing reads it as a default — `moodReasonImpact`
   * counts a day into a reason's average only when that reason is present, so
   * an untagged day is excluded from every reason rather than silently
   * becoming evidence that no reason applied.
   *
   * It lives on the metric rather than in a new record because the mood it
   * explains is a field of `DailyMetric` and the day is already the key: a
   * parallel `MoodContext` row would be a second write path for the same day
   * and a reconciliation question nobody wants ("a reason logged but no mood —
   * so what moved?").
   */
  moodReasons?: MoodReason[]
  /** Free text for a reason the nine do not cover. Never parsed, only read. */
  moodReasonNote?: string
  /**
   * What was actually eaten, in the order it was logged.
   *
   * Before this existed, tapping a food chip folded its macros into
   * `calories`/`protein`/`carbs`/`fat` and **threw the food away**. The totals
   * were the only record, which made a mis-tap unfixable in principle rather
   * than merely unsupported: you cannot remove the samosa when no samosa was
   * ever stored, only four numbers it contributed to. Reported as "how can I
   * undo the food I logged if I mis-clicked?" — and the honest answer was that
   * the app could not, at any price, without this field.
   *
   * **Optional and additive.** Absent means "logged before this existed, or
   * typed straight into the totals", and the totals stay authoritative so every
   * chart, every export and every hand-entered day is unaffected. This is a
   * receipt for the chip path, not a replacement for the numbers.
   */
  foodLog?: LoggedFood[]
  stress?: number // 0 low … 10 high
  sleep?: number // hours, 0–10+
  energy?: number // 0 drained … 10 energized (Bearable-style)
  /** Intermittent-fast break marker: 'food' (●) or 'drink' (○) or undefined. */
  fastBreak?: 'food' | 'drink'
  /** Auto-logged weather snapshot for the day (opt-in). */
  weather?: Weather
  /**
   * Device-measured, and **written by no UI in this app** — they arrive only
   * through an import (`lib/ingest/`). That is why the ingest planner updates
   * them without asking: a conflict needs a human value to defend, and nobody
   * can type these.
   */
  steps?: number
  restingHR?: number // bpm
  activeKcal?: number // active energy, kcal
  // Nutrition diary (wger-style, lightweight).
  calories?: number
  protein?: number // grams
  carbs?: number // grams
  fat?: number // grams
}

/** A day's weather snapshot (from open-meteo, opt-in). */
export interface Weather {
  tempC: number
  code: number // WMO weather code
  label: string // human label, e.g. "Partly cloudy"
  icon: string // emoji
}

/** A logged workout / fitness session. */
/** One structured strength set (Lyfta-style logging). */
export interface WorkoutSet {
  exercise: string
  weight?: number
  reps?: number
  /** Perceived exertion 1–10. */
  rpe?: number
  /** warmup · working (default) · drop set. */
  kind?: 'warmup' | 'working' | 'drop'
  /**
   * Seconds rested AFTER this set.
   *
   * Written by the logger from `lib/rest.ts`'s `restFor`, so a session carries
   * the rest it was actually run with rather than only its sets — which is what
   * makes "how long does this session take" answerable from history rather
   * than from an assumption. Optional and never backfilled: a session logged
   * before this existed rested for an unknown time, and a guessed 90 would be
   * a number nobody measured.
   */
  restSec?: number
}

/** An intermittent-fasting window: when eating stopped → when it resumed. */
export interface Fast {
  id: string
  /** ISO datetime the fast began (last food). */
  start: string
  /** ISO datetime the fast ended (first food). */
  end: string
}

export interface Workout {
  id: string
  date: string // ISO day
  /**
   * A key from the activity registry (`domain/activities.ts`) — never a
   * free-form label. Mode is *derived* from this via `modeOf()` and is
   * deliberately not a field: a stored mode could contradict its own activity.
   *
   * Legacy journals hold free-form strings ("Run", "Home", "Push day"); they
   * are normalised once in `migrate()`, which is the only tolerant reader.
   */
  activity: ActivityKey
  /**
   * Sub-activity — which kind of this activity it was. "Intervals" for a run,
   * "Tabata" for HIIT, "Upper body" for a home workout.
   *
   * A plain string, not a union of the presets in `ACTIVITY_KINDS`. The presets
   * are what the form offers; the field is what the journal holds, and pinning
   * the type to today's list would make tomorrow's list a migration and make
   * any hand-edited or imported value unrepresentable.
   *
   * Optional and never backfilled. A session logged before this existed has no
   * kind, and guessing one from its duration would invent a training day that
   * never happened — the same reason `strength` is the catch-all split rather
   * than a guessed push/pull/legs.
   */
  subActivity?: string
  /**
   * Training-split tag for gym sessions. Push/pull/legs are also activity keys
   * now; this stays because the strength analytics group by upper/lower/full
   * too, which the registry does not name as separate activities.
   *
   * Not merged into `kind` above: `split` is a closed set the strength
   * analytics group by, `kind` is free text the form suggests. Collapsing them
   * would make every split a string the analytics have to re-parse.
   */
  split?: Split
  durationMin?: number
  /** Canonical kilometres. Convert at the form boundary with `lib/units.ts`. */
  distanceKm?: number
  /**
   * Provenance key for an imported row: `"<source code>:<instant or day>"`,
   * e.g. `ah:2026-09-01T07:12:00-05:00`. Present only on imported workouts.
   *
   * Its only job is to make a re-import of the same export update this row
   * instead of appending a second one — appending twice is the one failure an
   * append collection cannot dedupe its way out of. See `lib/ingest/envelope.ts`.
   */
  src?: string
  /**
   * Signature of the provider fields (activity, duration, distance, calories,
   * RPE, sets, notes) as the importer last left them. Present only on imported
   * workouts. If the row no longer matches it, the person edited the row and a
   * later fetch keeps their value. Absent (rows saved before this existed) means
   * "not edited". See `workoutSig` in `lib/ingest/plan.ts`.
   */
  srcSig?: string
  /** Strength sets: each is "exercise xReps @ weight". Free-form lines (legacy + display). */
  sets: string[]
  /** Structured strength sets (preferred for analytics; `sets` kept for back-compat). */
  setRows?: WorkoutSet[]
  calories?: number
  /** Perceived exertion 1–10 (RPE). */
  rpe?: number
  notes: string
}

/** Push/Pull/Legs (and friends) training split categories. */
export type Split = 'push' | 'pull' | 'legs' | 'upper' | 'lower' | 'full' | 'other'

/** A saved, reusable workout routine (GRIT-style), tagged by PPL split. */
export interface Routine {
  id: string
  name: string
  split: Split
  exercises: string[] // exercise names, in order
}

/** A body-metrics snapshot: weight + free-form measurements. */
export interface BodyMetric {
  date: string // ISO day, primary key
  weight?: number // kg or lb (user's unit)
  bodyFat?: number // %
  measurements: Record<string, number> // e.g. { chest: 100, waist: 80, arms: 38 }
}

/** Neutral cycle / basal-temperature point. */
export interface CyclePoint {
  date: string
  temp?: number // °F or °C, user's choice
  note?: string
  flags: string[] // free tags e.g. "period", "spotting"
  /**
   * Sex drive that day, 1 (none) to 5 (high). Optional and additive: every
   * journal written before this existed stays valid, and an unrated day must
   * stay distinguishable from a day rated 1 — `driveByPhase` averages only the
   * days that carry a number and returns `null` for a phase with none, which is
   * the `count ? sum / count : 0` trap this app has already shipped twice.
   */
  drive?: number

  // ── Stage 3: the optional half ──────────────────────────────────────────
  //
  // Every field below is optional and nullable, and absent means NOT LOGGED —
  // never "no". That distinction is the whole reason they are optional rather
  // than defaulted: a day with no mucus recorded is not a dry day, and a cycle
  // where nobody took an LH test is not a cycle of negative tests. Anything
  // that averages or counts these must skip absent days rather than treat them
  // as a zero, which is the `count ? sum / count : 0` trap this file's `drive`
  // note already records.

  /** How heavy the bleeding is. Only meaningful on a day flagged `period`. */
  flow?: 'light' | 'medium' | 'heavy' | 'very-heavy'
  /** Cervical mucus, dry through egg-white. The most fertile sign is egg-white. */
  mucus?: 'dry' | 'sticky' | 'creamy' | 'watery' | 'egg-white'
  /** Ovulation-test result. `not-taken` is stored only when explicitly chosen. */
  lh?: 'not-taken' | 'negative' | 'positive' | 'peak'
  intimacy?: 'none' | 'protected' | 'unprotected'
  /** 1 (low) to 5 (high). Unrated stays undefined — see `drive`. */
  mood?: number
  /** 1 (drained) to 5 (energised). */
  energy?: number
  moodTags?: string[]
  cravings?: string[]
  symptoms?: string[]
  /**
   * The reading is unreliable — illness, fever, alcohol, travel, a short night,
   * or taken much later than usual. Excluded from ovulation detection, which is
   * the only reason it exists: one bad reading in the wrong place invents or
   * erases a temperature shift.
   */
  tempDisturbed?: boolean
  /**
   * "Fine" was the answer to "How do you feel?". Absent means not answered,
   * never "not fine". Pressing it clears the other feelings (`lib/cycleDay.ts`).
   */
  fine?: boolean
  /**
   * "What helped?" on a day with a pain: `heat`, `rest`, `walk`, `medicine` or
   * `nothing`. A record of what the person wrote, never a suggestion.
   */
  helped?: string[]
  /**
   * "How many pads or tampons today?", asked on a Heavy day only. A count the
   * person wrote, printed per cycle for a doctor. Absent means not counted.
   * Kept when the answer later changes from Heavy: a change never deletes it.
   */
  pads?: number
}

/** Where a book sits on the reading shelf. */
export type BookStatus = 'want' | 'reading' | 'finished'

/**
 * A book on the reading log. The shelf has three columns — want-to-read,
 * currently-reading (with a page-progress bar), and finished (with a rating).
 * Classic bullet-journal "reading list", but trackable.
 */
export interface Book {
  id: string
  title: string
  author?: string
  status: BookStatus
  /** Total pages, if known — drives the progress bar while reading. */
  totalPages?: number
  /** Pages read so far (current-reading progress). */
  currentPage?: number
  /** ISO day `currentPage` last changed. Fills a habit linked to 'reading'. */
  pageOn?: string
  /** 1–5 star rating, set when finished. */
  rating?: number
  /** ISO day reading started (status → reading). */
  startedOn?: string
  /** ISO day finished (status → finished); powers the "books this year" stat. */
  finishedOn?: string
  /** Short review / notes. */
  notes?: string
  /** Optional link — buy page, author site, summary, etc. */
  link?: string
  /** Dated reflections: what you learned from the book that day. */
  learnings?: { date: string; text: string }[]
  /** Catppuccin token for the spine colour. */
  color?: string
  createdAt: string
}

/** A saved online link to read later (article, summary, book page). */
export interface ReadLink {
  id: string
  url: string
  title?: string
  note?: string
  done?: boolean
  createdAt: string
}

/** A user-defined goal not derived from another view (e.g. "Save $500"). */
export interface CustomGoal {
  id: string
  label: string
  target: number
  value: number
  unit?: string
  color?: string // Catppuccin token
  /** Optional deadline (ISO day) — drives a "X/day needed" pace + ahead/behind
   *  indicator (#95/#261). Undefined = no deadline, no pace shown. */
  due?: string
  createdAt: string
}

/** A mindset principle the user is actively working on, with a personal note. */
export interface MindsetFocus {
  id: string
  /** Id into MINDSET_LIBRARY. */
  principleId: string
  /** The user's own reminder / how they'll apply it. */
  note?: string
  createdAt: string
}

/** One gratitude line per day. */
export interface Gratitude {
  date: string
  text: string
}

/** One-line daily memory, optionally illustrated with a photo. */
export interface Memory {
  date: string
  text: string
  photo?: string // downscaled JPEG data-URL
}

/** A physique / progress photo, tagged by date (for week-to-week comparison). */
export interface ProgressPhoto {
  id: string
  date: string // ISO day
  photo: string // downscaled JPEG data-URL
  note?: string
  weight?: number // optional body weight at capture (user's unit)
}

/**
 * A friend/contact in the Friends collection. All fields are manual except the
 * optional GitHub enrichment, which the user opts into per-contact by entering a
 * username — we then store the PUBLIC profile fields from GitHub's official API.
 */
export interface Friend {
  id: string
  name: string
  birthday?: string // ISO "MM-DD" or "YYYY-MM-DD"
  notes?: string
  links?: string[] // public URLs the user pastes
  github?: string // username (opt-in enrichment)
  avatar?: string // github avatar_url
  bio?: string // github bio
  company?: string // github company
  createdAt: string
}

export interface Birthday {
  id: string
  name: string
  month: number // 1–12
  day: number // 1–31
}

/** Per-month metadata: location (for travelers), goals, photo caption. */
export interface MonthlyMeta {
  ym: string // "2026-06"
  location: string
  goals: string
  photoCaption: string
  photo?: string // "photo of the month" — downscaled JPEG data-URL
}

/** A named free-form collection page (book list, project, packing list…). */
export interface Collection {
  id: string
  name: string
  icon: string // emoji
  createdAt: string
}

export type ThemeName = 'mocha' | 'latte' | 'neon' | 'vscode' | 'dawn' | 'clay' | 'claydark' | 'cadence' | 'system'
export type TempUnit = 'F' | 'C'
export type WeightUnit = 'kg' | 'lb'
export type DistanceUnit = 'km' | 'mi'
export type Gender = 'female' | 'male' | 'nonbinary' | 'prefer-not'

/** A relapse event for the abstinence / NoFap streak journal. */
export interface Relapse {
  id: string
  date: string // ISO day
  trigger: string // what led to it (optional)
  note: string // reflection
  /**
   * How many times it happened that day — 10 cigarettes, 2 relapses. Absent
   * means "once, unquantified": that is every row written before this field
   * existed, and every row the reset form still writes.
   *
   * **Why the quantity lives here and not on a new `LapseDay` type.** A day on
   * which the thing happened is already a `Relapse` in this model — it carries
   * the date, the trigger and the reflection, `startedOn` is set from it, and
   * `relapseWeekdayPattern` already de-duplicates by date because one day *is*
   * one event. A parallel day-log would be a second record of the same fact,
   * a second write path, and a reconciliation question nobody wants to answer
   * ("ten cigarettes logged but no reset — is the streak alive?").
   *
   * The invariant that makes it work: **one relapse row per streak per day.**
   * Ten cigarettes is one lapse day of quantity ten, not ten streak resets, so
   * `logLapseDay` increments this number on the existing row instead of pushing
   * another — the streak resets once, on the first tap of the day. `count` is
   * therefore occurrences, and the row is the day.
   *
   * No migration: `count ?? 1` reads every journal already written.
   */
  count?: number
}

/** A resisted-urge win — logged with when and (optionally) what it was. */
export interface UrgeWin {
  id: string
  date: string // ISO day
  /** ISO timestamp it was logged (for time-of-day patterns). */
  at?: string
  /** What the urge was / what triggered it (optional). */
  trigger?: string
  note?: string
  /** Self-rated intensity of the urge, 1 (faint) … 5 (overwhelming). */
  intensity?: 1 | 2 | 3 | 4 | 5
  /** Which coping technique was used to surf it. */
  technique?: 'surf' | 'delay' | 'halt' | 'reach-out'
  /** HALT self-check: which unmet needs accompanied the urge (Hungry/Angry/
   *  Lonely/Tired). Surfacing these reveals the real driver behind cravings. */
  halt?: ('hungry' | 'angry' | 'lonely' | 'tired')[]
  /**
   * WHICH addiction this urge was for — the field whose absence made every
   * per-addiction question unanswerable.
   *
   * Without it, "I resisted porn" and "I resisted a cigarette" are the same
   * record distinguished only by free text, so the page could count urges in
   * total and never tell you whether YOUR PORN streak is going well. It is also
   * the root of COD-251: joining urges to addictions by NAME failed because
   * `ADDICTION_PRESETS` says "Nicotine" and `URGE_PRESETS` said "Smoking".
   *
   * Optional and additive. An urge logged before this existed has no id and is
   * counted in the totals but not attributed — `unattributed` in the ledger
   * says how many, rather than silently dropping them.
   */
  addictionId?: string
  /**
   * WHAT KIND OF LONELY — asked only when `halt` includes `lonely`.
   *
   * The split is not decoration: each kind points at a DIFFERENT action, and
   * that is the only reason to ask. "Arrange company" is good advice for
   * `alone` and actively wrong for `unseen`, where there were already people
   * in the room. An app that treats all loneliness as one thing gives the same
   * suggestion to both and is useless to at least one of them.
   *
   * Loosely follows Weiss's split between SOCIAL loneliness (no network) and
   * EMOTIONAL loneliness (no close attachment), with `bored` included because
   * understimulation is very commonly logged as loneliness and needs a
   * completely different response.
   *
   * | Kind | What it is | What actually helps |
   * |---|---|---|
   * | `alone` | nobody around right now | arranging company, and it works |
   * | `unseen` | people around, none of whom know you | depth with one person, not more people |
   * | `no-one-close` | nobody you could call | building a tie over weeks; nothing tonight will fix it |
   * | `disconnected` | adrift from everything | this one is worth saying out loud to someone |
   * | `bored` | understimulated, read as lonely | something absorbing, not company |
   */
  lonelyKind?: 'alone' | 'unseen' | 'no-one-close' | 'disconnected' | 'bored'
  /**
   * HOW THE URGE ENDED — the field that turns this log from a scoreboard into
   * a record.
   *
   * An urge has two possible endings and the app only ever recorded one of
   * them richly. Resisting wrote all of this: intensity, HALT, technique,
   * trigger. Giving in wrote a date, a word and a number, through a different
   * control on a different card — so every piece of context about the moment
   * was discarded at exactly the moment it was most worth having.
   *
   * That is backwards. **The times you gave in are the ones worth
   * understanding**, because they are the ones you want fewer of.
   *
   * Absent means `resisted`. Every row written before this field existed was a
   * win — that is what the button did — so the default reads every existing
   * journal correctly without a migration.
   *
   * A `followed` row does NOT feed the lapse count: the streak and the
   * occurrence tally still come from `Relapse`, which `logLapseDay` writes in
   * the same action. One number, one source. This row carries the *context*
   * that `Relapse` has no room for.
   */
  outcome?: 'resisted' | 'followed'
  /**
   * Stress at the moment of the urge, 1 (calm) … 5 (overwhelming).
   *
   * Deliberately NOT a fifth letter in HALT: that acronym is Hungry / Angry /
   * Lonely / Tired, it is a recognised tool people arrive already knowing, and
   * quietly extending it would mean the app's "HALT" is not the one they were
   * taught. Stress is its own field beside it.
   */
  stress?: 1 | 2 | 3 | 4 | 5
}

/** An if-then plan: a known trigger point for an addiction + how to respond. */
export interface TriggerPlan {
  id: string
  /** Which addiction/urge this is for (e.g. "Smoking"). */
  addiction: string
  /** The trigger point / situation (e.g. "after meals", "stress at work"). */
  trigger: string
  /** The coping response (the "then" — e.g. "chew gum, 10-min walk"). */
  coping?: string
}

/** An independently-tracked addiction with its own streak + best + resets (BUJO-199). */
export interface AddictionStreak {
  id: string
  /** Display name, e.g. "Smoking", "Sugar". */
  name: string
  /** ISO day this addiction's current streak started (reset on its own relapse). */
  startedOn: string
  /** Personal best for this addiction, in days. */
  best: number
  relapses: Relapse[]
  /** Optional money this addiction cost per day (#123) — drives a "money saved"
   *  tile = cleanDays × costPerDay. */
  costPerDay?: number
  /**
   * What "how much" is measured in — see `lib/addictionUnits.ts`.
   *
   * `Relapse.count` is an amount in THIS unit. Absent means `times`, which is
   * exactly what `count` has always meant, so every existing journal reads
   * unchanged and no migration is needed.
   *
   * It exists because counting occurrences is the wrong measurement for half
   * the list: three cigarettes is a fact, and three sessions of doomscrolling
   * is twenty minutes or four hours and the page could not tell which.
   */
  unit?: string
}

/** Abstinence / NoFap streak tracker state. */
export interface Streak {
  /** ISO day the current (primary) streak started (reset on relapse). */
  startedOn: string
  /** Personal best, in days. */
  best: number
  relapses: Relapse[]
  /** Legacy count of urges resisted (pre-log). Kept so old data still totals. */
  urgesResisted?: number
  /** Dated log of resisted urges (when + what). */
  urgeLog?: UrgeWin[]
  /** If-then plans for each addiction's trigger points. */
  plans?: TriggerPlan[]
  /** Additional addictions, each tracked as its own streak (BUJO-199). The
   *  fields above remain the primary/default streak for backward compatibility. */
  addictions?: AddictionStreak[]
  /** Optional money the primary addiction cost per day (#123) — drives a
   *  "money saved" tile = cleanDays × costPerDay. */
  costPerDay?: number
  /** Personal commitment / quit-date contract for the primary streak (#316). */
  commitment?: { quitDate?: string; reason?: string }
}

export interface Settings {
  theme: ThemeName
  /** Optional accent override (Catppuccin token name); defaults to mauve. */
  accent?: string
  /** Global UI text scale (root font-size multiplier). 1 = default. Charts/figures
   *  are held at their natural size via the `.fig-fixed` counter-scale. */
  fontScale?: number
  tempUnit: TempUnit
  /**
   * The local model the Talk panel falls back to for sentences its grammar does
   * not know. Off unless switched on, and `endpoint` is refused unless it is on
   * this machine — see `lib/voice/model.ts`.
   */
  voiceModel?: { enabled?: boolean; endpoint?: string; model?: string }
  /**
   * Speak the assistant's replies aloud. Default on, `false` to mute.
   *
   * Optional rather than required so an existing journal needs no migration —
   * `!== false` is the read, which makes "absent" mean "on".
   */
  voiceReplies?: boolean
  /**
   * Which hand holds the phone. Right (the default, absent) puts a workout
   * card's set counter on the left and remove on the right; left mirrors
   * them and the log dock (`styles/phone-exercise.css`, `:root[data-hand]`).
   */
  hand?: 'right' | 'left'
  /** Rest after a set of exactly 11 reps, seconds (Settings, Workouts,
   *  owner 2026-12-22). Absent means 120, the rule `lib/rest.ts` always had. */
  restAfter11?: 30 | 60 | 120 | 180
  /** Weight unit for gym/body-metrics — user choice (kg = metric, lb = US). */
  weightUnit: WeightUnit
  /** Distance unit for cardio — km (metric) or mi (US). */
  distanceUnit: DistanceUnit
  /** Currency symbol for money-saved counters (#123). Defaults to "$" when unset. */
  currencySymbol?: string
  /** First day of the week in calendars: 0 = Sunday, 1 = Monday. */
  weekStart: 0 | 1
  /** Drives which gendered wellbeing tools are surfaced (cycle vs. abstinence). */
  gender: Gender
  /** Show the neutral cycle / fertility tracker. Defaults on; hide in Settings. */
  cycleTrackerEnabled: boolean
  /**
   * Version of the cycle privacy disclaimer the user accepted. Absent means
   * never shown. Bumping `CYCLE_DISCLAIMER_VERSION` re-shows it, which is the
   * point: a changed promise needs a fresh acknowledgement.
   */
  cycleDisclaimerAck?: number
  /**
   * The Cycle caution ("Before you use this page"): the text version accepted
   * and the ISO day it was accepted. Absent means never accepted. A version
   * other than `CYCLE_CAUTION_VERSION` asks again. Optional and additive.
   */
  cycleCaution?: { version: number; on: string }
  /**
   * "I am tracking" on the Cycle page. Absent means not chosen yet: the page
   * starts on Getting pregnant when temperatures or tests are logged, else on
   * My period. Changing it hides questions; it never deletes an answer.
   */
  cycleTrack?: 'period' | 'fertility' | 'menopause'
  /** Cycle start days left out of Compare your cycles and Coming up (illness, for example). */
  cycleLeftOut?: string[]
  /** Questions for my doctor, in the order they were added. */
  cycleQuestions?: { id: string; text: string }[]
  /**
   * "Hide this page": the Cycle page is covered by a plain page until the
   * passcode is typed. Absent or false means shown. Stored so the cover
   * survives a reload.
   */
  cycleHidden?: boolean
  /** ISO timestamp of the last cycle backup export, for the "last backup" line. */
  cycleLastBackup?: string
  /**
   * What the Cycle page leads with. Changes ORDER and EMPHASIS only — every
   * field stays available in both modes, because hiding the fertility signs
   * from someone "just understanding her cycle" would be the app deciding what
   * she may know about her own body.
   */
  cycleGoal?: 'understand' | 'conceive'
  /** Which generation of the demo seed this journal holds. See `DEMO_VERSION`. */
  demoVersion?: number
  /**
   * Offers the person said no to, so each one is made once: `merge:<id>|<id>`
   * for two habits that look alike (`lib/habitMerge.ts`). Optional, additive.
   */
  declinedOffers?: string[]
  /** Show the abstinence / NoFap streak journal. Auto-on for male. */
  nofapEnabled: boolean
  /**
   * Swap the sensitive Recovery labels for neutral ones on screen.
   *
   * DISPLAY ONLY — the journal keeps the real word, exports carry it, and
   * turning this off shows it again. See `lib/discreet.ts` for what it is and,
   * more importantly, what it is not: the passcode is the security feature,
   * this is for the two seconds someone glances at your screen.
   */
  discreetRecovery?: boolean
  /** Intermittent-fasting target window in hours (e.g. 16 for 16:8). */
  fastTargetHours?: number
  /** ISO datetime of an in-progress fast's start (set while fasting). */
  fastActiveStart?: string
  /** Day the journal "owner" started, for streak math. */
  startedOn: string
  /** Last time the user exported a backup (ISO), for the nudge. */
  lastBackup?: string
  /** Google OAuth Client ID (Web) for optional Drive sync (dev fallback to env). */
  googleClientId?: string
  /** Last successful Drive backup/restore (ISO). */
  lastDriveSync?: string
  /** Chosen storage: undefined = show login gate; 'local' = device only;
   *  'folder' = a cloud-synced folder the user picked (their own cloud). */
  storageMode?: 'local' | 'folder' | 'drive'
  /** Display name of the picked cloud folder. */
  folderName?: string
  /**
   * What the welcome's one question was answered with ("What do you want to
   * keep track of?"), as `lib/trackChoices.ts` ids. Absent on a journal made
   * before the question existed, which means nothing is hidden. A pick that
   * is not here hides its pages (`isViewShown`); its data stays.
   */
  tracks?: ('habits' | 'food' | 'exercise' | 'mood' | 'tasks' | 'reading')[]
  /** Exploring sample data (the demo seed). The banner offers to clear it out. */
  explore?: boolean
  /**
   * This journal's contents came from `generateDemoData()`.
   *
   * Separate from `explore`, which only ever meant "the user pressed Explore on
   * the welcome screen". `?demo=1` seeds the same sample journal and set
   * neither flag, so a demo-seeded journal had no way to know what it was and
   * showed no way out — which is how "Clear the demo" ended up meaning "erase
   * everything" for those users.
   *
   * Cleared the moment the journal is emptied or replaced by a real import.
   */
  demoSeeded?: boolean
  /**
   * Refuse to load sample data at all: `?demo=1` is ignored and the Settings
   * button is hidden. Off by default — the demo is how most people see the app
   * before trusting it with anything.
   */
  demoDisabled?: boolean
  /**
   * The local account: a name and an emoji, kept in this journal and nowhere
   * else. Set means "this device has been claimed by someone"; unset means the
   * first-run screen still has something to ask.
   *
   * **This is identity, not authentication.** Nothing is verified, nothing is
   * checked against a server, and anyone holding the device can change it in
   * Settings. It exists so the app can say your name and so a shared export
   * says whose journal it is — not to protect anything. The copy around it has
   * to keep that promise; see `docs/engineering/AUTH.md`.
   */
  profile?: { name: string; emoji: string }
  /**
   * **Inert.** Marked the one-time rescue of a journal stranded in the retired
   * Supabase account as done. Both the backend and the code that read this are
   * gone — the Supabase project stopped resolving (NXDOMAIN) before the rescue
   * was even retired, so it could never have succeeded.
   *
   * Kept in the type on purpose. Existing journals carry the field, and
   * deleting a key from `JournalData` is the one-way-door schema change the
   * house rules warn about, for a boolean nobody reads. It costs one line.
   */
  legacyAccountChecked?: boolean
  /** GitHub Personal Access Token (gist scope) for gist storage. */
  githubToken?: string
  /** Gist id holding bujo.json. */
  githubGistId?: string
  /** Self-host PostgREST sync endpoint (the Docker stack's /journals API). */
  selfHostUrl?: string
  /** Optional bearer token (JWT) for the self-host API. */
  selfHostToken?: string
  /** Signed-in Google account email (display only). */
  googleEmail?: string
  // ── Realism pack ──
  /** Dot-grid paper texture background, like a real bullet journal page. */
  paperMode: boolean
  /** Handwriting font for entries. */
  handwriting: boolean
  /** Daily reminder nudge to journal (in-app + optional browser notification). */
  reminderEnabled: boolean
  reminderTime: string // "HH:MM"
  /** Auto-log weather + location (makes opt-in network calls). */
  weatherEnabled: boolean
  /**
   * Look food up in Open Food Facts / USDA. **Off by default**, like the
   * weather: this app makes no network calls until you turn one on, and that
   * promise is printed on screen in Settings. Results are cached in
   * `localStorage` (not the journal) so it works offline after the first hit.
   */
  foodLookup?: boolean
  /** Optional USDA FoodData Central key. Blank uses the shared, heavily
   *  rate-limited `DEMO_KEY`. */
  usdaKey?: string
  /** Show a rotating reflection prompt on the Today page. */
  reflectionPrompts: boolean
  /** Content zoom level for charts/calendars/spreads (0.7–1.5). */
  zoom: number
  /** Weekly active-minutes goal shown on the Fitness view. */
  fitnessGoalMin?: number
  /**
   * The nutrition page's daily targets.
   *
   * It shipped with `const TARGET = { calories: 2000, … }` in the view and the
   * comment "a balanced default until targets are user-settable" — and nothing
   * ever made them settable, so every ring, tone and over/under verdict on the
   * page judged the day against a number the person could not change. Same
   * defect as `fitnessGoalMin` having three readers and no writer.
   *
   * Partial on purpose: setting a calorie target should not force someone to
   * decide on a fat target in the same breath. `targetsOf` fills the rest from
   * `DEFAULT_TARGETS`, and is the single reader so a ring and the sentence
   * beside it cannot disagree about what they measure against.
   */
  nutritionTargets?: { calories?: number; protein?: number; carbs?: number; fat?: number }
  /**
   * Foods the person added themselves, so the picker is not only the forty
   * built-in ones.
   *
   * In settings rather than in a collection of its own: it is a small list of
   * preferences about how to log, not a record of what happened, and the
   * records (`DailyMetric.foodLog`) carry their own copy of the numbers so
   * deleting a custom food never rewrites history.
   */
  customFoods?: { name: string; serving: string; kcal: number; protein: number; carbs: number; fat: number }[]
  /**
   * Foods pinned to the top of "Your usual", by name, in the order pinned.
   * A preference, not a log: last write wins on sync, so an unpin on one
   * device is not undone by the other (`conflict.ts` unions only logs).
   */
  pinnedFoods?: string[]
  /**
   * Rest in seconds per exercise, keyed by the lower-cased exercise name.
   *
   * "Some exercise needs 3 minutes, some needs 2" — so it is per exercise and
   * not one global number. Written from the rest timer's own `+30s`, which is
   * where the change is felt; see `lib/rest.ts` for the precedence over the
   * rep-count rule.
   */
  restByExercise?: Record<string, number>
  /** Daily typing-practice goal in minutes (default treated as 60 in code). */
  typingGoalMin?: number
  /** Weekly pickleball-games goal (shown on Pickleball + Goals). */
  pickleballGoalGames?: number
  /** Yearly reading goal in books (shown on Reading + Goals). */
  readingGoalBooks?: number
  /** ISO day the 75-day pickleball 3.5→4.0 plan was started (drives day/phase). */
  pickleballPlanStart?: string
  /** Dated DUPR rating history (manual log), for the rating-trend sparkline. */
  duprLog?: { date: string; rating: number }[]
  /** ISO day the 12-week Coaching Academy program was started. */
  coachingStart?: string
  /** Completed Coaching Academy week numbers (1–12). */
  coachingWeeksDone?: number[]
  /**
   * WHAT YOU ACTUALLY DID IN A COACHING WEEK · week number (as a string) → note.
   *
   * `coachingWeeksDone` above is a tick per week and was, for the whole life of
   * the page, the ONLY thing Coaching could record: twelve toggles and not one
   * text field anywhere on the view. A week prescribes three to five named
   * drills and one goal; ticking it says you finished *something* and loses
   * which drills you ran, what the third-shot drop actually looked like, and
   * what to carry into next week.
   *
   * Only the drills needed somewhere to go — the *play* did not. `data.pickleball`
   * already holds the sessions, with score, partner, venue and their own notes,
   * so the page joins those by date (`lib/coachingWeek.ts`) rather than asking
   * you to retype them. A second field for "what I played" would have been a
   * second record of the same fact, which is the argument `Relapse.count`'s
   * docstring makes one type up.
   *
   * Keyed by week rather than by day because the unit of this program is a week:
   * the roadmap row, the tick and the goal are all per-week, and a per-day note
   * would have no row to render in.
   *
   * Optional and additive, and a key is deleted rather than set to `''` when the
   * text is cleared — an empty string would persist as "asked and answered with
   * nothing", the same distinction `DayMore` keeps for a cleared chip.
   */
  coachingWeekNotes?: Record<string, string>
  /**
   * DID YOU PRACTISE IT · drill or shot key → the days you ticked it.
   *
   * `coachingWeekNotes` above records how a week went in a sentence, which is
   * the right shape for "how" and the wrong one for "did I". Asked twelve
   * weeks later which of the nine footwork drills you have actually run, prose
   * cannot answer. Keys come from `lib/practiceLog.ts` — `drill:figure-8`,
   * `shot:third-shot-drop` — and the value is the list of ISO days, newest
   * last.
   *
   * Days rather than a count, because two devices each holding a count can
   * only disagree while two sets of days union — see `lib/conflict.ts`, which
   * unions this per key rather than letting the winner's array replace the
   * loser's. A key with no days left is deleted, not kept as `[]`, the same
   * way a cleared week note deletes its key.
   */
  practiceLog?: Record<string, string[]>
  /** Stats mood/year pair: side-by-side ('split', default) or full-width 'stacked'. */
  statsPairLayout?: 'split' | 'stacked'
  /** Completed training-program day keys, e.g. "pullup-zero-w1d3". */
  programDone?: string[]
  /** Actual reps/sets achieved per program exercise: exKey -> "did 8, 6, 4". */
  programActuals?: Record<string, string>
  /** Program lift key -> ISO day it was ticked. Lets a ticked lift fill a linked Exercise habit. */
  programDoneOn?: Record<string, string>
  // ── Tracker (global) ──
  trackerDensity?: 'comfortable' | 'compact'
  trackerHideWeekends?: boolean
  trackerShowArchived?: boolean
  /** Habit tracker layout: classic month-grid, activity-heatmap rows, or a
   *  time-of-day routine timeline ("run your day"). */
  trackerLayout?: 'classic' | 'activity' | 'routine' | 'cards'
  /** Saved quick-add snippets, inserted with one tap on the capture field. */
  quickTemplates?: string[]
  /** Optional Today cards the user has hidden (keys: penalty, coverage, onThisDay). */
  hideToday?: string[]
  /** Difficulty of the training-penalty drills: beginner (default) · intermediate · hard. */
  penaltyLevel?: 'beginner' | 'intermediate' | 'hard'
  /**
   * WHICH TODAY · one long page, or three surfaces split by time of day.
   *
   * - `focused` (default) — Today split into Morning / Day / Evening.
   * - `classic` — Today as one page of every card.
   *
   * **It no longer picks a navigation.** It used to choose between the
   * five-section rail and the seventeen-destination one, because the two
   * changes answered the same complaint from opposite ends (nav too wide, Today
   * too tall). The rail is gone — navigation is the top bar's five sections for
   * everyone — so this is down to the half that was still a real choice. The
   * key and its values are unchanged, so nobody's saved preference flips.
   */
  layout?: 'focused' | 'classic'

  /**
   * UNREAD since 2026-12-22: the rail it hid is gone (round two top bar).
   * Kept so the saved format does not change.
   *
   * Was: desktop only, `SideRail` is collapsed away and `<main>` takes the width.
   *
   * **A choice the reader makes and that stays made** — which is what
   * separates it from the `collapsed` / `sidebarAutoHide` / hover-reveal /
   * drawer machinery PR #120 deleted. That lot moved the chrome ON ITS OWN,
   * so navigation vanished at the moment a long page made it most useful. One
   * button, one shortcut, no hover zones, nothing automatic.
   *
   * It is also NOT a second navigation layout. Hiding the rail renders strictly
   * FEWER elements; it does not restore the horizontal nav #348 removed, and it
   * must not grow into one — two nav layouts means every browser gate covers
   * one of them and the other rots, which this repo has a dozen entries about.
   *
   * Safe to hide because `⌘K` reaches every destination and now SAYS so on
   * screen, and the toggle that put it away is in the header, not in the rail
   * that went away. Before #348 neither was true and this would have been a
   * one-way door.
   */
  railHidden?: boolean
}

/** A fixed-duration discipline challenge (75 Hard, 90-day, …). */
export interface Challenge {
  id: string
  name: string
  /** Total length in days (e.g. 75, 90, 30). */
  durationDays: number
  startDate: string // ISO day the challenge began
  /** Daily required tasks; a day is complete when all are checked. */
  rules: string[]
  /** 75-Hard rule: missing a day resets progress to Day 1. */
  strict: boolean
  archived?: boolean
}

/** A logged pickleball play session (games won/lost + context). */
export interface PickleballSession {
  id: string
  date: string // ISO day
  format: 'singles' | 'doubles'
  gamesWon: number
  gamesLost: number
  durationMin?: number
  partner?: string // doubles partner
  /** Perceived exertion 1–10. */
  rpe?: number
  notes?: string
  // ── richer per-game logging (all optional, additive) ──
  /** Opponent(s) name/handle. */
  /** Opponent — the singles opponent, or one half of a doubles pair. */
  opponent?: string
  /**
   * The other half of a doubles pair.
   *
   * Purely additive: absent means what it has always meant for every session
   * already stored — no second name known — so there is no migration and
   * nothing to run twice. Old sessions carry a free-text pair in `opponent`
   * alone ("Dan & Priya", "The Thursday pair") and keep working, which is
   * also why those are NOT auto-split: the format is inconsistent, and a
   * guess at a separator is a silent corruption of somebody's name.
   */
  opponent2?: string
  /** Where you played (court / club / city). */
  location?: string
  /** Self/opponent skill level for the session, e.g. "3.5". */
  level?: string
  /** Total points you scored across games (for point-differential). */
  pointsFor?: number
  /** Total points conceded across games. */
  pointsAgainst?: number
  /** Scoring used: 11/15/21 side-out, or rally-to-21. */
  scoring?: '11' | '15' | '21' | 'rally21'
  // ── how it went (all optional, additive — COD-451) ──
  /** Skills that worked today — `SESSION_SKILLS` values, the academy's own groups. */
  worked?: string[]
  /** Skills to work on — same vocabulary, so it can point at the drills that fix it. */
  toFix?: string[]
  /** Energy after playing, 1 drained … 5 buzzing. */
  energy?: number
  /** Any pain or a niggle during or after. Absent means not answered, not "no". */
  pain?: boolean
  /** Provenance key for an imported/dictated row — see `Workout.src`. */
  src?: string
}

/** Bracket/league format for a competitive pickleball event. */
export type PickleballFormat =
  | 'round-robin' | 'single-elim' | 'double-elim' | 'pool-play'
  | 'ladder' | 'box' | 'swiss' | 'king-of-court'

/** A league or tournament the player entered (separate from casual sessions). */
export interface PickleballEvent {
  id: string
  date: string // ISO day (start date)
  name: string
  kind: 'league' | 'tournament'
  format: PickleballFormat
  /** Division entered, e.g. "3.5 Mixed Doubles". */
  division?: string
  wins?: number
  losses?: number
  /** Final placement / medal, e.g. "Gold", "2nd of 8", "5th". */
  placement?: string
  partner?: string
  notes?: string
}

/** A logged focus/coding work session (developer tracker). */
export interface DevSession {
  id: string
  date: string // ISO day
  durationMin: number
  project?: string
  /** Flow/focus quality 0–10. */
  focus: number
  /** Stress during the session 0–10. */
  stress: number
  interruptions?: number
  tags?: string[] // languages / tools, e.g. ["typescript", "react"]
  notes?: string
}

/** A logged typing-practice session (typing-speed tracker). */
export interface TypingSession {
  id: string
  date: string // ISO day
  durationMin: number
  /** Words per minute for the session (optional — some logs are just time). */
  wpm?: number
  /** Accuracy percent 0–100. */
  accuracy?: number
  /** Where it was practiced, e.g. "Monkeytype", "keybr". */
  source?: string
}

/** The single root object persisted to localStorage. */
export interface JournalData {
  version: number
  /** ISO timestamp of the last local edit. Drives cloud-sync conflict resolution. */
  updatedAt?: string
  entries: Entry[]
  habits: Habit[]
  habitLog: Record<string, string[]> // ISO day -> [habitId, …] (check habits)
  /** ISO day -> habitId -> numeric value (count habits). */
  habitValues?: Record<string, Record<string, number>>
  /** ISO day -> habitId -> ISO timestamp the habit was checked (time-of-day analysis). */
  habitTimes?: Record<string, Record<string, string>>
  /** ISO day -> habitId -> reflective note for that day (Habitify-style). */
  habitNotes?: Record<string, Record<string, string>>
  metrics: DailyMetric[]
  workouts: Workout[]
  /** Completed intermittent-fasting windows. */
  fasts?: Fast[]
  routines: Routine[]
  bodyMetrics: BodyMetric[]
  cycle: CyclePoint[]
  gratitude: Gratitude[]
  memories: Memory[]
  birthdays: Birthday[]
  monthly: MonthlyMeta[]
  collections: Collection[]
  recurrences: Recurrence[]
  nofap: Streak
  /** Fixed-duration discipline challenges (75 Hard, 90-day, …). */
  challenges?: Challenge[]
  /** challengeId -> ISO day -> indices of rules completed that day. */
  challengeLog?: Record<string, Record<string, number[]>>
  /**
   * What you actually did for a rule, on a day. Keyed
   * `"challengeId:date:ruleIndex"` — see `challengeRuleKey` in `recordKeys.ts`.
   *
   * A rule was a string and a tick, which is enough to say a day counted and
   * nothing at all about what happened. 75 Hard asks for two 45-minute
   * workouts, one outdoor — you could mark both done and never record which
   * two, or which was the outdoor one, while the workout you logged the same
   * morning sat in `data.workouts` with no connection to it.
   *
   * ONE FLAT MAP, not nested, and that is a merge decision rather than a style
   * one. `conflict.ts` merges every entry in `MAPS` with a shallow
   * `{...loser, ...winner}`, so a nested map resolves at the granularity of its
   * OUTER key: two devices annotating different rules on the same day would
   * keep only one device's whole set. Flat means one key per note, so the
   * shallow merge is exactly right and there is no new merge code to go wrong.
   *
   * The first draft of this field WAS nested, with a comment claiming per-note
   * granularity it did not have. `challengeNotes.test.ts` failed on it.
   *
   * Sibling worth knowing about: `habitNotes` is `date → habitId → note` and
   * has that same hole today — two devices annotating different habits on one
   * day lose one. Filed, not fixed here.
   */
  challengeNotes?: Record<string, string>
  /** habitId -> ISO days marked as a planned skip (don't break the streak). */
  habitSkips?: Record<string, string[]>
  /** habitId -> ISO days the person removed a linked stamp by hand. It stays removed. */
  stampsRemoved?: Record<string, string[]>
  /** Developer focus/coding sessions. */
  devSessions?: DevSession[]
  /** Typing-practice sessions (speed/accuracy tracker). */
  typingSessions?: TypingSession[]
  /** Pickleball play sessions. */
  pickleball?: PickleballSession[]
  /** Pickleball leagues & tournaments entered. */
  pickleballEvents?: PickleballEvent[]
  /** Physique / progress photos for week-to-week comparison. */
  progressPhotos?: ProgressPhoto[]
  /** Friends / contacts (manual, with optional opt-in GitHub enrichment). */
  friends?: Friend[]
  /** Reading log — want-to-read / reading / finished shelves. */
  books?: Book[]
  /** Saved online links to read later. */
  readLinks?: ReadLink[]
  /** User-defined custom goals (manual progress). */
  customGoals?: CustomGoal[]
  /** Mindset principles the user is actively working on. */
  mindsetFocus?: MindsetFocus[]
  /** ISO days each principle was practised, keyed by MINDSET_LIBRARY id.
   *
   *  Keyed by principle, NOT by focus row, and deliberately: a focus row dies
   *  when you clear its slot, and the practice grid would then lose history for
   *  a principle you simply rotated out — the one chart whose whole job is to
   *  show the long run. Picking the same principle back up rejoins its record. */
  mindsetPractice?: Record<string, string[]>
  settings: Settings
}

/**
 * 3 · workout `activity` normalised to registry keys, and `distanceKm` made
 *     genuinely metric (v2 wrote the user's display unit into the field).
 *     Both conversions are one-shot and gated on the stored version, so a v3
 *     journal is never re-converted. See `migrate()` in `lib/storage.ts`.
 */
export const SCHEMA_VERSION = 4
