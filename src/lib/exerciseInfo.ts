// Short, plain-language coaching for common lifts: a form cue (better muscle
// engagement) and an injury watch-out (train safer). Written like a trainer +
// physio, not medical advice: generic, conservative cues only.
//
// OWNS: which exercise gets which tip. DOES NOT OWN: the muscles an exercise
// works (`lib/exerciseMuscles.ts`, exact names too, with this file's normalize and aliases) or the home movements'
// own steps (`lib/homeExerciseData.ts`).
//
// **Exact names only, never parts of words.** This file used to match keywords
// with `includes`, so "Abdominal crunches" got the running tip ("crunches"
// holds "run"), lateral raises got the overhead press tip, and hamstring curls
// got the biceps tip. A missing tip is better than a wrong one: a name that is
// not in `EXERCISES` gets no tip. To cover a new spelling, add it to `aliases`.
//
// Every built-in exercise and its tip is listed in
// `__snapshots__/exerciseTips.txt`, written by `exerciseInfo.test.ts`.
// Read that file after any change here.

export interface ExerciseInfo {
  cue: string // do this for better engagement
  watch: string // avoid this to protect the joint
}

// The tip texts. Do not write new ones here without review (Task 13).
const SQUAT: ExerciseInfo = { cue: 'Brace your core, drive through mid-foot, knees tracking over toes.', watch: 'Don’t let knees cave in or the lower back round at the bottom.' }
const HINGE: ExerciseInfo = { cue: 'Neutral spine, lats tight, push the floor away — hips and chest rise together.', watch: 'Never round the lower back under load; keep the bar close to your shins.' }
const CHEST: ExerciseInfo = { cue: 'Retract shoulder blades, slight arch, elbows ~45° from the torso.', watch: 'Don’t flare elbows to 90° or bounce off the chest — protects the shoulder.' }
const PRESS: ExerciseInfo = { cue: 'Squeeze glutes, ribs down, press in a straight line; finish biceps by ears.', watch: 'Avoid excessive lower-back arch; lead lateral raises with elbows, not hands.' }
const ROW: ExerciseInfo = { cue: 'Pull with the elbows, drive them to your hips, squeeze the mid-back.', watch: 'Don’t shrug or yank with momentum — control the lowering phase.' }
const PULLUP: ExerciseInfo = { cue: 'Start from a full dead-hang, pull elbows to ribs, chin clearly over the bar.', watch: 'Avoid kipping/jerking if training strict; ease in to protect elbows & shoulders.' }
const CURL: ExerciseInfo = { cue: 'Pin elbows to your sides, control the lowering, full range top and bottom.', watch: 'Don’t swing the torso or hyperextend the wrist.' }
const TRICEP: ExerciseInfo = { cue: 'Keep elbows tucked and still; only the forearm moves.', watch: 'Go light on skull crushers; flaring elbows stresses the elbow joint.' }
const CALF: ExerciseInfo = { cue: 'Full stretch at the bottom, pause and squeeze at the top.', watch: 'Don’t bounce out of the stretch — let the muscle do the work.' }
const CORE: ExerciseInfo = { cue: 'Tuck the pelvis, brace abs, breathe — quality over duration.', watch: 'Stop if the lower back sags; keep the rib cage down.' }
const RUN: ExerciseInfo = { cue: 'Land softly mid-foot, knees soft, relaxed shoulders.', watch: 'Build volume gradually; sharp joint pain means stop.' }

/** One exercise: an id, its usual name, the other names it goes by, its tip. */
export interface ExerciseTipEntry {
  id: string
  name: string
  aliases: string[]
  tip: ExerciseInfo
}

const e = (id: string, name: string, tip: ExerciseInfo, ...aliases: string[]): ExerciseTipEntry => ({ id, name, aliases, tip })

export const EXERCISES: ExerciseTipEntry[] = [
  // ── Squat, lunge, leg press ──
  e('back-squat', 'Squat', SQUAT, 'Barbell squats', 'Back squat', 'Weighted squats'),
  e('front-squat', 'Front squats', SQUAT),
  e('bodyweight-squat', 'Bodyweight squats', SQUAT, 'Air squats', 'Basic squats'),
  e('chair-squat', 'Chair squats', SQUAT),
  e('goblet-squat', 'Goblet squat', SQUAT, 'Goblet squats, heavy'),
  e('sumo-squat', 'Sumo squats', SQUAT),
  e('jump-squat', 'Jump squats', SQUAT, 'Squat jumps'),
  e('pistol-squat', 'Pistol squat', SQUAT),
  e('split-squat', 'Split squat', SQUAT),
  e('bulgarian-split-squat', 'Bulgarian split squat', SQUAT),
  e('leg-press', 'Leg press', SQUAT, 'Leg press ladder'),
  e('narrow-leg-press', 'Narrow-stance leg press', SQUAT),
  e('unilateral-leg-press', 'Unilateral leg press', SQUAT),
  e('forward-lunge', 'Forward lunges', SQUAT, 'Lunge'),
  e('reverse-lunge', 'Reverse lunges', SQUAT, 'Backward lunges'),
  e('walking-lunge', 'Walking lunges', SQUAT),
  e('ez-walking-lunge', 'EZ-bar walking lunges', SQUAT),
  e('db-walking-lunge', 'Dumbbell walking lunges', SQUAT),
  e('db-lunge', 'Dumbbell lunges', SQUAT),
  e('lateral-lunge', 'Lateral lunges', SQUAT),

  // ── Hinge. Not hyperextensions or single-leg RDLs: the tip is about a bar. ──
  e('deadlift', 'Deadlift', HINGE, 'Conventional deadlift'),
  e('romanian-deadlift', 'Romanian deadlift', HINGE, 'RDL'),
  e('stiff-leg-deadlift', 'Stiff-leg deadlift', HINGE),
  e('rack-pull', 'Rack pulls', HINGE),
  e('kb-deadlift', 'Kettlebell deadlift', HINGE),

  // ── Chest press, push-up, fly, chest dip ──
  e('bench-press', 'Bench press', CHEST, 'Flat barbell bench', 'Flat bench press'),
  e('incline-bench', 'Incline bench press', CHEST, 'Incline Bench'),
  e('decline-bench', 'Decline barbell bench press', CHEST),
  e('close-grip-bench', 'Close-grip bench press', CHEST),
  e('machine-chest-press', 'Machine chest press', CHEST),
  e('db-bench-press', 'Dumbbell bench press', CHEST, 'Flat dumbbell press'),
  e('incline-db-press', 'Incline dumbbell press', CHEST),
  e('decline-db-press', 'Decline dumbbell press', CHEST),
  e('close-grip-incline-press', 'Close-grip incline chest press', CHEST),
  e('db-floor-press', 'Dumbbell floor press', CHEST),
  e('band-chest-press', 'Band chest press', CHEST),
  e('push-up', 'Push-ups', CHEST, 'Basic push-ups', 'Push-ups to failure'),
  e('wall-push-up', 'Wall push-ups', CHEST),
  e('incline-push-up', 'Incline push-ups', CHEST),
  e('knee-push-up', 'Knee push-ups', CHEST),
  e('wide-push-up', 'Wide push-ups', CHEST),
  e('decline-push-up', 'Decline push-ups', CHEST),
  e('pec-deck', 'Pec deck flys', CHEST),
  e('db-fly', 'Dumbbell fly', CHEST, 'Flat dumbbell flys'),
  e('incline-db-fly', 'Incline dumbbell flys', CHEST),
  e('incline-cable-fly', 'Incline cable flys', CHEST),
  e('chest-dip', 'Chest dips', CHEST, 'Parallel bar dips', 'Dip'),

  // ── Overhead press. Not lateral raises or upright rows: they do not press. ──
  e('overhead-press', 'Overhead press', PRESS, 'OHP'),
  e('shoulder-press', 'Seated shoulder press', PRESS),
  e('machine-shoulder-press', 'Machine shoulder press', PRESS),
  e('db-shoulder-press', 'Dumbbell shoulder press', PRESS, 'Overhead dumbbell press'),
  e('arnold-press', 'Arnold press', PRESS),
  e('band-overhead-press', 'Band overhead press', PRESS),
  e('kb-press', 'Kettlebell press', PRESS),

  // ── Rows and lat pulldowns ──
  e('barbell-row', 'Barbell rows', ROW, 'Barbell bent-over row'),
  e('supine-row', 'Supine-grip barbell rows', ROW),
  e('bent-over-row', 'Bent-over row', ROW),
  e('machine-row', 'Machine rows', ROW),
  e('single-arm-machine-row', 'Single-arm machine rows', ROW),
  e('cable-row', 'Seated cable rows', ROW),
  e('mid-row', 'Mid row', ROW),
  e('t-bar-row', 'T-bar row', ROW),
  e('db-row', 'One-arm dumbbell row', ROW),
  e('chest-supported-row', 'Chest-supported incline dumbbell row', ROW),
  e('renegade-row', 'Renegade row', ROW),
  e('inverted-row', 'Inverted row', ROW),
  e('band-row', 'Band row', ROW),
  e('lat-pulldown', 'Lat pulldown', ROW, 'Front lat pulldown'),
  e('wide-lat-pulldown', 'Wide-grip lat pulldown', ROW, 'Wide-grip lat pull-down'),
  e('close-lat-pulldown', 'Close-grip lat pulldown', ROW),
  e('v-bar-pulldown', 'V-bar lat pulldown', ROW),
  e('reverse-lat-pulldown', 'Reverse-grip lat pulldown', ROW),
  e('behind-neck-pulldown', 'Behind-the-neck lat pulldown', ROW),
  e('band-lat-pulldown', 'Band lat pulldown', ROW),
  e('db-pullover', 'Dumbbell pullover', ROW, 'DB pullover'),

  // ── Pull-ups. Not dead hangs or partial reps: the cue is a full pull. ──
  e('pull-up', 'Pull-ups', PULLUP, 'Pull-up assessment'),
  e('chin-up', 'Chin-ups', PULLUP),
  e('jumping-pull-up', 'Jumping pull-ups', PULLUP),
  e('assisted-pull-up', 'Partner-assisted pull-ups', PULLUP),
  e('negative-pull-up', 'Pull-up negatives', PULLUP, 'Body-weight negatives', 'Jumping negatives', 'Weighted negatives'),

  // ── Biceps curls. Not leg or hamstring curls. ──
  e('barbell-curl', 'Barbell curls', CURL, 'Barbell bicep curl', 'Long-bar bicep curl', 'Bicep curl'),
  e('ez-curl', 'EZ-bar curls', CURL, 'EZ-bar bicep curl', 'EZ-bar close-grip curl', 'EZ-bar wide-grip curl'),
  e('db-curl', 'Dumbbell curls', CURL, 'Seated dumbbell bicep curls'),
  e('incline-db-curl', 'Incline dumbbell curls', CURL, 'Incline bicep curl'),
  e('cable-curl', 'Cable curls', CURL),
  e('reverse-cable-curl', 'Reverse cable curls', CURL),
  e('hammer-curl', 'Hammer curls', CURL, 'Bi hammer curls', 'Inner hammer curls', 'Rope hammer curls'),
  e('zottman-curl', 'Zottman curls', CURL),
  e('preacher-curl', 'Preacher curl', CURL),
  e('concentration-curl', 'Concentration curl', CURL),
  e('band-curl', 'Band curl', CURL),

  // ── Triceps ──
  e('tricep-pushdown', 'Tricep pushdown', TRICEP, 'Triceps pushdown'),
  e('rope-pushdown', 'Rope pushdown', TRICEP, 'Rope cable pushdown', 'Tricep rope pushdown'),
  e('single-arm-pushdown', 'Single-arm cable pushdown', TRICEP),
  e('rope-extension', 'Cable tricep ext (rope)', TRICEP, 'Triceps rope extensions', 'Rope tricep extension', 'Tri overhead cable'),
  e('tricep-extension', 'Tricep Extension', TRICEP, 'Bar tricep extension'),
  e('overhead-db-extension', 'Overhead triceps extension', TRICEP, 'Triceps DB overhead ext', 'Overhead dumbbell extension', 'Single-arm dumbbell extension'),
  e('skull-crusher', 'Skull crusher', TRICEP, 'Triceps skull crusher', 'Tricep skull crusher', 'Tri skull crusher', 'Dumbbell skull crusher', 'Flat bench dumbbell skull crusher'),
  e('french-press', 'French press', TRICEP),
  e('kickback', 'Kickbacks', TRICEP),

  // ── Calves ──
  e('calf-raise', 'Calf raises', CALF, 'Standing calf raises'),
  e('seated-calf-raise', 'Seated calf raises', CALF),

  // ── Core. Not crunches or toes-to-bar: nobody wrote a tip for them. ──
  e('plank', 'Plank', CORE),
  e('side-plank', 'Side plank', CORE),
  e('hollow-hold', 'Hollow hold', CORE),
  e('hollow-rock', 'Hollow rocks', CORE),
  e('hanging-leg-raise', 'Hanging leg raises', CORE),
  e('lying-leg-raise', 'Lying leg raises', CORE, 'Alternating leg raises'),
  e('l-sit', 'L-sits', CORE, 'Modified L-Sits'),
  e('sit-up', 'Sit-ups', CORE),
  e('mountain-climber', 'Mountain climbers', CORE),

  // ── Running, jumping, conditioning ──
  e('sprint', 'Sprints', RUN),
  e('run', 'Run', RUN, '400 m max-effort run', '800 m max-effort run', '1600 m max-effort run'),
  e('walk', 'Walk', RUN),
  e('burpee', 'Burpees', RUN),
  e('jump-rope', 'Jump rope', RUN),
  e('jumping-jack', 'Jumping jacks', RUN),
  e('skater-jump', 'Skater jumps', RUN),
]

/**
 * The form both sides of a lookup are compared in. Lowercase; text in brackets
 * dropped (it is a note: "Planks (Tabata 20s/10s)"); apostrophes dropped; every
 * other run of punctuation or space is one space; and a final "s" comes off the
 * LAST word only (not "ss": "press" stays), so "Lateral raises" = "lateral raise".
 */
export function normalizeExerciseName(name: string): string {
  const n = name
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
  return n.length > 3 && n.endsWith('s') && !n.endsWith('ss') ? n.slice(0, -1) : n
}

const BY_NAME = new Map<string, ExerciseTipEntry>()
for (const x of EXERCISES) for (const n of [x.name, ...x.aliases]) BY_NAME.set(normalizeExerciseName(n), x)

/** The entry for an exercise name, or null. Exact match after normalizing. */
export function exerciseEntry(name: string): ExerciseTipEntry | null {
  return BY_NAME.get(normalizeExerciseName(name)) ?? null
}

/** Coaching for an exercise name, or null if we have nothing for that exercise. */
export function exerciseInfo(name: string): ExerciseInfo | null {
  return exerciseEntry(name)?.tip ?? null
}
