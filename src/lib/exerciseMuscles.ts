import { exerciseEntry, normalizeExerciseName } from './exerciseInfo'

/**
 * WHICH MUSCLES AN EXERCISE WORKS · offline, by exact exercise name.
 *
 * OWNS: the name to muscles table and the lookup over it. DOES NOT OWN: the
 * anatomy art (`components/MuscleMap.tsx`, `components/gym/BodyView3D.tsx`),
 * the muscle list (`lib/muscles.ts`) or the rep shape (`lib/movement.ts`).
 *
 * **Exact names only, never parts of words** (COD-716). This file used to
 * match keywords with `includes`, first rule wins. So "Leg Curl" and "Lying
 * hamstring curls" got the biceps (the plain `curl` rule), "Narrow-stance leg
 * press" got the lats ("narrow" holds "row"), the bent-over and rear-delt flys
 * got the chest, and "Chest-supported incline dumbbell row" got the incline
 * press. `lib/exerciseInfo.ts` made the same move for its tips (PR #695), and
 * this file uses ITS `normalizeExerciseName` and ITS aliases: a name that is an
 * alias there ("Back squat" of "Squat") gets the muscles of its main name here.
 *
 * **An unknown name gets no muscles.** No muscle is better than a wrong one:
 * the views say "no muscle map" rather than draw the wrong body part. To cover
 * a new spelling, add it to a list below or as an alias in `exerciseInfo.ts`.
 *
 * Every built-in exercise and its muscles is listed in
 * `__snapshots__/exerciseMuscles.txt`, written by `exerciseMuscles.test.ts`.
 * Read that file after any change here.
 *
 * Ids are wger's, the ones `MUSCLES` in `lib/muscles.ts` already uses, so the
 * 2D map and the 3D view read the same numbers.
 */

/** wger muscle ids, named, so the table below is readable. */
export const M = {
  biceps: 1,
  shoulders: 2,
  serratus: 3,
  chest: 4,
  triceps: 5,
  abs: 6,
  calves: 7,
  glutes: 8,
  traps: 9,
  quads: 10,
  hamstrings: 11,
  lats: 12,
  brachialis: 13,
  obliques: 14,
  soleus: 15,
} as const

export interface MuscleWork {
  /** Prime movers: what the exercise is FOR. */
  primary: number[]
  /** Assisting and stabilising. Shown dimmer, because they are working less. */
  secondary: number[]
}

const w = (primary: number[], secondary: number[]): MuscleWork => ({ primary, secondary })

/**
 * One muscle profile and the exercises that have it. A name is a whole
 * exercise name, compared after `normalizeExerciseName`.
 */
const TABLE: [MuscleWork, string[]][] = [
  // Carries and loaded walks: the grip and the trunk are the work.
  [w([M.traps, M.abs, M.obliques], [M.quads, M.glutes, M.calves]), ['Suitcase carry', 'Farmer carry', "Farmer's carry", 'Farmer walk', 'Loaded carry', 'Sled push', 'Sled drag', 'Yoke walk']],
  // Ballistic hinge: a deadlift shape, driven fast. The glutes lead.
  [w([M.glutes, M.hamstrings], [M.traps, M.lats, M.abs, M.quads, M.shoulders]), ['Kettlebell swings', 'KB swing', 'Power clean', 'Hang clean', 'Clean and jerk', 'Clean', 'Snatch', 'High pull']],
  [w([M.quads, M.shoulders, M.glutes], [M.triceps, M.abs]), ['Thrusters', 'Dumbbell thruster', 'Wall ball']],
  [w([M.shoulders, M.abs, M.obliques], [M.quads, M.glutes, M.triceps]), ['Turkish get-up']],

  // Jumps: triple extension, ankle, knee and hip.
  [w([M.quads, M.calves, M.glutes], [M.hamstrings, M.soleus, M.abs]), ['Jump squats', 'Jump rope', 'Box jump', 'Broad jump', 'Skipping', 'Bounding']],
  [w([M.quads, M.chest, M.shoulders], [M.abs, M.triceps, M.glutes]), ['Burpees']],
  [w([M.calves, M.quads], [M.shoulders, M.glutes, M.soleus]), ['Jumping jacks', 'Star jumps']],
  [w([M.quads, M.glutes], [M.calves, M.obliques, M.soleus]), ['Skater jumps', 'Lateral bounds']],
  [w([M.quads, M.abs], [M.calves, M.glutes]), ['High knees']],
  [w([M.abs, M.shoulders], [M.quads, M.triceps, M.obliques]), ['Bear crawl', 'Crab walk']],

  // A pike push-up is an overhead press done against the floor, not a chest lift.
  [w([M.shoulders, M.triceps], [M.traps, M.abs, M.chest]), ['Pike push-ups', 'Elevated pike push-ups', 'Incline pike push-ups', 'Wall handstand push-ups', 'Handstand push-ups']],
  // Hands in, or a close grip: the triceps lead.
  [w([M.triceps], [M.chest, M.shoulders]), ['Diamond push-ups', 'Close-grip push-ups', 'Close-grip bench press', 'Chest dips / close-grip bench']],
  [w([M.shoulders], [M.triceps, M.traps, M.abs, M.obliques]), ['Kettlebell press', 'Bottoms-up press']],
  [w([M.shoulders], [M.traps, M.triceps]), ['Behind-neck smith machine press', 'Behind-the-neck Smith machine press']],
  // An isometric squat.
  [w([M.quads], [M.glutes, M.calves]), ['Wall sit']],
  [w([M.glutes], [M.hamstrings, M.abs]), ['Donkey kicks', 'Fire hydrants']],

  // Dips on parallel bars: chest and triceps together.
  [w([M.chest, M.triceps], [M.shoulders, M.serratus]), ['Chest dips', 'Parallel bar']],
  [w([M.chest], [M.triceps, M.abs]), ['Decline dumbbell press']],
  // Trunk rotation.
  [w([M.obliques, M.abs], [M.shoulders]), ['Russian twists', 'Plate rotation']],
  [w([M.obliques], [M.abs]), ['Woodchop', 'Side bend']],
  [w([M.abs], [M.obliques, M.quads]), ['Knee tucks', 'Toe touches']],
  // Hip abduction machine. wger has no abductor, so the glute medius's job
  // goes to `glutes`, not to a muscle the maps cannot draw.
  [w([M.glutes], [M.quads]), ['Outer thigh (hip abduction)', 'Hip abduction', 'Hip adduction machine, inner and outer thigh', 'Clamshell', 'Monster walk']],
  [w([M.quads], [M.glutes, M.hamstrings]), ['Inner thigh', 'Hip adduction', 'Hip adduction + abduction machine']],

  // Hanging trunk flexion. The lats hold the hang; the abs do the lift.
  [w([M.abs], [M.obliques, M.lats, M.quads]), ['Hanging leg raises', 'Toes-to-bar', 'Hanging knee raises', 'Knees to elbows']],
  // Anti-rotation: the trunk's job is to NOT move.
  [w([M.obliques, M.abs], [M.glutes, M.shoulders]), ['Side plank', 'Pallof press', 'Bird dogs', 'Copenhagen plank', 'Shoulder taps']],
  [w([M.glutes, M.hamstrings], [M.lats, M.traps]), ['Superman', 'Superman back extension', 'Superman extension', 'Reverse hyper', 'Jefferson curl']],
  // Scapular and rotator work: small range, postural.
  [w([M.traps, M.shoulders], [M.lats]), ['Scapular pulls', 'Scapular retractions', 'Band pull-aparts', 'Y raise', 'Cuban press', 'External rotation']],

  [w([M.chest, M.shoulders], [M.triceps]), ['Dumbbell floor press', 'Floor press', 'Landmine press', 'Spoto press']],
  [w([M.triceps], [M.chest]), ['JM press', 'Tate press']],
  [w([M.calves], [M.soleus]), ['Tibialis raise', 'Toe raise']],
  [w([M.hamstrings, M.glutes], [M.calves]), ['Glute ham raise']],
  [w([M.lats, M.triceps], [M.chest, M.shoulders, M.abs]), ['Muscle-up']],

  // Cardio. The upper-body ergs are not legs only.
  [w([M.lats, M.shoulders], [M.abs, M.triceps]), ['Battle rope', 'Ski erg', 'Swim']],
  [w([M.quads, M.glutes], [M.calves, M.hamstrings]), ['Treadmill', 'Stair climber', 'Elliptical', 'Assault bike', 'Air bike', 'Incline walk']],
  [w([M.quads, M.calves], [M.hamstrings, M.glutes]), ['Run', 'Sprints', 'Cycle', 'Jog']],

  // Triceps.
  [w([M.triceps], [M.shoulders]), [
    'Tricep pushdown', 'Rope pushdown', 'Single-arm cable pushdown', 'Single-hand cable pressdown',
    'Cable tricep ext (rope)', 'Tricep Extension', 'Rod tricep extension', 'Overhead triceps extension',
    'Single-hand dumbbell extension', 'Skull crusher', 'French press', 'Kickbacks',
    'Tricep dips', 'Bench tricep dips', 'Tricep bench dips', 'Chair tricep dips', 'Triceps dips / French press',
  ]],

  // Biceps. A hammer grip moves the work to the brachialis.
  [w([M.brachialis, M.biceps], []), ['Hammer curls', 'Zottman curls']],
  [w([M.biceps], [M.brachialis]), [
    'Barbell curls', 'EZ-bar curls', 'Dumbbell curls', 'Incline dumbbell curls', 'Incline dumbbell bicep curls',
    'Cable curls', 'Reverse cable curls', 'Preacher curl', 'Concentration curl', 'Band curl',
    'Bicep barbell curl', '7-foot rod bicep curl', 'Zig-zag rod bicep curl', 'Zig-zag rod close-grip bicep curl',
    'Zig-zag rod wide-grip bicep curl',
  ]],

  // Shoulders.
  [w([M.shoulders], [M.traps]), [
    'Lateral raises', 'Side lateral raises', 'Side lateral', 'Cable lateral raises', 'Cable lateral side raise',
    'Dumbbell lateral raises', 'Dumbbell lateral side raises', 'Single lateral raises', 'Single-arm lateral raises',
  ]],
  [w([M.shoulders], []), ['Front raise', 'Dumbbell front raises', 'Standing dumbbell front raises', 'Front raise w/ plate', 'Plate front raise']],
  // Rear delts. A bent-over fly is a rear-delt lift, not a chest fly.
  [w([M.shoulders, M.traps], [M.lats]), [
    'Face pulls', 'Alternating face pulls', 'Reverse fly', 'Cable rear-delt fly', 'Rear-delt cable flys',
    'Bent-over flys', 'Barbell bent-over flys', 'Dumbbell bent-over flys', 'Bent-over flys with dumbbells',
  ]],
  [w([M.shoulders], [M.triceps, M.traps, M.abs]), [
    'Overhead press', 'Seated shoulder press', 'Machine shoulder press', 'Dumbbell shoulder press',
    'Shoulder dumbbell press', 'Arnold press', 'Band overhead press', 'Military press', 'Push press',
  ]],
  [w([M.traps], [M.shoulders]), [
    'Shrugs', 'Barbell shrugs', 'Dumbbell shrugs', 'Smith machine shrugs', 'Rack pulls / dumbbell shrugs',
    'Upright row', 'Cable upright rows', 'EZ-bar upright row',
  ]],

  // Chest.
  [w([M.chest, M.shoulders], [M.triceps]), [
    'Incline bench press', 'Incline dumbbell press', 'Close-grip incline chest press', 'Incline chest press, close grip',
    'Incline push-ups', 'Incline cable flys', 'Incline dumbbell flys',
  ]],
  [w([M.chest], [M.shoulders]), ['Pec deck flys', 'Dumbbell fly', 'Cable crossover', 'Decline cable crossover', 'Pec deck / decline cable flys', 'Pec deck / machine chest press']],
  [w([M.chest], [M.triceps, M.shoulders]), [
    'Bench press', 'Decline barbell bench press', 'Machine chest press', 'Dumbbell bench press', 'Band chest press',
    'Chest press', 'Push-ups', 'Pushups', 'Basic pushups', 'Pushups to failure', 'Pushups and shoulder taps', 'Wall push-ups',
    'Knee push-ups', 'Wide push-ups', 'Decline push-ups', 'Archer push-ups',
  ]],

  // Back.
  [w([M.lats], [M.biceps, M.brachialis, M.traps]), [
    'Pull-ups', 'Chin-ups', 'Jumping pull-ups', 'Partner-assisted pull-ups', 'Pull-up negatives',
    'Partial ROM pull-ups (bottom)', 'Dead hangs', 'Lat pulldown', 'Back lat pulldown', 'Wide-grip lat pulldown',
    'Close-grip lat pulldown', 'V-bar lat pulldown', 'Reverse-grip lat pulldown', 'Behind-the-neck lat pulldown',
    'Band lat pulldown', 'Straight-arm pulldown',
  ]],
  [w([M.lats], [M.chest, M.triceps]), ['Dumbbell pullover']],
  [w([M.lats, M.traps], [M.biceps, M.brachialis]), [
    'Barbell rows', 'Supine-grip barbell rows', 'Bent-over row', 'Machine rows', 'Single-arm machine rows',
    'Seated cable rows', 'Seated cable rowing', 'Mid row', 'Mid rowing', 'T-bar row', 'One-arm dumbbell row',
    'Chest-supported incline dumbbell row', 'Incline bench chest-supported dumbbell row', 'Renegade row',
    'Inverted row', 'Band row',
  ]],

  // Hinge and legs.
  [w([M.hamstrings, M.glutes], [M.lats, M.abs]), ['Romanian deadlift', 'Stiff-leg deadlift', 'Single-leg RDL', 'Good morning', 'Band good morning']],
  [w([M.hamstrings, M.glutes, M.traps], [M.lats, M.quads, M.abs]), ['Deadlift', 'Rack pulls', 'Kettlebell deadlift']],
  [w([M.glutes], [M.hamstrings]), ['Hip thrust', 'Glute bridges', 'Single-leg glute bridge']],
  // A leg curl is a hamstring lift. The old `curl` keyword gave it the biceps.
  [w([M.hamstrings], [M.calves]), ['Leg curl', 'Lying leg curl', 'Seated leg curl', 'Lying hamstring curls', 'Seated hamstring curl', 'Hamstring curl', 'Nordic curl']],
  [w([M.quads], []), ['Leg extensions']],
  [w([M.quads, M.glutes], [M.hamstrings, M.abs, M.calves]), [
    'Squat', 'Front squats', 'Bodyweight squats', 'Chair squats', 'Goblet squat', 'Sumo squats', 'Pistol squat',
    'Split squat', 'Bulgarian split squat', 'Leg press', 'Narrow-stance leg press', 'Unilateral leg press',
    'Forward lunges', 'Reverse lunges', 'Walking lunges', 'EZ-bar walking lunges', 'Dumbbell walking lunges',
    'Dumbbell lunges', 'Lateral lunges', 'Step-ups',
  ]],
  [w([M.calves, M.soleus], []), ['Calf raises', 'Seated calf raises', 'Heel raises']],
  [w([M.glutes, M.hamstrings], [M.lats]), ['Hyperextension', 'Back extension']],

  // Core.
  [w([M.abs], [M.obliques, M.serratus]), [
    'Plank', 'Hollow hold', 'Hollow rocks', 'Lying leg raises', 'L-sits', 'Sit-ups', 'Mountain climbers',
    'Crunch', 'Crunches', 'Abdominal crunches', 'Bicycle crunches', 'Cable crunches', 'Decline crunches', 'Dead bug', 'Ab wheel rollout',
  ]],
]

const BY_NAME = new Map<string, MuscleWork>()
for (const [work, names] of TABLE) for (const n of names) BY_NAME.set(normalizeExerciseName(n), work)

/** The table's own names, for the test that checks each one is reachable. */
export const MUSCLE_TABLE_NAMES: string[] = TABLE.flatMap(([, names]) => names)

/**
 * Muscles worked by an exercise name, or `null` when the name is not known.
 *
 * Exact match after `normalizeExerciseName`. A name this table does not list
 * is tried once more as the main name of its `exerciseInfo` entry, so an alias
 * there ("Flat barbell bench" of "Bench press") needs no second copy here.
 *
 * **`null`, not an empty result.** "We do not know this lift" and "this lift
 * works no muscles" are different answers, and the views render them
 * differently.
 */
export function muscleWorkFor(name: string): MuscleWork | null {
  const direct = BY_NAME.get(normalizeExerciseName(name))
  if (direct) return direct
  const main = exerciseEntry(name)?.name
  return main ? BY_NAME.get(normalizeExerciseName(main)) ?? null : null
}

/** Every muscle an exercise works, primary first. Empty for an unknown name. */
export function allMusclesForExercise(name: string): number[] {
  const work = muscleWorkFor(name)
  return work ? [...work.primary, ...work.secondary] : []
}
