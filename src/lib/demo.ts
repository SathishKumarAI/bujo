import type { CyclePoint, Entry, Habit, JournalData, LoggedFood, MoodReason, WorkoutSet } from './types'
import { challengeRuleKey } from './recordKeys'
import { seedJournal, uid } from './storage'
import { addDays, dayDiff, fromISODay, todayISO, ymOf } from './date'
import { lapseDays } from './moodPatterns'
import { CYCLE_CAUTION_VERSION, CYCLE_DISCLAIMER_VERSION } from './cycleGuide'
import { NO_PERIOD } from './cycleInsights'
import { HOME_EXERCISES, homeSetRows } from './homeExercises'
import { FOODS } from './foods'
import { kindsFor } from '../domain/activities'
import { repScheme, setLines } from './pullups'
import { practiceKey } from './practiceLog'

// Tiny deterministic PRNG (mulberry32) so the demo looks the same each load.
function rng(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const clamp = (n: number, lo = 0, hi = 10) => Math.max(lo, Math.min(hi, Math.round(n)))

/**
 * WHY the day went the way it did, derived from the numbers the day already has.
 *
 * `DailyMetric.moodReasons` is optional and additive, so a seed that skipped it
 * would leave `moodReasonImpact` — and the whole "why is my mood changing"
 * answer — rendering its empty state on every gate run. The repo has paid for
 * that shape three times (`data.cycle`, `addictions`, `UrgeWin.intensity`), so
 * this is seeded on purpose and with a *shape* rather than at random:
 *
 * - `slept-badly` follows the night that was actually short, so the card's
 *   delta agrees with the sleep→mood correlation the matrix already shows. A
 *   demo where the two disagree teaches the reader to distrust both.
 * - the drags attach to low-mood days and the lifts to high-mood ones, which is
 *   the point of having **two upward reasons**: a seed of nine bad conditions
 *   draws nine negative bars and the reader cannot tell a heavy one from a light
 *   one.
 * - `no-plans` is a weekend thing and `illness` is rare, so the row order in
 *   the card is not all one hue of cause.
 *
 * Roughly a third of days come back empty, which is load-bearing:
 * `moodReasonImpact` needs untagged days as the comparison group and returns
 * `[]` when every rated day carries a reason. A seed that tagged all 90 days
 * would show an empty card while looking thoroughly seeded.
 */
function moodReasonsFor(sleep: number, mood: number, date: string, r: number): MoodReason[] {
  const out: MoodReason[] = []
  if (sleep < 6) out.push('slept-badly')
  if (mood <= 4) out.push(r < 0.4 ? 'work-stress' : r < 0.7 ? 'lonely' : 'argument')
  if (mood >= 8) out.push(r < 0.55 ? 'exercised' : 'good-news')
  const weekend = [0, 6].includes(fromISODay(date).getDay())
  if (weekend && r > 0.55) out.push('no-plans')
  // `mood <= 6` on this branch is not decoration. Without it `money` and
  // `illness` attached to days at random, and the first seeded run had **Money
  // worry at +1.3** — the demo asserting that a money worry lifts the mood by a
  // point. A demo that contradicts itself teaches the reader to discount the
  // card, and the card is the one claiming to say why a mood moved.
  if (r > 0.92 && mood <= 6) out.push(r > 0.97 ? 'illness' : 'money')
  return out
}

const TASKS = [
  'Find something red for game day', 'Get camp new food', 'Water the plants',
  'Reply to Mara', 'Plan weekend hike', 'Fix the trailer light', 'Call mom',
  'Buy oat milk', 'Stretch 10 min', 'Back up photos',
]
const EVENTS = ['Ecstatic dance', 'Farmers market', 'Sunset at the rim', 'Video call w/ Sam', 'Laundry day']
const NOTES = ['Switch to lamb blend', 'Eliminate dairy', 'Try the new trail east', 'Sleep earlier']
const GRATITUDE = ['warm coffee', 'a quiet morning', 'Baron’s laugh', 'clean water', 'the desert light', 'a good book', 'my health']
/**
 * Session notes for the pickleball seed. Specific and uneven on purpose: a pool
 * of interchangeable pleasantries renders as a demo of the field existing,
 * which is the same failure as uniform random values in the cycle block below.
 */
const PICKLE_NOTES = [
  'Third shot kept floating. Drop over drive next time.',
  'Won the dink rallies, lost both tiebreaks.',
  'Stayed at the kitchen line all night — that was the difference.',
  'Backhand dink popping up under pressure.',
  'Partner covered the middle well; my resets were late.',
  'Served deep 8/10. Returns too short.',
]
/**
 * Cycle-day notes, one per cycle per situation so nothing repeats across the
 * four seeded cycles. Indexed by cycle number rather than drawn at random,
 * for the reason written at the call site.
 */
const CYCLE_NOTES = {
  bleeding: [
    'Worst cramps of this cycle — heat pad and an early night.',
    'Cramps manageable today; the ibuprofen actually helped.',
    'Heavier than last month. Worth mentioning on Friday.',
    'Flat all day and cancelled the evening run. No regrets.',
  ],
  premenstrual: [
    'Snapped at Sam over nothing. Noting it so I can see the pattern.',
    'Teary at an advert, three days early as usual.',
    'Could not concentrate past lunch. Moved the deep work to Thursday.',
    'Sore and short-tempered — same week of the cycle as last time.',
  ],
  shift: [
    'Doctor on Friday — ask whether the shift is landing late this month.',
    'Took the test two hours later than usual, so treating it as soft.',
    'Clear shift this morning and the mucus agrees for once.',
    'Travelling, slept badly, so this reading is probably not trustworthy.',
  ],
}
const MEMORIES = ['Saw a shooting star', 'Camp chased a lizard', 'First snow on the peaks', 'Made bread from scratch', 'Long talk under the stars']

/**
 * Build ~30 days of realistic, correlated demo data (sleep↑ → stress↓, mood↑)
 * so charts, streaks, correlations and the index all have something to show.
 */
/**
 * Bump when the seed gains a DOMAIN or a field a page renders.
 *
 * `?demo=1` only ever seeded when the journal was empty, so anyone who had
 * opened the demo once kept that journal forever — and every field added to
 * the seed afterwards was invisible to them. The nine cycle fields added in
 * Stage 3 landed in a demo that nobody with an existing one could see, which
 * reads exactly like the feature not working.
 *
 * Only a journal that is ITSELF the demo (`settings.demoSeeded`) is refreshed,
 * and only when the URL asks for the demo. A real journal is never touched.
 */
/* 20, and it only ever goes up: `?demo=1` re-seeds when this number moves, so
   taking the lower one from either side of a merge would leave every existing
   demo journal on an older shape with nothing to notice it. Coaching's pass
   took it to 18; `?demo=1` re-seeds only when this number moves, and the
   pickleball seed gained a future event, a location, an opponent, a level and
   points. Taking main's 17 here would leave every existing demo journal on the
   old shape with no way to notice.

   21: the seed writes `sport` workouts. Fitness's Sport toggle had never been
   rendered with a row in it by anything — see the block near the pull-up one
   for the 47px measurement. Bump this whenever the seed gains a field or a
   domain a page renders, or the feature is invisible to every existing demo
   journal, which reads exactly like the feature being broken. */
/* 24: the cycle seed logs an explicit "no period" day after each bleed, the
   Cycle calendar's ○ state.
   25: each seeded cycle runs for its own length, so no date is written twice
   and the history chart's cycle lengths are the ones the seed names (COD-703).
   27: habit check-in times, so Insights' "When you check in" has data.
   28: Exercise, Read and Vitamins carry a `link`, and Deep Work a `pageOn`,
   so a logged workout stamps its habit on Today.
   29: the Cycle caution is accepted, so the browser gates grade the page.
   30: each cycle's heavy day carries a pads or tampons count (`CyclePoint.pads`). */
export const DEMO_VERSION = 30

/** Notes on a pull-up session, for the third of rows that carry one. */
const PULL_NOTES = [
  'Chin clearing the bar on every rep today.',
  'Grip went before the lats did.',
  'Last set broke — dropped a rep.',
  'Felt light. Could have added a round.',
]

/**
 * The names a demo day is built from.
 *
 * **Every one of these must exist in `FOODS`, and a test asserts it** —
 * `demo.foods.test.ts`. Three of the original six (`Chicken breast`, `Dal`,
 * `Roti`) stopped existing the day the library was rewritten from 48 foods to
 * 103, and the `.filter(x => x !== null)` below swallowed it: the seed went on
 * running, the demo quietly dropped to one or two foods a day, and Patterns'
 * "What it was made of" card rendered **two rows** on a page whose whole point
 * is what the fortnight was made of. Nothing failed. Same family as the
 * tripwire whose regex stopped matching — a lookup that silently finds nothing
 * passes.
 *
 * Breakfast, lunch and dinner in rotation, so a day reads as a day rather than
 * as three arbitrary chips.
 */
const DEMO_FOODS = [
  ['Poha', 'Dal (lentil curry)', 'Basmati rice (cooked)', 'Curd / dahi'],
  ['Masala omelette', 'Roti / chapati', 'Chicken curry', 'Banana'],
  ['Greek yogurt', 'Grilled chicken breast', 'Brown rice (cooked)', 'Almonds'],
  ['Idli', 'Sambar', 'Rajma (kidney bean curry)', 'Masala chai (with milk)'],
  ['Oats (dry)', 'Whey protein', 'Paneer (cubed)', 'Apple'],
] as const

/**
 * A plausible day of chip-logged food, drawn from the real `FOODS` table so the
 * names and macros are the ones the app would actually have written.
 */
function demoFoodLog(seed: number): LoggedFood[] {
  const picks = DEMO_FOODS[seed % DEMO_FOODS.length]
  return picks
    .slice(0, 3 + (seed % 2))
    .map((name, k) => {
      const f = FOODS.find((x) => x.name === name)
      return f
        ? { id: `demo_food_${seed}_${k}`, name: f.name, kcal: f.kcal, protein: f.protein, carbs: f.carbs, fat: f.fat }
        : null
    })
    .filter((x): x is LoggedFood => x !== null)
}


export function generateDemoData(today = todayISO()): JournalData {
  const j = seedJournal()
  const rand = rng(42)
  /**
   * A SECOND, INDEPENDENT STREAM for fields added after the fact.
   *
   * `rand` is one deterministic sequence shared by the whole seed, so every new
   * `rand()` call inserted anywhere shifts every value drawn after it — adding
   * the Stage 3 cycle fields moved the demo's coverline from 97.41 to 97.42 and
   * broke a snapshot that had nothing to do with them. That is a test teaching
   * people to re-bless numbers they did not change, which is worse than no
   * snapshot at all.
   *
   * Anything added to an existing seed block draws from here instead, so the
   * original stream — and therefore every previously pinned number — is
   * untouched. Same rule for the next person: new field, new stream.
   */
  const rand2 = rng(1337)
  /**
   * Third stream, for `Workout.subActivity`. Same rule as `rand2` above, and
   * it earns its own rather than borrowing that one: `rand2` is already drawn
   * from inside other blocks, so sharing it would shift *those* values instead
   * — moving the breakage rather than avoiding it. New field, new stream.
   */
  const randSub = rng(90210)
  /**
   * Fourth stream, for `PickleballSession.notes`. The first draft drew these
   * from `randSub` and that was the exact mistake its docstring warns about:
   * the pickleball block runs BEFORE the home-workout block, so consuming
   * `randSub` here shifted every `subActivity` the seed picks afterwards. New
   * field, new stream, and the rule holds for whoever adds the fifth.
   */
  const randNote = rng(4040)
  /**
   * Fifth stream, for the pull-up sessions. Same rule as the four above: the
   * pull-up block runs after the home-workout one, so drawing from `rand3` or
   * `randSub` would shift every value those blocks pinned.
   */
  const randPull = rng(7311)
  /**
   * Sixth stream, for the `sport` sessions. The block runs after the pull-up
   * one, so drawing from `randPull` would shift every rep scheme it pins —
   * which is the breakage `rand2`'s docstring describes, and it has already
   * happened once this month: four extra `rand()` calls inside the pickleball
   * loop moved a temperature coverline 97.41 → 97.42 and failed
   * `cycleSnapshot.test.ts` with nothing in the diff to connect them.
   */
  const randSport = rng(5150)
  const entries: Entry[] = []

  // Lived-in history: backdate the seeded habits and fill 90 days of completions
  // so the activity + cards heatmap grids look full.
  const HIST_DAYS = 90
  j.habits.forEach((h) => { h.startedOn = addDays(today, -(HIST_DAYS - 1)) })
  for (let i = HIST_DAYS - 1; i >= 30; i--) {
    const d = addDays(today, -i)
    j.habitLog[d] = j.habits.filter(() => rand() > 0.4).map((h) => h.id)
    /**
     * WELLBEING ACROSS THE WHOLE HISTORY, not just the recent thirty days.
     *
     * The habit grids got 90 days and the metrics got 30, so two thirds of the
     * lived-in history had no mood at all. Everything that reads mood over a
     * long window was therefore reading mostly nothing: the mood calendar drew
     * one month out of twelve, `moodSwingByWeek`'s twelve buckets had four with
     * data, and — the one that matters here — **the primary streak's three
     * relapses sit at −58, −40 and −16 days, so two of the three had no mood
     * within a week of them and the mood↔lapse join could not be drawn at all**.
     * Nothing failed; the charts just quietly described a month.
     *
     * Same trap as the unseeded `data.cycle` and the unseeded `addictions`
     * before it, one axis over: not a field the seed skipped, a *span* it
     * skipped. These rows carry only the four hand-typed wellbeing fields — the
     * nutrition and device figures stay on the recent thirty days, because those
     * arrive from an import and a year of them is not what a demo is claiming.
     */
    const hSleep = clamp(5 + rand() * 4)
    const hMood = clamp(hSleep - 1 + (rand() * 3 - 1.5))
    const hReasons = moodReasonsFor(hSleep, hMood, d, rand())
    j.metrics.push({
      date: d,
      sleep: hSleep,
      stress: clamp(10 - hSleep + (rand() * 3 - 1.5)),
      mood: hMood,
      ...(hReasons.length ? { moodReasons: hReasons } : {}),
    })
  }

  for (let i = 29; i >= 0; i--) {
    const date = addDays(today, -i)

    // Correlated wellbeing.
    const sleep = clamp(5 + rand() * 4) // 5–9
    const stress = clamp(10 - sleep + (rand() * 3 - 1.5))
    const mood = clamp(sleep - 1 + (rand() * 3 - 1.5))
    const moodReasons = moodReasonsFor(sleep, mood, date, rand())
    j.metrics.push({
      date, sleep, stress, mood,
      ...(moodReasons.length ? { moodReasons } : {}),
      /* The free-text escape hatch, on one day. It is the branch the nine chips
         cannot cover, and a seed that only ever writes the closed taxonomy
         leaves the read-back's `moodReasonNote` line unrendered by every gate. */
      ...(i === 3 ? { moodReasonNote: 'Dentist, and the landlord called' } : {}),
      fastBreak: rand() > 0.5 ? 'food' : 'drink',
      calories: 1800 + Math.floor(rand() * 700),
      protein: 110 + Math.floor(rand() * 60),
      carbs: 150 + Math.floor(rand() * 120),
      fat: 50 + Math.floor(rand() * 40),
      /* The receipt for what made up the day. Without it the "Logged today"
         list renders for nobody and the remove button is a control no gate has
         ever drawn — the empty-journal trap, one field over.

         **A FORTNIGHT, not four days.** Four was chosen so the seed would not
         imply every one of ninety days was chip-logged, and it is still not
         ninety — but `topFoods` reads FOURTEEN days, so a four-day receipt gave
         Patterns' best card a third of its window and it rendered as a stub.
         The window a card reads is the window the seed has to cover; "only the
         most recent few" is how a feature ends up demonstrated by nothing. */
      ...(i < 14 ? { foodLog: demoFoodLog(i) } : {}),
      // The three fields only a device can fill — an Apple Health import, or a
      // voice capture. They have been on `DailyMetric` since the ingest
      // pipeline landed and the seed never wrote one, so nothing in the app had
      // ever been rendered or exported with them present. Same shape as the
      // unseeded `data.cycle` finding: a field the seed skips is a field the
      // gates silently do not check. Correlated with sleep on purpose, because a
      // flat random walk makes a trend chart look broken.
      steps: 4_000 + Math.floor(rand() * 9_000),
      restingHR: Math.round(70 - sleep * 1.5 + rand() * 6),
      activeKcal: 250 + Math.floor(rand() * 550),
    })

    // 1–3 entries/day.
    const n = 1 + Math.floor(rand() * 3)
    for (let k = 0; k < n; k++) {
      const roll = rand()
      const [type, pool] = roll < 0.6 ? (['task', TASKS] as const) : roll < 0.85 ? (['event', EVENTS] as const) : (['note', NOTES] as const)
      const text = pool[Math.floor(rand() * pool.length)]
      entries.push({
        id: uid('e'), date, type, text,
        status: type === 'task' ? (rand() > 0.4 ? 'done' : 'open') : 'open',
        important: rand() > 0.85, memory: false, tags: [], createdAt: date,
      })
    }

    // Habit dots (each habit ~55% chance/day).
    j.habitLog[date] = j.habits.filter(() => rand() > 0.45).map((h) => h.id)

    // Gratitude + memory most days.
    if (rand() > 0.2) j.gratitude.push({ date, text: GRATITUDE[Math.floor(rand() * GRATITUDE.length)] })
    if (rand() > 0.6) j.memories.push({ date, text: MEMORIES[Math.floor(rand() * MEMORIES.length)] })

    // A few workouts.
    if (rand() > 0.7) {
      const acts = ['run', 'strength', 'yoga', 'walk', 'cycle'] as const
      const activity = acts[Math.floor(rand() * acts.length)]
      // Seed the sub-activity from the registry rather than a literal list, so
      // it cannot drift from what the form offers — and leave roughly a fifth
      // of them unset, because "not said" is a real state every reader has to
      // render and a seed where every row is populated never exercises it.
      const kinds = kindsFor(activity)
      const subActivity = kinds.length && randSub() > 0.2 ? kinds[Math.floor(randSub() * kinds.length)] : undefined
      j.workouts.push({
        id: uid('w'), date, activity, subActivity,
        durationMin: 20 + Math.floor(rand() * 50), distanceKm: rand() > 0.5 ? Math.round(rand() * 10 * 10) / 10 : undefined,
        sets: [], rpe: 4 + Math.floor(rand() * 6), notes: '', calories: 150 + Math.floor(rand() * 400),
      })
    }

  }

  j.entries = entries

  // Future-log items + a couple recurring rules.
  entries.push(
    { id: uid('e'), date: addDays(today, 5), type: 'event', text: 'Super Bowl party', status: 'open', important: true, memory: false, tags: [], createdAt: today },
    { id: uid('e'), date: addDays(today, 12), type: 'task', text: 'Renew trailer registration', status: 'open', important: false, memory: false, tags: [], createdAt: today },
  )
  j.recurrences = [
    { id: uid('rec'), text: 'Take vitamins', type: 'task', important: false, freq: 'daily', weekdays: [], startedOn: today },
    { id: uid('rec'), text: 'Weekly review', type: 'task', important: false, freq: 'weekly', weekdays: [0], startedOn: today },
  ]

  // ── Plan view: tasks with a real migration history ──────────────────────
  // "Chronically deferred" only appears once the same task has been pushed
  // forward more than once, which the generator never did — so the card that
  // carries the whole point of migration was invisible in the demo. Each of
  // these is one thread: `hops` copies marked migrated and threaded back to
  // the root by originId, then a still-open copy landing a few days overdue.
  const DEFERRED: { text: string; hops: number; important?: boolean }[] = [
    { text: 'Book the dentist', hops: 4, important: true },
    { text: 'Fix the shed door', hops: 3 },
    { text: 'Sort the photo backlog', hops: 2 },
  ]
  DEFERRED.forEach(({ text, hops, important = false }, i) => {
    const rootId = uid('e')
    const base = { type: 'task' as const, text, important, memory: false, tags: [] as string[] }
    let date = addDays(today, -(hops * 3 + 4 + i))
    entries.push({ ...base, id: rootId, date, status: 'migrated', createdAt: date })
    for (let h = 1; h < hops; h++) {
      date = addDays(date, 3)
      entries.push({ ...base, id: uid('e'), date, status: 'migrated', originId: rootId, createdAt: date })
    }
    date = addDays(date, 3)
    entries.push({ ...base, id: uid('e'), date, status: 'open', originId: rootId, createdAt: date })
  })

  j.monthly = [{ ym: ymOf(today), location: 'Moab, Utah 🏜️', goals: '• Finish the trail map\n• Read 2 books\n• Call family weekly', photoCaption: 'Sunrise over the canyon' }]
  j.birthdays = [
    { id: uid('b'), name: 'Baron', month: 3, day: 14 },
    { id: uid('b'), name: 'Mom', month: 8, day: 2 },
    { id: uid('b'), name: 'Sam', month: 11, day: 27 },
  ]
  j.collections = [{ id: uid('col'), name: 'Books to read', icon: '📚', createdAt: today }]

  /**
   * PPL gym sessions · eighteen of them, six per split, every other day.
   *
   * **Each lift carries its own weight history, oldest first.** The previous
   * version logged one fixed `sets` string per split and repeated it, so every
   * lift read 60, 60, 60 — the demo journal contained no PR, ever, and every
   * analytic on `?view=gym` was measuring a flat line. `stalledLifts` was
   * therefore correct to fire on 7 of 7 (COD-90): the data really was stalled.
   * An alert that fires on everything is useless whether or not it is right.
   *
   * The mix is deliberate, so the page has something to discriminate between:
   * Bench, Overhead Press and Romanian Deadlift plateau (three sessions since
   * their last top set — flagged), Deadlift and Barbell Row climb the whole
   * way, Squat and Calf Raise have just PR'd. Dip and Pull-up stay at 0kg
   * because they are bodyweight, which is also worth having in the fixture —
   * they have no progression to walk at all.
   */
  const ppl = [
    {
      split: 'push' as const,
      lifts: [
        { name: 'Bench Press', scheme: '5x5', weights: [60, 62.5, 65, 65, 65, 65] },
        { name: 'Overhead Press', scheme: '5x5', weights: [35, 35, 37.5, 37.5, 37.5, 37.5] },
        { name: 'Dip', scheme: '3x8', weights: [0, 0, 0, 0, 0, 0] },
      ],
    },
    {
      split: 'pull' as const,
      lifts: [
        { name: 'Deadlift', scheme: '5x5', weights: [100, 105, 110, 115, 120, 125] },
        { name: 'Barbell Row', scheme: '5x5', weights: [55, 57.5, 60, 60, 62.5, 65] },
        { name: 'Pull-up', scheme: '3x8', weights: [0, 0, 0, 0, 0, 0] },
      ],
    },
    {
      split: 'legs' as const,
      lifts: [
        { name: 'Squat', scheme: '5x5', weights: [80, 85, 90, 95, 100, 100] },
        { name: 'Romanian Deadlift', scheme: '4x8', weights: [60, 60, 65, 65, 65, 65] },
        { name: 'Calf Raise', scheme: '4x12', weights: [40, 45, 45, 45, 50, 50] },
      ],
    },
  ]
  const PPL_SESSIONS = ppl[0].lifts[0].weights.length
  for (let i = 0; i < PPL_SESSIONS * ppl.length; i++) {
    const day = addDays(today, -i * 2 - 1)
    const w = ppl[i % 3]
    // `i` counts backwards from today, so the newest session reads the LAST
    // entry of each weight array. Getting this the wrong way round produces a
    // journal that deloads every week and looks plausible on the page.
    const s = PPL_SESSIONS - 1 - Math.floor(i / 3)
    // BOTH shapes, and the structured one is the point.
    //
    // The seed wrote only the legacy `sets` strings ("Squat 5x5 @ 100kg"),
    // which is not what the app has written for a long time — `Gym.finish`
    // produces `setRows`. So every `setRows` path in the analytics ran on its
    // string-parsing fallback in the demo and the primary path was exercised
    // by no gate at all, and `lastSessionOfSplit` — which refuses to guess a
    // weight from a legacy string — rendered empty for everybody.
    //
    // Same shape as the unseeded `data.cycle` finding one pass earlier: a
    // demo that produces an older shape than the app writes is a demo that
    // tests the wrong branch. `sets` stays because real journals still hold
    // it and the fallback must keep working.
    const setRows: WorkoutSet[] = w.lifts.flatMap((l) => {
      const [count, reps] = l.scheme.split('x').map(Number)
      return Array.from({ length: count }, (_, k) => ({
        exercise: l.name,
        weight: l.weights[s],
        // The last set of a straight-sets block is where reps fall off, which
        // is the shape the "did the last set hold" read is looking for.
        reps: k === count - 1 && rand() > 0.5 ? Math.max(1, reps - 1) : reps,
        kind: 'working' as const,
      }))
    })
    j.workouts.push({
      id: uid('w'), date: day, activity: w.split, split: w.split,
      durationMin: 55 + Math.floor(rand() * 20),
      sets: w.lifts.map((l) => `${l.name} ${l.scheme} @ ${l.weights[s]}kg`),
      setRows,
      rpe: 7 + Math.floor(rand() * 3), notes: '',
    })
  }
  for (let i = 29; i >= 0; i -= 3) {
    j.bodyMetrics.push({ date: addDays(today, -i), weight: Math.round((78 - i * 0.05 + (rand() - 0.5)) * 10) / 10, measurements: {} })
  }
  j.routines = [
    { id: uid('rt'), name: 'My Push', split: 'push', exercises: ['Bench Press', 'Overhead Press', 'Lateral Raise', 'Dip'] },
  ]
  // ── Pickleball sessions (last ~30 days) ──
  /* `pk` counts the sessions actually pushed, and the opponent branches key
     off IT rather than off `i`.

     `i` steps by 3 from 1, so `i % 3` is **always 1** — two of the three
     opponent branches below had been unreachable since they were written,
     and every seeded session got the same free-text pair. A dead branch in
     the SEED is the quiet version of this file's own recurring trap: the
     page could not render what the seed never produced, so no gate ever saw
     it. Counting pushes fixes the distribution without drawing from `rand()`,
     which would rewrite every number downstream. */
  let pk = 0
  for (let i = 1; i <= 30; i += 3) {
    if (rand() > 0.35) {
      const won = 1 + Math.floor(rand() * 4)
      const lost = Math.floor(rand() * 3)
      j.pickleball = j.pickleball ?? []
      pk += 1
      j.pickleball.push({
        id: uid('pk'), date: addDays(today, -i), format: rand() > 0.3 ? 'doubles' : 'singles',
        gamesWon: won, gamesLost: lost, durationMin: 45 + Math.floor(rand() * 45),
        partner: rand() > 0.5 ? 'Sam' : 'Mara', rpe: 5 + Math.floor(rand() * 4),
        /*
         * WHERE, AGAINST WHOM, AT WHAT LEVEL, AND FOR HOW MANY POINTS.
         *
         * The seed wrote a score, a duration, a partner and an RPE, and
         * nothing else — so `venueStats`, `opponentRecords`, `levelMatchup`,
         * `pointDifferential` and `scoringStats` all returned empty and the
         * five cards that render only when they are non-empty had never been
         * drawn by anything: **Opponents showed 1 card of 4 and Performance 7
         * of 9**, at five themes and two viewports, on every gate run. Same
         * trap as the events that were all in the past — a branch the seed
         * never takes cannot fail.
         *
         * NOT on every row. A location on all of them makes "where do you
         * play" a single bar; a level on all of them makes the matchup table
         * one line. The gaps are the point: `recentThenFrequent` is supposed
         * to be asked for the court you went to last, and the log form's chips
         * are supposed to have something to leave out.
         */
        /* DERIVED FROM `i`, NOT FROM `rand()`, and that is not a style
           choice. The whole seed draws from ONE deterministic stream, so four
           extra `rand()` calls inside this loop shift every number drawn after
           it — the cycle fixture's coverline moved 97.41 → 97.42 and
           `cycleSnapshot.test.ts` went red on a change that never touched
           temperatures. A seeded generator is a shared resource: take from it
           in a new place and you have rewritten everything downstream. */
        location: pk % 4 === 0 ? undefined : pk % 8 < 4 ? 'Riverside Courts' : 'Eastside Rec',
        /* ONE BRANCH USES THE TWO-FIELD SHAPE, so the pair path is actually
           rendered by the gates rather than being a branch the seed never
           takes — this file's own recurring trap. The other two stay as the
           free text every session already in the wild carries, which is also
           what keeps `opponentLabel`'s fallback exercised.

           Derived from `i`, not from a fresh `rand()`: taking from the shared
           stream in a new place rewrites every number drawn after it, which
           once failed a cycle-temperature snapshot from a pickleball edit. */
        opponent: pk % 3 === 0 ? 'Dan' : pk % 3 === 1 ? 'The Thursday pair' : undefined,
        opponent2: pk % 3 === 0 ? 'Priya' : undefined,
        level: pk % 5 === 0 ? '4.0' : pk % 5 === 2 ? '3.5' : undefined,
        /* Points only where a score was kept, and consistent with the games:
           a won game is 11-ish points for, a lost one 11-ish against. A seed
           that drifts from its own score teaches the page to show a margin
           nobody played. */
        ...(i % 3 !== 2
          ? {
            scoring: '11' as const,
            pointsFor: won * 11 + (i % 5) - 2,
            pointsAgainst: lost * 11 + (i % 4) - 1,
          }
          : {}),
        /*
         * Some carry a note, some do not. The Coaching week record renders the
         * note only when there is one, so a seed where every row has one never
         * exercises the other branch — the latte-yellow trap in CLAUDE.md, one
         * field over. Measured: 2 noted of the 5 seeded sessions, and both of
         * them fall in week 3 — the week the roadmap opens on.
         *
         * WHICH note is picked by the loop index, not by the rng. Drawing both
         * the presence and the index from the same weak stream collided — at
         * `> 0.25` all five rows were noted and only **three** of the six
         * strings appeared, two of them twice, which reads as a bug in the
         * seed. The index is deterministic and the presence is random.
         */
        notes: randNote() > 0.45 ? PICKLE_NOTES[Math.floor(i / 3) % PICKLE_NOTES.length] : '',
      })
    }
  }
  j.settings.pickleballGoalGames = 12

  /**
   * THE 12-WEEK COACHING PROGRAM, STARTED — because the seed never started it.
   *
   * `coachingStart` and `coachingWeeksDone` were both unset, so the Coaching
   * page's entire act was the `!start` branch: "Commit to 12 weeks" and a
   * roadmap of twelve identical untaken rows. The progress bar, the green done
   * chips, the `· now` week and the resume-at-first-unfinished default had
   * never been rendered by anything — `npm run a11y` visits this page at five
   * themes and two viewports and could not fail on any of them. The unseeded
   * `data.cycle` finding in CLAUDE.md, applied to a settings-held program.
   *
   * **These three numbers were measured against the seeded sessions, not
   * chosen.** The pickleball loop produces only **five** sessions and they fall
   * in days −10 … −25, so the week boundaries decide which branch of the week
   * record each row renders. At day −37 the program is in week 6 and the
   * per-week session counts are `0,1,2,2,0,0,0,0,0,0,0,0`:
   *
   * - week 1 predates every seeded session → the "no sessions logged for these
   *   days" branch renders, which a seed covering every week could not show
   * - weeks 2–4 have play to join, with notes of their own to read back
   *
   * Two weeks done, not four, so the roadmap's open-on-first-unfinished default
   * lands on **week 3** — which has two sessions and a note, rather than on an
   * empty week. The first draft used four and opened on week 5, where the
   * demo's own landing panel was the empty branch. Weeks 3 and 4 having play
   * while being unticked is also the honest state: you played, you have not
   * marked the week off yet.
   *
   * If the pickleball seed ever changes its dates or its count, re-measure
   * these — `demo.test.ts` asserts both branches stay reachable but cannot know
   * which one you land on.
   */
  j.settings.coachingStart = addDays(today, -37)
  j.settings.coachingWeeksDone = [1, 2]
  // Notes on three weeks of four, so a week with play and no note has to render
  // too, and so does a week with neither.
  j.settings.coachingWeekNotes = {
    '2': 'Serve target drill: 7/10 in the back third, not 9. Return depth is the weaker half.',
    '3': 'Return-and-rush is landing — reached the line on 8 of 10. Split-step still late.',
    '4': 'Straight dink rally hit 25 twice. Paddle still drifting below the net on the backhand side.',
  }

  /**
   * PRACTICE TICKS, because `settings.practiceLog` is a field a page renders
   * and an unseeded field is one no gate has ever drawn.
   *
   * Three shapes on purpose, because the control draws each differently and
   * two of them are the ones that must not look alike:
   *
   * - `drill:figure-8` — ticked TODAY, so the green "Drilled today" state is
   *   on screen for every `npm run a11y` scan at every theme.
   * - `drill:return-and-rush` and `shot:third-shot-drop` — done before, not
   *   today, so the `3× · Tue, Oct 6` state renders. That is "you did this,
   *   just not today", which must never render as "never done".
   * - everything else absent, which is the third state.
   *
   * The keys are written through `practiceKey` rather than typed by hand: a
   * literal `'drill:figure-8'` here would keep passing after the slug rules
   * changed and the seed would quietly stop lining up with the page.
   */
  /**
   * A DUPR HISTORY, because `settings.duprLog` was a field with two readers
   * and no seed.
   *
   * `pickleball.ts` has drawn a rating trend from it since it was written and
   * the Coaching ladder now marks the rung you are standing on from it — and
   * neither had ever been rendered with data by any gate, at any theme, on any
   * viewport. Same unseeded-domain trap as `data.cycle` and the pull-up
   * history before it.
   *
   * Three points, rising, landing at 3.4 — inside the Intermediate band
   * (3.25–3.75) on purpose. A rating that sat on a band edge would make the
   * ladder's marked rung depend on whether the comparison is inclusive, which
   * is a test's job to pin down and a seed's job not to depend on.
   */
  j.settings.duprLog = [
    { date: addDays(today, -94), rating: 3.11 },
    { date: addDays(today, -52), rating: 3.26 },
    { date: addDays(today, -13), rating: 3.4 },
  ]

  j.settings.practiceLog = {
    [practiceKey('drill', 'Figure-8')]: [today],
    [practiceKey('drill', 'Return-and-rush')]: [addDays(today, -16), addDays(today, -9), addDays(today, -2)],
    [practiceKey('shot', 'Third-shot drop')]: [addDays(today, -11), addDays(today, -4)],
    [practiceKey('shot', 'Dink')]: [addDays(today, -1)],
  }

  /**
   * HOME WORKOUTS, because the page that renders them had never been rendered
   * with any.
   *
   * `activity: 'homeWorkout'` was a domain the seed skipped, so Home Workout's
   * analytics strip, its 26-week calendar and its entire history list were the
   * `{sessions.length === 0}` branch at every theme and viewport the gates
   * visit. The exact family as the unseeded `data.cycle` this file already
   * records: a card that never renders cannot fail, and three of this page's
   * four zone-3 sections were in that state.
   *
   * Set lines are written in the same `Name reps` shape `logSession` writes, so
   * the history read-back is exercising the real format rather than a tidier
   * one. The movement names come from `HOME_EXERCISES` so a renamed movement
   * cannot leave the seed pointing at nothing.
   *
   * `rand3` is its own stream, per the rule on `rand2` above: new field, new
   * stream, so no previously pinned number moves.
   */
  const rand3 = rng(2026)
  const HOME_PICKS = ['pushup', 'squat', 'reverselunge', 'plank', 'glutebridge', 'superman', 'bicycle', 'burpee', 'invertedrow', 'deadbug']
    .flatMap((id) => HOME_EXERCISES.filter((e) => e.id === id))
  for (let i = 2; i <= 70; i += 3) {
    if (rand3() > 0.3) {
      const n = 4 + Math.floor(rand3() * 3)
      const picked = HOME_PICKS.filter(() => rand3() > 0.4).slice(0, n)
      if (picked.length === 0) continue
      // `randSub`, not `rand3` — drawing from this block's own stream would
      // shift every home-workout value after it, which is the trap the
      // `rand2` note above exists for.
      const hwKinds = kindsFor('homeWorkout')
      j.workouts.push({
        id: uid('w'), date: addDays(today, -i), activity: 'homeWorkout',
        subActivity: hwKinds[Math.floor(randSub() * hwKinds.length)],
        durationMin: 18 + Math.floor(rand3() * 25),
        sets: picked.map((e) => `${e.name} ${e.reps}`),
        // Through the same helper `logSession` calls, so the seed cannot hold
        // its own opinion of the stored shape — the mistake that made the
        // pull-up page's data module go dead.
        setRows: homeSetRows(picked),
        rpe: 5 + Math.floor(rand3() * 4),
        notes: rand3() > 0.6 ? 'Living-room session, no kit.' : '',
      })
    }
  }

  /**
   * PULL-UP SESSIONS — a domain the seed reached zero of.
   *
   * `views/Pullups.tsx` filters `workouts` on `activity === 'pullups'`, and the
   * generic workout block above draws from `['run','strength','yoga','walk',
   * 'cycle']`, so that filter matched **nothing**. Measured on the shipped
   * build at `?demo=1`: the history list rendered its empty frame at 47px, the
   * summary strip read `0 · 0 · 0`, the heatmap drew 84 blank cells and the
   * whole review zone — which the a11y gate visits at five themes and two
   * viewports on every run — had never once been rendered with a session in
   * it. Exactly the unseeded-`data.cycle` trap in CLAUDE.md, one domain over.
   *
   * Written through `setLines`, not as hand-typed strings, so the stored shape
   * cannot drift from what the form writes and `repsOf` reads back.
   */
  for (let i = 56; i >= 0; i--) {
    const dow = fromISODay(addDays(today, -i)).getDay()
    // Mon/Wed/Fri/Sat, and not every one of them — a seed where the schedule is
    // never missed cannot show you what a missed week looks like.
    if (![1, 3, 5, 6].includes(dow)) continue
    if (randPull() > 0.82) continue
    const date = addDays(today, -i)
    // A climbing top set: 7 eight weeks ago, 9 now.
    //
    // The numbers are not arbitrary. `pullupAbility` reads the BEST SINGLE SET
    // and Novice is 1–5 with a training set of **1**, so a seed topping out at
    // 5 opened the page on "1 rep/set · Ladder 1 · Pyramid 1" — a calculator
    // printing 1 three times, which reads as broken rather than as beginner.
    // Topping out at 9 lands on Intermediate+ (9–12, training set 3), where a
    // ladder is 1,2,3 and a pyramid is 1,2,3,2,1 and the panel shows what it
    // is for.
    const top = 7 + Math.floor((56 - i) / 28)
    const method = randPull() > 0.55 ? (randPull() > 0.5 ? 'ladder' : 'pyramid') : 'straight'
    const rounds = method === 'straight' ? 4 : 2 + Math.floor(randPull() * 2)
    j.workouts.push({
      id: uid('w'), date, activity: 'pullups',
      durationMin: 10 + Math.floor(randPull() * 16),
      sets: setLines(repScheme(method, top, rounds)),
      rpe: 7 + Math.floor(randPull() * 3),
      // Roughly a third noted, because "nothing written" is the common case
      // and a list where every row has prose never renders the bare one.
      notes: randPull() > 0.68 ? PULL_NOTES[Math.floor(randPull() * PULL_NOTES.length)] : '',
    })
  }

  /**
   * SPORT SESSIONS — the mode Fitness offers and the seed had never written.
   *
   * `LOGGABLE_MODES` is `['cardio', 'sport']`, so Fitness's toggle has two
   * positions; `sessionsInMode(data, 'sport')` reads `workouts` whose activity
   * derives that mode, and the generic block above draws only from
   * `['run','strength','yoga','walk','cycle']`. Pickleball sessions live in
   * `data.pickleball`, which is a different collection entirely. So the Sport
   * half of this page had **no rows at all**.
   *
   * Measured on the shipped build at `?demo=1`, 1440×900: cardio's review zone
   * was 553px and **sport's was 47px** — a single empty frame under a 612px
   * form — at every theme and both viewports, on every gate run, for the life
   * of the page. Third instance of the unseeded-domain trap in CLAUDE.md after
   * `data.cycle` and `activity: 'pullups'`, and the cheapest to have caught:
   * the toggle is right there in zone 1.
   *
   * `sport` rather than `pickleball`: logging a pickleball session here as well
   * as on its own page would seed the same game into two collections and make
   * every total disagree with itself.
   */
  const SPORT_KINDS = kindsFor('sport')
  for (let i = 70; i >= 0; i--) {
    const dow = fromISODay(addDays(today, -i)).getDay()
    // Tuesday and Sunday, missed about one week in six — a seed that never
    // misses cannot show what a gap looks like, and the cadence card and the
    // lapse sentence are both about gaps.
    if (![2, 0].includes(dow)) continue
    if (randSport() > 0.84) continue
    j.workouts.push({
      id: uid('w'), date: addDays(today, -i), activity: 'sport',
      subActivity: SPORT_KINDS[Math.floor(randSport() * SPORT_KINDS.length)],
      durationMin: 45 + Math.floor(randSport() * 46),
      sets: [],
      rpe: 5 + Math.floor(randSport() * 5),
      notes: '',
    })
  }

  // ── Pickleball leagues & tournaments + 75-day 3.5→4.0 plan ──
  /**
   * TWO PLAYED, AND ONE STILL TO COME.
   *
   * Every event here was in the PAST, so `upcomingEvents` returned empty and
   * the whole Upcoming-events card — the countdown, the prep checklist inside
   * it, and the `event` rule in `nextStep` — rendered for nobody. Not a bug
   * anybody could see: the card is conditional, so a page with no future event
   * simply has one card fewer, and every browser gate therefore scanned a
   * Competition panel with a third of it missing. Same family as the unseeded
   * `data.cycle` and the pull-up sessions the seed never wrote: a branch the
   * seed never takes cannot fail.
   *
   * Dated +9 days on purpose. Inside `nextStep`'s fourteen-day window so the
   * sentence at the top of the page can be the event one, and outside the
   * `soon` threshold (≤1 day) so the card renders its ordinary state rather
   * than its alarm — the alarm is reachable by moving the clock, the ordinary
   * state is what a screenshot should show.
   */
  j.pickleballEvents = [
    { id: uid('pke'), date: addDays(today, -21), name: 'Spring Open', kind: 'tournament', format: 'pool-play', division: '3.5 Mixed Doubles', wins: 4, losses: 2, placement: 'Bronze', partner: 'Maya' },
    { id: uid('pke'), date: addDays(today, -7), name: 'Tuesday Night Ladder', kind: 'league', format: 'ladder', division: '3.5–4.0', wins: 3, losses: 1, placement: '2nd of 8' },
    { id: uid('pke'), date: addDays(today, 9), name: 'Riverside Autumn Open', kind: 'tournament', format: 'pool-play', division: '3.5 Mixed Doubles', partner: 'Mara' },
  ]
  j.settings.pickleballPlanStart = addDays(today, -22) // mid-plan, ~phase 2

  /**
   * A REAL SLUMP, because the generator could not produce one.
   *
   * Mood is `clamp(sleep − 1 + (rand()×3 − 1.5))` over `sleep ∈ 5…9`, so its
   * arithmetic floor is **3** and 90 days of it produced exactly **two** days at
   * or below 3. `moodBandRisk`'s Low band (0–3) therefore held 2 days at a
   * **100% lapse rate** — the most alarming number on the page, standing on two
   * observations, and the card's own "not enough yet" guard suppressing the one
   * band a reader would look at first. A guard that fires on every run is
   * indistinguishable from a chart that does not work.
   *
   * So: a three-day slump and two scattered bad days, written over whatever the
   * generator produced. Everyone has a handful of 1s and 2s in three months; a
   * demo whose worst day is a 3 is the unrealistic one. The slump is
   * deliberately NOT placed on a lapse day — the lag chart must show a shape
   * the data really has, not one this block drew by hand.
   */
  const SLUMP: [number, number][] = [[-62, 2], [-61, 1], [-60, 2], [-44, 3], [-13, 2]]
  for (const [offset, mood] of SLUMP) {
    const day = addDays(today, offset)
    const m = j.metrics.find((x) => x.date === day)
    if (!m) continue
    m.mood = mood
    m.stress = clamp(10 - mood + 1)
    m.moodReasons = offset === -44 ? ['illness'] : ['slept-badly', 'work-stress']
  }

  // ── Streak (abstinence) demo: a 16-day live run with prior resets + urges ──
  /**
   * Sundays, anchored to the run date.
   *
   * The quantified day log's headline reading is "Sundays average ten", and a
   * weekday pattern seeded at fixed day-offsets from `today` lands on a
   * different weekday every day of the week — so the demo would show a peak on
   * whichever weekday the gate happened to run, and the one thing the card
   * claims would be a coincidence. Anchoring to the most recent Sunday makes it
   * true on every run.
   */
  const lastSunday = addDays(today, -fromISODay(today).getDay())
  const sunday = (n: number) => addDays(lastSunday, -7 * n)
  /**
   * The addiction ids are hoisted so `urgeLog` can point at them.
   *
   * Without this the seed could only give urges a free-text trigger, and the
   * feedback ledger — which joins on `addictionId` — would show every seeded
   * urge as "unattributed" while the rows it exists to fill read zero. A demo
   * that cannot render the feature is the trap this file's own comments warn
   * about, one domain over.
   */
  const NICOTINE_ID = uid('ad')
  const SCROLL_ID = uid('ad')
  const PORN_ID = uid('ad')

  j.nofap = {
    startedOn: addDays(today, -16),
    best: 24,
    urgesResisted: 5,
    /**
     * `intensity` on every row, and it was missing from all three.
     *
     * `intensityStats` skips any urge with no rating, so `rated` was **0** and
     * `UrgeIntensityCard` — gated on `rated > 0` — had never been rendered with
     * data by anything: not the a11y gate, not the clip gate, not a screenshot.
     * The field is written by the urge form on every real log; only the seed
     * omitted it. Same shape as the unseeded `data.cycle` in CLAUDE.md: a card
     * that never renders cannot fail.
     *
     * Three different levels, so the distribution has a shape and a mode rather
     * than one bar three high.
     *
     * **Three of the five carry the label of a tracked addiction, and two do
     * not — deliberately.** `urgesLabelled` is the only join between an urge and
     * an addiction this model has (`UrgeWin` has an `at` timestamp and no
     * addiction field, COD-251), so the per-addiction hour clock on
     * `AddictionBreakdownCard` needs both of its branches on screen or neither
     * can fail:
     *
     * - **Doomscrolling** gets three, clustered at 10–11 PM, so that card draws
     *   a real clock with a real peak. Two of them at hour 23, because with one
     *   urge per hour the peak is a tie broken by "earliest" and the card would
     *   claim 9 PM over three equal hours.
     * - **Nicotine** gets one, today at 9:30. It was stored as `Smoking`, the
     *   old urge preset, and so matched nothing; the preset lists agree now
     *   and the join reads old spellings through `urgeName` (2026-12-22, DEMO
     *   26). The "no urge carries this label" branch is no longer seeded, so
     *   `NoFap.test.tsx` strips the Nicotine rows and asserts it there.
     *
     * The coverage line stays a real fraction, not 100%: most urges carry a
     * situation ("Work stress") rather than an addiction's name.
     */
    /**
     * …and the log spanned **two days out of ninety**, which is the other half
     * of the same problem. Anything that joins an urge to the day it happened
     * on — `moodBandRisk`, which asks whether an urge is rated more intense on
     * a low day — had at most two days of mood to join to, so two of its three
     * bands reported `intensity: null` and the column the card exists for was
     * blank however much else was seeded. Spread across eight weeks now, with
     * the intensities leaning up on the low-mood days rather than assigned at
     * random: a seed with no relationship in it makes a working chart look
     * broken, which is indistinguishable from a broken one.
     */
    urgeLog: [
      { id: uid('u'), date: addDays(today, -6), at: `${addDays(today, -6)}T23:05:00`, trigger: 'Doomscrolling', intensity: 4, addictionId: SCROLL_ID },
      { id: uid('u'), date: addDays(today, -3), at: `${addDays(today, -3)}T23:40:00`, trigger: 'Doomscrolling', intensity: 5, addictionId: SCROLL_ID },
      /* Two of these sit on the slump days seeded above (−61, −13) on purpose:
         `moodBandRisk`'s Low row had **zero** urges and therefore a dash in the
         intensity column — the single cell the card exists to fill. Put there by
         hand, like the Nicotine trend and the Sunday peak, because a demo has to
         contain the pattern it claims to reveal. */
      { id: uid('u'), date: addDays(today, -61), at: `${addDays(today, -61)}T23:40:00`, trigger: 'Alone in the evening', intensity: 5, halt: ['lonely', 'tired'], technique: 'delay', addictionId: SCROLL_ID, stress: 4 },
      { id: uid('u'), date: addDays(today, -41), at: `${addDays(today, -41)}T21:15:00`, trigger: 'Work stress', intensity: 4, halt: ['tired'], technique: 'surf', addictionId: NICOTINE_ID, stress: 5 },
      { id: uid('u'), date: addDays(today, -33), at: `${addDays(today, -33)}T13:20:00`, trigger: 'Boredom', intensity: 2, technique: 'delay', addictionId: SCROLL_ID },
      { id: uid('u'), date: addDays(today, -24), at: `${addDays(today, -24)}T22:50:00`, trigger: 'Doomscrolling', intensity: 4, halt: ['tired'], technique: 'halt', addictionId: SCROLL_ID },
      { id: uid('u'), date: addDays(today, -13), at: `${addDays(today, -13)}T20:05:00`, trigger: 'Argument at home', intensity: 5, halt: ['angry', 'lonely'], technique: 'reach-out', addictionId: SCROLL_ID, stress: 5 },
      { id: uid('u'), date: addDays(today, -9), at: `${addDays(today, -9)}T11:45:00`, trigger: 'After a meal', intensity: 1, technique: 'surf', addictionId: NICOTINE_ID },
      { id: uid('u'), date: addDays(today, -1), at: `${addDays(today, -1)}T22:10:00`, trigger: 'Doomscrolling', intensity: 2, addictionId: SCROLL_ID, technique: 'delay' },
      { id: uid('u'), date: today, at: `${today}T09:30:00`, trigger: 'Nicotine', intensity: 4, addictionId: NICOTINE_ID, halt: ['tired'], technique: 'delay' },
      { id: uid('u'), date: today, at: `${today}T14:05:00`, trigger: 'Porn', intensity: 3 },

      /**
       * URGES THAT ENDED THE OTHER WAY.
       *
       * `contrastOutcomes` needs at least three rows on BOTH sides before it
       * says anything, so a seed with only wins renders an empty section and
       * the feature reads as broken. These carry the pattern the comparison
       * exists to find — loneliness and a stronger urge on the nights it went
       * the other way — because a demo that contains no relationship makes a
       * working analysis look like a broken one.
       */
      { id: uid('u'), date: addDays(today, -30), at: `${addDays(today, -30)}T23:55:00`, trigger: 'Doomscrolling', intensity: 5, halt: ['lonely', 'tired'], addictionId: SCROLL_ID, outcome: 'followed', stress: 4 },
      { id: uid('u'), date: addDays(today, -22), at: `${addDays(today, -22)}T00:40:00`, trigger: 'Could not sleep', intensity: 5, halt: ['lonely'], addictionId: SCROLL_ID, outcome: 'followed', stress: 3 },
      { id: uid('u'), date: addDays(today, -15), at: `${addDays(today, -15)}T23:20:00`, trigger: 'Empty evening', intensity: 4, halt: ['lonely', 'tired'], addictionId: SCROLL_ID, outcome: 'followed', stress: 4 },
      { id: uid('u'), date: addDays(today, -7), at: `${addDays(today, -7)}T22:30:00`, trigger: 'Doomscrolling', intensity: 5, halt: ['lonely'], addictionId: SCROLL_ID, outcome: 'followed', stress: 5 },
    ],
    plans: [
      { id: uid('tp'), addiction: 'Nicotine', trigger: 'after meals', coping: 'Brush teeth, chew gum, 5-min walk' },
      { id: uid('tp'), addiction: 'Doomscrolling', trigger: 'in bed at night', coping: 'Phone charges in another room; read instead' },
    ],
    // `count` on two of the three: a lapse day can carry a quantity, and a row
    // without one still reads as "once". Both branches of `count ?? 1` are
    // therefore on screen, which is the only way the gates see either.
    relapses: [
      { id: uid('r'), date: addDays(today, -58), trigger: 'Stress', note: 'Rough day at work — defaulted to the old pattern.', count: 3 },
      { id: uid('r'), date: addDays(today, -40), trigger: 'Boredom', note: 'Late night, nothing to do.' },
      { id: uid('r'), date: addDays(today, -16), trigger: 'Stress', note: 'Need an if-then plan for stressful evenings.', count: 2 },
    ],
    /**
     * Two tracked addictions, and the seed had **none** — so
     * "Per-addiction streaks" rendered its empty state on every gate run, and
     * `addictionStats`, the per-addiction cost field and now the day log had
     * never been rendered with data by anything. Same shape as the unseeded
     * `data.cycle` in CLAUDE.md, one level down.
     *
     * Nicotine carries counts (and a falling trend, heaviest on Sundays);
     * Doomscrolling deliberately does not, so `hasLapseQuantity` has a false
     * case on the page and the "how many" card has to justify its own presence.
     */
    addictions: [
      {
        id: NICOTINE_ID, name: 'Nicotine', startedOn: today, best: 11, costPerDay: 9, unit: 'cigarettes',
        // Eight weeks of Sundays, because the trend card's window is eight
        // weeks: seeded over six it read **rising** for a sequence that falls
        // 14 → 8, since the two empty leading buckets dragged the first half's
        // average below the second's. A trend seeded shorter than the window it
        // is read through tells the opposite story, confidently.
        relapses: [
          { id: uid('r'), date: sunday(7), trigger: 'Drinks out', note: '', count: 18 },
          { id: uid('r'), date: sunday(6), trigger: 'Drinks out', note: '', count: 16 },
          { id: uid('r'), date: sunday(5), trigger: 'Drinks out', note: '', count: 14 },
          { id: uid('r'), date: sunday(4), trigger: 'Drinks out', note: '', count: 12 },
          { id: uid('r'), date: addDays(sunday(4), 3), trigger: 'Work stress', note: '', count: 4 },
          { id: uid('r'), date: sunday(3), trigger: 'Drinks out', note: '', count: 11 },
          { id: uid('r'), date: sunday(2), trigger: 'Family lunch', note: '', count: 9 },
          { id: uid('r'), date: addDays(sunday(2), 2), trigger: 'After a meal', note: '', count: 3 },
          { id: uid('r'), date: sunday(1), trigger: 'Family lunch', note: '', count: 8 },
          { id: uid('r'), date: today, trigger: 'After a meal', note: '', count: 4 },
        ],
      },
      {
        /**
         * PORN · the unquantified case, deliberately.
         *
         * `hasLapseQuantity` gates a whole card, and a seed where every streak
         * carries an amount never exercises its false branch — `demo.test.ts`
         * asserts one stays bare for exactly that reason. Doomscrolling used to
         * be it, and could not stay once its unit became minutes: a bare
         * `count ?? 1` would have meant ONE MINUTE of scrolling, which is a
         * default value rendered as a measurement.
         *
         * So the false case moves to a streak where "once, unquantified" is a
         * truthful reading rather than an artefact.
         */
        id: PORN_ID, name: 'Porn', startedOn: addDays(today, -11), best: 24, unit: 'times',
        relapses: [
          { id: uid('r'), date: addDays(today, -34), trigger: 'Alone, late', note: '' },
          { id: uid('r'), date: addDays(today, -11), trigger: 'Could not sleep', note: '' },
        ],
      },
      {
        id: SCROLL_ID, name: 'Doomscrolling', startedOn: addDays(today, -4), best: 9, unit: 'minutes',
        relapses: [
          { id: uid('r'), date: addDays(today, -19), trigger: 'In bed', note: '', count: 95 },
          { id: uid('r'), date: addDays(today, -4), trigger: 'In bed', note: '', count: 140 },
        ],
      },
    ],
  }

  /* ── Developer focus sessions (Focus view) ──
     **Nineteen days became twelve weeks, and that is a bug fix rather than more
     data for its own sake.** The page reads `deepWorkHeatmap(data, today, 26)`
     — 182 cells — and the seed lit up ten of them, so the signature visual on
     the page had never been seen with more than three sparse columns. Same for
     `weeklyVolume` (12 rolling weeks against 3 with anything in them) and
     `focusByDuration`, whose `60 + rand()*180` could never produce a session
     under 30 or between 30 and 60 minutes: **two of five bands were structurally
     unreachable**, which is the "a branch the seed never takes cannot fail"
     trap aimed at a chart axis instead of a colour.

     So durations now come from a spread that covers every band, and the focus
     score is correlated with the block length and anti-correlated with
     interruptions — because the findings on this page are *about* those
     relationships, and a seed of independent uniforms makes every one of them
     report "no pattern" no matter how the maths is written. A demo that cannot
     exhibit the finding cannot test the finding. */
  /**
   * THE MOOD↔LAPSE RELATIONSHIP, SEEDED ON PURPOSE.
   *
   * This has to run *after* `j.nofap`, because it reads the lapse days out of it.
   *
   * Without it the demo's flagship chart — mood at day −3…+3 around a lapse —
   * showed whatever the PRNG happened to line up. Measured on two different run
   * dates: a **5.1 against 5.7** gap on one and a **5.6 against 5.8** gap on
   * the next, because the primary streak's relapses sit at fixed day offsets
   * while the per-addiction ones are anchored to Sundays, so the whole geometry
   * re-shuffles with the weekday the demo is loaded on. A flagship chart whose
   * finding depends on the calendar is indistinguishable from one that does not
   * work — the same reason `sunday(n)` exists twenty lines above, and the same
   * reason the Nicotine counts are hand-written into a falling sequence rather
   * than rolled.
   *
   * So: **−2 on the lapse day, −1 on the day before.** A shape, not a cliff. It
   * gives the lag curve the reading it exists to make legible ("mood sagged into
   * it and bottomed on the day") while leaving days +1…+3 at the journal's own
   * level, so the *other* reading — the drop coming after — is visibly not what
   * this data says. Both halves matter: a demo that dips symmetrically teaches
   * nothing, because the whole point of the chart is that the two sides mean
   * different things.
   *
   * An upward reason is stripped from a dipped day, because "exercised" on a
   * mood-3 lapse day is the demo contradicting itself — the failure mode the
   * `mood <= 6` guard in `moodReasonsFor` exists for.
   *
   * This is a demo containing the pattern it claims to reveal. It is not a claim
   * that the pattern is in anyone's real journal, and the cards say so on screen:
   * every one states its n and none of them uses a causal verb.
   */
  for (const day of lapseDays(j)) {
    for (const [offset, drop] of [[0, 2], [-1, 1]] as const) {
      const m = j.metrics.find((x) => x.date === addDays(day, offset))
      if (!m || m.mood == null) continue
      m.mood = clamp(m.mood - drop)
      if (m.stress != null) m.stress = clamp(m.stress + drop)
      const kept = (m.moodReasons ?? []).filter((r) => r !== 'exercised' && r !== 'good-news')
      m.moodReasons = kept.length ? kept : ['work-stress']
    }
  }

  // ── Developer focus sessions (Focus view) ──
  const projects = ['bujo', 'pickleball-vision', 'work', 'side-project']
  const langs = [['typescript', 'react'], ['python'], ['typescript'], ['go', 'rust']]
  /* Every band `focusByDuration` declares, so none of the five is dead. */
  const blocks = [20, 25, 45, 50, 75, 90, 110, 150, 180]
  j.devSessions = []
  for (let i = 0; i <= 83; i++) {
    const date = addDays(today, -i)
    const wd = new Date(date + 'T00:00').getDay()
    // Weekends are thinner, which is what makes `minutesByWeekday` and the
    // weekday finding say something rather than draw seven equal bars.
    if (rand() > (wd === 0 || wd === 6 ? 0.75 : 0.35)) continue
    const li = Math.floor(rand() * langs.length)
    const durationMin = blocks[Math.floor(rand() * blocks.length)]
    const interruptions = Math.floor(rand() * 4)
    // Longer blocks run deeper, interruptions cost about a point each. Clamped
    // to the 0–10 the type promises.
    const focus = Math.max(1, Math.min(10, Math.round(4 + durationMin / 45 - interruptions * 0.9 + rand())))
    j.devSessions.push({
      id: uid('dv'), date, durationMin,
      project: projects[li], focus, stress: Math.max(0, Math.min(10, Math.round(2 + interruptions + rand() * 2))),
      interruptions, tags: langs[li], notes: '',
    })
  }

  /* FILL ANY ROLLING WEEK THE LOOP LEFT EMPTY.

     The loop above keeps ~3 days a week at random, against a threshold that
     depends on each day's WEEKDAY — and `weeklyVolume` draws twelve ROLLING
     7-day buckets whose boundaries move with the calendar. So whether all
     twelve are non-empty depended on what day of the week it was:
     `demo.test.ts`'s “fills every rolling week” went red overnight on
     2026-10-08 with bucket 9 (Sep 18–24) empty, on a commit that had been
     green. A chart that promises no gaps needs a seed that GUARANTEES none;
     widening the window or re-rolling only moves the odds.

     A SECOND PASS on its OWN STREAM rather than a condition inside the loop.
     Forcing a day inside it would run that day’s four body draws where it
     previously ran none, shifting `rand()` for everything after — which is
     exactly the trap `randSub`'s docstring records, and it is not theoretical:
     the first attempt did this and moved an unrelated pinned value in
     `cycleSnapshot.test.ts` (coverline 97.41 → 97.42). The loop above is now
     byte-identical to before this change.

     `weeklyVolume` buckets day `-back*7` into bucket `back`, so one session on
     each `i % 7 === 0` is exactly one per bucket. Only added where the bucket
     is genuinely empty, so a seed that already covers a week is left alone. */
  const randFill = rng(7007)
  for (let back = 0; back < 12; back++) {
    const end = addDays(today, -back * 7)
    const start = addDays(end, -6)
    if (j.devSessions.some((s) => s.date >= start && s.date <= end)) continue
    const li = Math.floor(randFill() * langs.length)
    const durationMin = blocks[Math.floor(randFill() * blocks.length)]
    const interruptions = Math.floor(randFill() * 4)
    const focus = Math.max(1, Math.min(10, Math.round(4 + durationMin / 45 - interruptions * 0.9 + randFill())))
    j.devSessions.push({
      id: uid('dv'), date: end, durationMin,
      project: projects[li], focus,
      stress: Math.max(0, Math.min(10, Math.round(2 + interruptions + randFill() * 2))),
      interruptions, tags: langs[li], notes: '',
    })
  }

  /* ── Typing practice (Focus view) ──
     **This domain was never seeded at all.** `data.typingSessions` was written
     by nothing, so the whole Typing subject — best/avg WPM, the weekday goal
     bar, the 14-day WPM line and the recent-drills list — had never been
     rendered with data by any gate, at any theme or viewport. `page-census`
     reported `focus · charts 0` on a page holding a Recharts `LineChart`,
     because that chart is behind `wpmCount >= 2` and the count was always zero.
     Exactly the `data.cycle` hole in CLAUDE.md, one domain over.

     Weekdays only, with WPM drifting up, so `typingStreak` and the goal bar
     have a real answer and the trend line has a direction. */
  j.typingSessions = []
  const sources = ['Monkeytype', 'keybr', 'TypingClub', '10FastFingers']
  for (let i = 41; i >= 0; i--) {
    const date = addDays(today, -i)
    const wd = new Date(date + 'T00:00').getDay()
    if (wd === 0 || wd === 6) continue
    if (rand() > 0.8) continue // the occasional skipped day, so the streak is earned
    j.typingSessions.push({
      id: uid('ty'), date,
      durationMin: [10, 15, 20, 25, 30][Math.floor(rand() * 5)],
      // 62 → ~78 wpm over six weeks, plus day-to-day noise.
      wpm: Math.round(78 - (i / 42) * 16 + (rand() - 0.5) * 6),
      accuracy: Math.round(94 + rand() * 5),
      source: sources[Math.floor(rand() * sources.length)],
    })
  }

  // ── An active 75-day challenge with a week of check-ins ──
  const chId = uid('ch')
  // The rules were 'Workout 1', 'Workout 2', 'Diet', 'Read 10pp', 'Water 1gal'
  // — terser than the real preset in `lib/challenges.ts`, and reported as
  // exactly the problem: "you only mention workout one, workout two — what kind
  // of workout should I enter here?" A demo that states its rules more vaguely
  // than the app's own preset teaches the wrong thing about the feature.
  j.challenges = [{
    id: chId,
    name: '75 Hard',
    durationDays: 75,
    startDate: addDays(today, -8),
    rules: ['45-min workout', '45-min workout (outdoor)', 'Follow the diet', 'Read 10 pages', 'Drink 1 gallon of water'],
    strict: true,
  }]
  j.challengeLog = { [chId]: {} }
  // Seeded notes, so the "what was it?" field is not an empty box nobody knows
  // is there. Only on the two workout rules — a note on "drink water" would be
  // noise, and showing it everywhere would teach that every rule wants one.
  j.challengeNotes = {}
  const INDOOR = ['Push day · 50 min', 'Pull day · 45 min', 'Legs · 55 min', 'Home workout · Full body · 45 min']
  const OUTDOOR = ['Run · Easy · 45 min', 'Walk · Rucking · 60 min', 'Cycle · 50 min', 'Pickleball · 90 min']
  for (let i = 8; i >= 0; i--) {
    const day = addDays(today, -i)
    const doneCount = rand() > 0.25 ? 5 : 3 // mostly full days
    j.challengeLog[chId][day] = Array.from({ length: doneCount }, (_, k) => k)
    j.challengeNotes[challengeRuleKey(chId, day, 0)] = INDOOR[i % INDOOR.length]
    j.challengeNotes[challengeRuleKey(chId, day, 1)] = OUTDOOR[i % OUTDOOR.length]
  }

  // ── Friends (Collections) ──
  j.friends = [
    { id: uid('fr'), name: 'Sam', birthday: '11-27', notes: 'pickleball partner', createdAt: today },
    { id: uid('fr'), name: 'Mara', birthday: addDays(today, 9).slice(5), links: ['https://example.com'], createdAt: today },
  ]

  // ── #tags on a sample of entries so the tag cloud / manager have data ──
  const TAGGED = ['#travel walk the rim', '#health meal prep', '#travel pack the van', '#work ship the release', '#health 8h sleep', '#read finish chapter 4']
  for (let i = 0; i < TAGGED.length; i++) {
    const text = TAGGED[i]
    j.entries.push({ id: uid('e'), date: addDays(today, -i * 2), type: 'note', text, status: 'open', important: false, memory: false, tags: text.match(/#[\w-]+/g)?.map((t) => t.slice(1)) ?? [], createdAt: today })
  }

  // ── Weekly goals, chosen rather than sliced ──
  //
  // This was `j.habits.slice(0, 2)`, which is an arbitrary two — and the
  // default seed's first two are **Caffeine and Sugar**. Giving those a weekly
  // *target* of 5 and 7 says "drink more coffee": the Goals page rendered
  // "Caffeine 2/5" as a goal being missed when 2 is the good outcome. Half of
  // COD-48 was that inversion; the roll-up was demoing it.
  //
  // Named, and one of each kind, so the page shows both a target you reach and
  // a cap you stay under.
  // POLARITY IS NOT SET HERE ANY MORE. It used to ride along on this table as
  // `avoid?: boolean`, which is precisely how the bug stayed hidden: Caffeine
  // and Sugar got a weekly cap and therefore a polarity, Alcohol got neither,
  // and the demo looked two-thirds right. A habit’s polarity is now declared
  // in `seedJournal`, which this builds on, so all three arrive correct and
  // this table is only about goals again.
  //
  // AND THE POSITIVES CARRY ONE TOO, which they did not until now. With only
  // Exercise and Read above the floor, "Weekly goals" on Today drew **two**
  // rings — and the two caps it also found (Caffeine, Sugar) are filtered out
  // there, because an arc filling toward a cap says "keep going". A card about
  // the week you are having is worth the width when it covers the week: the
  // five below are the demo's positive check and numeric habits, at goals a
  // real person would set rather than seven-of-seven for everything, so the
  // rings show a spread instead of a row of full circles.
  const WEEKLY_GOALS: Record<string, number> = {
    Caffeine: 5, // at most 5 coffees a week
    Sugar: 2,
    Exercise: 4,
    Read: 6,
    Vegetables: 6,
    'Water 2L': 7,
    Vitamins: 7,
    // Water and Meditation are NOT here. They are pushed below as `shaped`,
    // after this loop has run, so a name key for either matches nothing and
    // fails silently — the goal just never appears. Theirs are set on the
    // object literals instead, which cannot be ordered wrong.
  }
  j.habits.forEach((h) => {
    const g = WEEKLY_GOALS[h.name]
    if (g) h.weeklyGoal = g
  })
  // Assign times of day + cues so the routine-timeline lens demos well.
  const SLOT: Record<string, { t: 'morning' | 'afternoon' | 'evening' | 'anytime'; cue?: string }> = {
    Caffeine: { t: 'morning', cue: 'With breakfast' },
    Vitamins: { t: 'morning', cue: 'After coffee' },
    Exercise: { t: 'morning', cue: 'Before the workday' },
    Vegetables: { t: 'afternoon', cue: 'At lunch' },
    'Water 2L': { t: 'anytime' },
    Read: { t: 'evening', cue: 'Before bed' },
  }
  j.habits.forEach((h) => { const m = SLOT[h.name]; if (m) { h.timeOfDay = m.t; h.cue = m.cue } })
  // One entry fills the habit it belongs to (lib/habitLink.ts). Keys, not names.
  const vitaminsTask = j.recurrences.find((r) => r.text === 'Take vitamins')
  j.habits.forEach((h) => {
    if (h.name === 'Exercise') h.link = 'exercise'
    if (h.name === 'Read') h.link = 'reading'
    if (h.name === 'Vitamins' && vitaminsTask) h.link = `recurrence:${vitaminsTask.id}`
  })

  // ── One habit of every shape, because the demo only had `check` habits ─────
  //
  // Three of the four renderings were therefore unreachable from demo data: the
  // avoid slip/clean path, the count stepper and the timer. The previous pass
  // had to hand-add two habits before it could see that the Evening close-out
  // was striking a *slip* through with a ✓ — a bug that shipped precisely
  // because no seeded journal could draw it. Demo data that exercises one code
  // path is a fixture that agrees with itself.
  //
  // The seeded eight are all `check`, so these are appended with the same
  // 90-day `startedOn` and then given logs of the right SHAPE: an avoid habit
  // is mostly absent from the log (present = you slipped), and count/timer
  // habits live in `habitValues`, not `habitLog`.
  //
  // `limit` needs a fourth shape again, and the one that matters is ABSENCE.
  // Its three states are under / over / not logged, and the third is the whole
  // reason the type is not just `count` with the comparison flipped — so the
  // seed deliberately leaves some days unrecorded rather than writing a value
  // every day. A seed that logs every day cannot render the state the design
  // turns on.
  const shaped: Habit[] = [
    { id: uid('habit'), name: 'Doomscrolling', category: 'wellness', color: 'red', startedOn: addDays(today, -(HIST_DAYS - 1)), avoid: true, emoji: '📱', timeOfDay: 'evening', cue: 'In bed' },
    // `weeklyGoal` on a numeric habit is a count of DAYS that hit the target —
    // `habitDoneOn` scores the day, so 7 glasses-days and 5 sat-down-days read
    // the same way as a check habit's week. Both are positives, so both draw a
    // ring on Today; `Coffee` below is a `limit` and deliberately does not.
    { id: uid('habit'), name: 'Water', category: 'food', color: 'sky', startedOn: addDays(today, -(HIST_DAYS - 1)), type: 'count', target: 8, floor: 4, unit: 'glasses', weeklyGoal: 7, timeOfDay: 'anytime' },
    { id: uid('habit'), name: 'Meditation', category: 'wellness', color: 'lavender', startedOn: addDays(today, -(HIST_DAYS - 1)), type: 'timer', target: 15, floor: 5, unit: 'min', weeklyGoal: 5, timeOfDay: 'morning', cue: 'Before the first meeting' },
    { id: uid('habit'), name: 'Coffee', category: 'stimulant', color: 'peach', startedOn: addDays(today, -(HIST_DAYS - 1)), type: 'limit', target: 2, unit: 'cups', emoji: '☕', timeOfDay: 'morning', cue: 'With breakfast' },
  ]
  j.habits.push(...shaped)
  const [avoidH, countH, timerH, limitH] = shaped
  j.habitValues ??= {}
  for (let i = HIST_DAYS - 1; i >= 0; i--) {
    const d = addDays(today, -i)
    // Slips get rarer as the run goes on, so the streak and the comeback chips
    // both have something real to describe rather than uniform noise.
    if (rand() < 0.28 - (HIST_DAYS - i) * 0.002) (j.habitLog[d] ??= []).push(avoidH.id)
    const vals = (j.habitValues[d] ??= {})
    vals[countH.id] = Math.round(3 + rand() * 6) // 3–9 glasses against a target of 8
    if (rand() > 0.35) vals[timerH.id] = Math.round(5 + rand() * 15) // 5–20 min, some days skipped
    // Coffee against a limit of 2: mostly 0–2 (a win), sometimes 3–4 (over),
    // and ~1 day in 6 left out entirely so the "not logged" state is reachable.
    if (rand() > 0.17) vals[limitH.id] = rand() < 0.72 ? Math.round(rand() * 2) : 3 + Math.round(rand())
  }

  // Check-in times, for Insights' "When you check in", which is hidden until a
  // check-in has a time. Derived from the day and the habit's part of day,
  // never from `rand()`: a fresh draw moves every seeded number after it. A
  // slip is not a check-in (the store skips `avoid` habits the same way).
  const SLOT_HOUR = { morning: 7, afternoon: 13, evening: 20, anytime: 11 }
  j.habitTimes = {}
  for (const [d, ids] of Object.entries(j.habitLog)) {
    if (d > today) continue
    const times: Record<string, string> = {}
    ids.forEach((id, k) => {
      const h = j.habits.find((x) => x.id === id)
      if (!h || h.avoid) return
      const hour = SLOT_HOUR[h.timeOfDay ?? 'anytime'] + ((Number(d.slice(8)) + k) % 3)
      times[id] = `${d}T${String(hour).padStart(2, '0')}:${String((k * 13) % 60).padStart(2, '0')}:00`
    })
    j.habitTimes[d] = times
  }

  j.settings.fitnessGoalMin = 150

  // ── Reading log: one of each shelf so the view + stats demo nicely ──
  j.books = [
    { id: uid('bk'), title: 'Atomic Habits', author: 'James Clear', status: 'finished', totalPages: 320, currentPage: 320, rating: 5, startedOn: addDays(today, -40), finishedOn: addDays(today, -12), createdAt: addDays(today, -40), color: 'green',
      link: 'https://jamesclear.com/atomic-habits', notes: 'Systems > goals. The 1% better idea reframed how I plan.',
      learnings: [
        { date: addDays(today, -20), text: 'Habit stacking: attach a new habit to an existing one.' },
        { date: addDays(today, -14), text: 'Make it obvious, attractive, easy, satisfying — the 4 laws.' },
      ] },
    { id: uid('bk'), title: 'Deep Work', author: 'Cal Newport', status: 'reading', totalPages: 296, currentPage: 120, pageOn: addDays(today, -1), startedOn: addDays(today, -6), createdAt: addDays(today, -6), color: 'mauve',
      learnings: [{ date: addDays(today, -2), text: 'Schedule deep blocks; treat shallow work as the exception.' }] },
    { id: uid('bk'), title: 'The Pragmatic Programmer', author: 'Hunt & Thomas', status: 'want', createdAt: addDays(today, -2), color: 'sky' },
  ]
  j.readLinks = [
    { id: uid('rl'), url: 'https://www.thedinkpickleball.com/third-shot-drop/', title: 'The third-shot drop, explained', createdAt: addDays(today, -3) },
    { id: uid('rl'), url: 'https://jamesclear.com/articles', title: 'James Clear — article archive', done: true, createdAt: addDays(today, -9) },
  ]
  j.settings.readingGoalBooks = 12

  // ── Mindset: a couple of principles in focus with notes ──
  // The cues are the one piece of demo copy a reader studies, because they are
  // the example of what they are meant to write themselves. These were written
  // for a pickleball court — "paddle tap after every miss", "grade myself on
  // shot selection" — which stopped matching the library the moment it was
  // rewritten for the desk as well as the court.
  j.mindsetFocus = [
    { id: uid('mf'), principleId: 'short-memory', note: 'When a run fails: write down what it ruled out, then start the next one. No re-reading the traceback twice.', createdAt: addDays(today, -5) },
    { id: uid('mf'), principleId: 'protect-mornings', note: 'No meetings before 11. The hard thinking goes in that block, and it is the block I defend.', createdAt: addDays(today, -2) },
  ]
  // Practice marks over the same 12 weeks the practice grid draws. Three
  // principles that are no longer in focus keep their history — that is the
  // point of keying the log by principle rather than by focus row, and the
  // category-balance chart is the only place it shows.
  // Spread across EVERY category, at deliberately uneven rates.
  //
  // The old seed touched five of the nine, so Category balance rendered four
  // rows whose bar was zero-width and whose number was `0` — a chart that
  // mostly showed the absence of data, in the one place on the page that is
  // supposed to tell you where your attention has actually gone. A balance
  // chart needs an imbalance to be about; it does not need empty rows to prove
  // the categories exist.
  //
  // The rates are the story: heavy on the two principles in focus, a long tail
  // on things practised earlier and dropped, and one category barely touched —
  // which is exactly the read the chart exists to give.
  j.mindsetPractice = Object.fromEntries(
    ([
      ['short-memory', 0.55, 70],
      ['protect-mornings', 0.5, 60],
      ['process', 0.4, 84],
      ['breathe', 0.3, 84],
      ['systems', 0.25, 84],
      ['write-to-think', 0.24, 84],
      ['switching-cost', 0.22, 70],
      ['self-talk', 0.18, 45],
      ['single-task', 0.15, 84],
      ['rough-draft', 0.14, 60],
      ['show-early', 0.12, 84],
      ['ask-early', 0.08, 84],
    ] as const).map(([id, rate, span]) => [
      id,
      Array.from({ length: span }, (_, i) => addDays(today, -(span - 1 - i))).filter(() => rand() < rate),
    ]),
  )

  // ── Cycle · four cycles of neutral log, because there were none ──────────
  //
  // `data.cycle` was the one domain the seed never touched, so the Cycle page
  // had never been seen with data by anything: the whole orientation block is
  // `{day != null && phase && …}`, the chart drew a bare grid, and the month
  // list rendered thirty empty rows. `npm run a11y` visits the page and could
  // not fail on any of it — the same shape as the empty-journal trap in
  // CLAUDE.md, one domain deep: a card that never renders cannot fail.
  //
  // Four cycles, not one, because the page's arithmetic needs gaps: a single
  // period start gives `avgCycleLength` nothing to average and
  // `nextPeriodEstimate` returns null, which is a correct answer to a question
  // the demo should not be asking. Lengths are 29/27/30/28 so the average is a
  // real average and the history chart has variance to draw.
  //
  // The temperatures are the part worth getting right. A basal chart is read
  // for its **biphasic shift** — roughly 97.3°F in the follicular half, a rise
  // of ~0.6°F after ovulation, holding through the luteal phase — so a flat
  // line with noise would look like data while teaching the chart to say
  // nothing. Noise is ±0.12°F, below the shift and above the resolution, and
  // some days are simply missing, because every real chart has gaps.
  const CYCLE_LENGTHS = [29, 27, 30, 28]
  const PERIOD_DAYS = 5
  {
    // Walk back from today so the newest cycle is in progress, which is the
    // state the page's "cycle day N" block exists to describe — and land it
    // on day 20, past the ~day-15 ovulation, so the running cycle actually
    // *shows* the biphasic shift and `coverline` has something to find.
    // Anchored at day 13 the chart was a flat follicular line with a 97.2–97.4
    // axis: honest, and a demo of nothing.
    let start = addDays(today, -19)
    const starts: string[] = []
    for (const len of CYCLE_LENGTHS) {
      starts.unshift(start)
      start = addDays(start, -len)
    }
    starts.forEach((cycleStart, ci) => {
      // Each cycle runs to the day before the next one starts. Reading the
      // length from CYCLE_LENGTHS by index ran each cycle for its NEIGHBOUR's
      // length (the array is walked newest-first, `starts` oldest-first), so
      // three dates were written twice and four were never written (COD-703).
      const len = ci < starts.length - 1 ? dayDiff(cycleStart, starts[ci + 1]) : 28
      const ovulation = len - 14
      for (let d = 0; d < len; d++) {
        const date = addDays(cycleStart, d)
        if (date > today) break
        const day = d + 1
        const flags: string[] = []
        if (day <= PERIOD_DAYS) flags.push('period')
        // Spotting on alternate cycles, by index rather than a draw: once each
        // cycle ran its own length (COD-703) the draw landed spotting on all
        // four, and the ○ state below vanished from the seed. Alternating keeps
        // both states, and the newest cycle (odd index) shows the ○ one.
        if (day === PERIOD_DAYS + 1 && ci % 2 === 0) flags.push('spotting')
        // The day after the bleed, when it was not spotting, is logged as an
        // explicit "no period": the calendar's ○ state, which no seeded day
        // reached. Derived from the cycle index; no new `rand()` call.
        if (day === PERIOD_DAYS + 1 && !flags.includes('spotting')) flags.push(NO_PERIOD)
        if (day >= ovulation - 1 && day <= ovulation + 1) flags.push('ovulation')
        if (day >= len - 4) flags.push('pms')
        if (day <= 2 && rand() > 0.35) flags.push('cramps')
        // Biphasic: low before ovulation, ~0.6°F higher after it.
        const base = day > ovulation ? 97.9 : 97.3
        const temp = Math.round((base + (rand() - 0.5) * 0.24) * 100) / 100
        // Drive, 1–5, rated on most days but not all. It rises toward
        // ovulation and dips while bleeding, because a seed where the number is
        // uniform noise renders a card with four identical bars and no peak —
        // which is a demo of the arithmetic working, not of the card. About one
        // day in six is left unrated on purpose: `driveByPhase` must keep
        // "unrated" distinguishable from a 1, and a seed with no gaps never
        // exercises that branch.
        const near = Math.abs(day - ovulation)
        const driveBase = day <= PERIOD_DAYS ? 2 : near <= 2 ? 4.5 : near <= 5 ? 3.6 : 3
        const drive = Math.min(5, Math.max(1, Math.round(driveBase + (rand() - 0.5) * 1.4)))
        const rated = rand() > 0.16 ? { drive } : {}

        /**
         * THE OPTIONAL HALF, seeded with a SHAPE rather than with noise.
         *
         * Every field here is what the Patterns grid will read, so uniform
         * random values would render a grid that is evenly grey — a demo of the
         * arithmetic working, not of the feature. So each one is tied to where
         * in the cycle the day falls, the way a real log would be:
         *
         * - mucus dries after ovulation and runs watery/egg-white just before it
         * - LH peaks a day or two before the temperature shift
         * - cravings and symptoms cluster in the luteal phase
         * - mood dips premenstrually and energy dips while bleeding
         *
         * And each is left ABSENT on a fraction of days, because "not logged"
         * is a distinct state that every reader of these fields has to handle —
         * a seed with no gaps never exercises that branch.
         */
        const pre = ovulation - day // >0 before ovulation, <0 after
        const luteal = day > ovulation
        const premenstrual = day > len - 6

        const mucus: CyclePoint['mucus'] = day <= PERIOD_DAYS ? undefined
          : pre <= 1 && pre >= 0 ? 'egg-white'
          : pre <= 3 && pre > 1 ? 'watery'
          : pre <= 6 && pre > 3 ? 'creamy'
          : luteal ? 'sticky' : 'dry'
        const lh: CyclePoint['lh'] = pre === 1 ? 'peak' : pre === 2 ? 'positive' : pre <= 5 && pre >= 0 ? 'negative' : undefined

        const cravings: string[] = []
        if (premenstrual && rand2() > 0.45) cravings.push('sweet')
        if (premenstrual && rand2() > 0.7) cravings.push('chocolate')
        if (luteal && rand2() > 0.8) cravings.push('carbs')

        const symptoms: string[] = []
        if (premenstrual && rand2() > 0.55) symptoms.push('bloating')
        if (premenstrual && rand2() > 0.75) symptoms.push('breast tenderness')
        if (day <= 2 && rand2() > 0.6) symptoms.push('fatigue')
        if (rand2() > 0.88) symptoms.push('headache')

        const moodTags: string[] = []
        if (premenstrual && rand2() > 0.6) moodTags.push('irritable')
        if (pre <= 2 && pre >= 0 && rand2() > 0.5) moodTags.push('energetic')
        if (day <= 2 && rand2() > 0.65) moodTags.push('low')

        const moodBase = premenstrual ? 2.6 : pre <= 2 && pre >= 0 ? 4.2 : 3.4
        const energyBase = day <= PERIOD_DAYS ? 2.4 : luteal ? 3.0 : 3.8
        const clamp5 = (n: number) => Math.min(5, Math.max(1, Math.round(n)))

        const more = {
          ...(mucus && rand2() > 0.2 ? { mucus } : {}),
          ...(lh && rand2() > 0.35 ? { lh } : {}),
          ...(flags.includes('period') ? { flow: day === 1 ? 'medium' : day === 2 ? 'heavy' : 'light' } as const : {}),
          // Pads or tampons on the heavy day, so the count, its words and the
          // printed column render for the gates. From the cycle index, not a
          // fresh `rand2()`, which would shift every later draw.
          ...(flags.includes('period') && day === 2 ? { pads: 5 + (ci % 3) } : {}),
          ...(cravings.length ? { cravings } : {}),
          ...(symptoms.length ? { symptoms } : {}),
          ...(moodTags.length ? { moodTags } : {}),
          ...(rand2() > 0.25 ? { mood: clamp5(moodBase + (rand2() - 0.5) * 1.6) } : {}),
          ...(rand2() > 0.3 ? { energy: clamp5(energyBase + (rand2() - 0.5) * 1.6) } : {}),
          // A couple of disturbed readings per cycle, so the detection engine's
          // skip path and the chart's hollow marker both render. Was 0.97, which
          // produced ZERO across the whole seeded range — a field seeded so
          // rarely it never appears is a field no gate checks, which is the
          // trap this whole block exists to avoid. `cycleSeed.test.ts` caught
          // it, which is why that file asserts presence and not just shape.
          ...(rand2() > 0.93 ? { tempDisturbed: true as const } : {}),
          /**
           * A NOTE ON A HANDFUL OF DAYS · `CyclePoint.note` is the field this
           * seed could not reach, because until now nothing in the app wrote
           * it — it sat in the type and was READ by `lib/captureLanding.ts`
           * into journal search, so a day's words would have shown up in a
           * search that could never contain any.
           *
           * Only days with a SHAPE get one — bleeding, premenstrual, or the
           * temperature shift — and the wording is indexed by the CYCLE DAY,
           * which took two measured passes to get right:
           *
           * 1. A catch-all branch for every other day gave six notes of which
           *    **four read "Started the new iron tablets today"**, on four
           *    separate days. You do not start them four times. The catch-all
           *    is gone — a filler line on an unshaped day is worse than none.
           * 2. Indexing by CYCLE instead then gave **six consecutive days** of
           *    the identical premenstrual line, because the premenstrual window
           *    is six days long and they all shared one index. `day % 4` is
           *    what makes neighbouring days differ.
           *
           * Both are the same defect as the pickleball session notes above,
           * found the same way — by looking at the seeded output rather than at
           * the code that produced it.
           *
           * `rand2() > 0.6` is deliberately the FIRST operand so the draw
           * happens on every day whether or not a note lands. A conditional
           * draw would consume the stream unevenly and shift mucus, LH, mood,
           * energy and `tempDisturbed` on every later day — the trap `rand2`'s
           * own docstring is about, from the inside.
           */
          ...(rand2() > 0.82 && (day <= 2 || premenstrual || pre === 1)
            ? { note: (day <= 2 ? CYCLE_NOTES.bleeding : premenstrual ? CYCLE_NOTES.premenstrual : CYCLE_NOTES.shift)[day % 4] }
            : {}),
        }

        // Two or three missed mornings per cycle — a chart with no gaps is a
        // chart nobody actually kept.
        if (rand() > 0.09) j.cycle.push({ date, temp, flags, ...rated, ...more })
        else if (flags.length) j.cycle.push({ date, flags, ...rated, ...more })
      }
    })
  }

  // Demo links skip the first-run storage gate.
  /**
   * The demo journal has already accepted the cycle disclaimer.
   *
   * Not a convenience — a GATE-COVERAGE decision. `a11y-axe`, `space-audit` and
   * `clipped-text` all load `?demo=1`, and the Cycle page now renders the
   * first-run welcome instead of itself until the acknowledgement exists. Left
   * unseeded, all three gates would have started grading a one-card welcome
   * screen and reporting green for a page they were no longer looking at —
   * exactly the "an app that is never checked cannot fail" trap in CLAUDE.md,
   * one page down.
   *
   * The notice itself is covered by `CycleCaution.test.tsx` instead, which is
   * the right instrument for a gate that is about state rather than pixels.
   */
  j.settings.cycleDisclaimerAck = CYCLE_DISCLAIMER_VERSION
  // The caution too, for the same reason: the gates grade the page, not the
  // notice. `CycleCaution.test.tsx` covers the notice itself.
  j.settings.cycleCaution = { version: CYCLE_CAUTION_VERSION, on: today }
  j.settings.storageMode = 'local'
  // Marked here rather than at the three call sites (the welcome screen, the
  // Settings button, and the `?demo=1` boot path), because a flag that each
  // caller has to remember to set is a flag that one of them will not — and
  // `?demo=1` was already that caller.
  j.settings.demoSeeded = true
  j.settings.demoVersion = DEMO_VERSION
  return j
}
