// DRAFT LINES for the 83 home movements (`lib/homeExerciseData.ts`). Data only.
//
// Every line here is NEW, written for the "How to do it" card (Task 13), and
// is hidden in the app until a qualified person approves it. To approve a
// line, add a name and a date: `d(B.push)` becomes
// `d(B.push, 'A. Name', '2027-01-05')`. The full list to read is
// `docs/exercise-drafts.md`.
//
// Pattern: the push-up example in the Cadence task list. Plain names for
// muscles, one line each, no promises about results or pain.
// `easier` and `harder` name a home movement, so Swap can put it in the
// session. They are written only where the movement has none already.
// `steps` is written only where the existing cues are more than three.

import { d, type HowToDraft } from './howToLine'

/** Breathing lines, shared by movements that move the same way. */
export const B = {
  push: 'In on the way down, out as you push up.',
  press: 'In before you press, out as you press up.',
  pull: 'Out as you pull, in as you lower.',
  squat: 'In on the way down, out as you stand up.',
  lunge: 'In as you lower, out as you push back up.',
  hinge: 'In as you bend forward, out as you stand tall.',
  bridge: 'Out as you lift your hips, in as you lower them.',
  lift: 'Out as you lift, in as you lower.',
  extend: 'Out as you straighten your arms, in as you bend them.',
  hold: 'Breathe slowly and evenly. Do not hold your breath.',
  reach: 'Out as you reach, in as you come back.',
  curlUp: 'Out as you curl up, in as you lower.',
  cardio: 'Breathe in a steady rhythm. Slow down if you cannot say a few words.',
  swing: 'Out sharply as your hips snap forward, in as the weight falls.',
}

/** "You should feel it in" lines, in plain names. */
export const F = {
  chest: 'Your chest and the back of your arms.',
  chestOnly: 'Your chest muscles.',
  triceps: 'The back of your upper arms.',
  biceps: 'The front of your upper arms.',
  forearm: 'The front of your upper arms and your forearms.',
  shoulders: 'Your shoulders and the back of your arms.',
  sideShoulder: 'The sides of your shoulders.',
  rearShoulder: 'The back of your shoulders and your upper back.',
  backWide: 'The sides of your back and the front of your arms.',
  backMid: 'Your upper back and the front of your arms.',
  grip: 'Your hands, your forearms and the sides of your back.',
  upperBack: 'Your upper back, between your shoulder blades.',
  lowBack: 'Your lower back and your bottom.',
  thighs: 'The front of your thighs and your bottom.',
  innerThigh: 'Your inner thighs and your bottom.',
  hamstrings: 'The back of your thighs and your bottom.',
  glutes: 'Your bottom and the back of your thighs.',
  glutesOnly: 'Your bottom muscles.',
  calves: 'The back of your lower legs.',
  core: 'Your stomach muscles.',
  sideCore: 'The sides of your waist.',
  cardio: 'Your legs, and your breathing gets faster.',
  full: 'Your legs, your shoulders and your stomach muscles.',
}

const bf = (breathe: string, feel: string, more: HowToDraft = {}): HowToDraft => ({ breathe: d(breathe), feel: d(feel), ...more })

export const HOME_DRAFTS: Record<string, HowToDraft> = {
  // ── Horizontal push ──
  wallpushup: bf(B.push, F.chest),
  inclinepushup: bf(B.push, F.chest),
  kneepushup: bf(B.push, F.chest),
  pushup: bf(B.push, F.chest, { steps: [
    d('Bend your elbows and lower your chest toward the floor.'),
    d('Keep your elbows pointing back, not straight out to the sides.'),
    d('Push the floor away until your arms are straight.'),
  ] }),
  widepushup: bf(B.push, F.chestOnly),
  diamondpushup: bf(B.push, F.triceps, { harder: d('Archer push-ups') }),
  declinepushup: bf(B.push, F.shoulders),
  archerpushup: bf(B.push, F.chest),
  dbfloorpress: bf(B.push, F.chest, { easier: d('Knee push-ups') }),
  dbbenchpress: bf(B.push, F.chest),
  dbfly: bf(B.push, F.chestOnly, { easier: d('Dumbbell floor press') }),
  bandchestpress: bf(B.push, F.chest, { harder: d('Push-ups') }),
  // ── Vertical push ──
  inclinepike: bf(B.push, F.shoulders),
  pikepushup: bf(B.push, F.shoulders),
  elevatedpike: bf(B.push, F.shoulders),
  wallhspu: bf(B.push, F.shoulders),
  dbshoulderpress: bf(B.press, F.shoulders, { easier: d('Band overhead press') }),
  dbarnold: bf(B.press, F.shoulders),
  dblateralraise: bf(B.lift, F.sideShoulder),
  bandoverheadpress: bf(B.press, F.shoulders, { harder: d('Dumbbell shoulder press') }),
  kbpress: bf(B.press, F.shoulders, { easier: d('Dumbbell shoulder press') }),
  // ── Vertical pull ──
  deadhang: bf(B.hold, F.grip),
  scapularpull: bf(B.pull, F.upperBack),
  negativepullup: bf('Breathe in at the top, then out slowly as you lower.', F.backWide),
  bandlatpulldown: bf(B.pull, F.backWide, { harder: d('Pull-up negatives') }),
  chinup: bf(B.pull, F.backWide),
  pullup: bf(B.pull, F.backWide, { steps: [
    d('Hang from the bar with your hands just wider than your shoulders.'),
    d('Pull your elbows down toward your ribs.'),
    d('Bring your chin over the bar, then lower all the way down.'),
  ] }),
  dbpullover: bf('In as the weight goes back, out as you bring it over your chest.', F.backWide),
  // ── Horizontal pull ──
  bandrow: bf(B.pull, F.backMid),
  bandpullapart: bf(B.pull, F.rearShoulder),
  dbrow: bf(B.pull, F.backMid),
  dbbentoverrow: bf(B.pull, F.backMid, { easier: d('One-arm dumbbell row') }),
  dbreversefly: bf(B.lift, F.rearShoulder, { easier: d('Band pull-aparts') }),
  invertedrow: bf(B.pull, F.backMid, { harder: d('Chin-ups') }),
  superman: bf(B.lift, F.lowBack),
  // ── Squat ──
  chairsquat: bf(B.squat, F.thighs),
  squat: bf(B.squat, F.thighs, { steps: [
    d('Stand with your feet shoulder width apart.'),
    d('Bend your hips and knees together and lower as far as your back stays flat.'),
    d('Push through your whole foot and stand up tall.'),
  ] }),
  gobletsquat: bf(B.squat, F.thighs),
  jumpsquat: bf(B.squat, F.thighs),
  pistolsquat: bf(B.squat, F.thighs),
  wallsit: bf(B.hold, 'The front of your thighs.', { harder: d('Bodyweight squats') }),
  calfraise: bf(B.lift, F.calves),
  // ── Single leg ──
  reverselunge: bf(B.lunge, F.thighs),
  lunge: bf(B.lunge, F.thighs),
  walkinglunge: bf(B.lunge, F.thighs),
  sidelunge: bf(B.lunge, F.innerThigh, { easier: d('Bodyweight squats') }),
  splitsquat: bf(B.lunge, F.thighs, { easier: d('Reverse lunges') }),
  bulgarian: bf(B.lunge, F.thighs),
  stepup: bf('Out as you step up, in as you step down.', F.thighs, { easier: d('Chair squats'), harder: d('Bulgarian split squat') }),
  dblunge: bf(B.lunge, F.thighs, { easier: d('Forward lunges') }),
  // ── Hip hinge ──
  glutebridge: bf(B.bridge, F.glutesOnly),
  slglutebridge: bf(B.bridge, F.glutesOnly),
  hipthrust: bf(B.bridge, F.glutesOnly),
  dbrdl: bf(B.hinge, F.hamstrings, { easier: d('Band good morning'), steps: [
    d('Stand tall with the dumbbells in front of your thighs and your knees a little bent.'),
    d('Push your hips back and let the weights slide down your legs.'),
    d('Stop when the back of your thighs feels tight, then push your hips forward to stand.'),
  ] }),
  dbslrdl: bf(B.hinge, F.hamstrings),
  kbdeadlift: bf(B.hinge, F.glutes, { easier: d('Glute bridge') }),
  kbswing: bf(B.swing, F.glutes, { steps: [
    d('Bend at the hips, hold the kettlebell and swing it back between your legs.'),
    d('Push your hips forward hard and stand tall, so the bell floats up to chest height.'),
    d('Let it swing back down and bend at the hips again.'),
  ] }),
  bandgoodmorning: bf(B.hinge, F.hamstrings, { harder: d('Romanian deadlift') }),
  donkeykick: bf(B.lift, F.glutesOnly, { harder: d('Glute bridge') }),
  // ── Core ──
  deadbug: bf(B.reach, F.core),
  plank: bf(B.hold, F.core),
  sideplank: bf(B.hold, F.sideCore, { easier: d('Plank') }),
  hollowhold: bf(B.hold, F.core),
  birddog: bf(B.reach, 'Your lower back, your bottom and your stomach muscles.', { harder: d('Dead bug') }),
  bicycle: bf('Out as you twist, in as you change sides.', F.sideCore, { easier: d('Dead bug') }),
  russiantwist: bf('Out as you turn, in as you come back to the middle.', F.sideCore, { easier: d('Bicycle crunches') }),
  lyinglegraise: bf(B.lift, F.core),
  hanginglegraise: bf(B.lift, F.core),
  pallofpress: bf('Out as you press your hands forward, in as you bring them back.', F.sideCore, { harder: d('Side plank') }),
  suitcasecarry: bf(B.hold, F.sideCore),
  mountainclimber: bf(B.cardio, F.core, { easier: d('Plank'), harder: d('Burpees') }),
  // ── Conditioning ──
  jumpingjack: bf(B.cardio, F.cardio, { harder: d('High knees') }),
  highknees: bf(B.cardio, F.cardio, { easier: d('Jumping jacks'), harder: d('Skater jumps') }),
  lateralskater: bf(B.cardio, F.cardio, { easier: d('High knees') }),
  bearcrawl: bf(B.cardio, F.full, { easier: d('Mountain climbers') }),
  jumprope: bf(B.cardio, F.cardio, { easier: d('Jumping jacks') }),
  burpee: bf(B.cardio, F.full, { easier: d('Mountain climbers') }),
  dbthruster: bf('In as you squat down, out as you stand and press.', F.full, { easier: d('Goblet squat') }),
  // ── Arms ──
  tricepdip: bf('In as you lower, out as you push up.', F.triceps, { harder: d('Diamond push-ups') }),
  dbcurl: bf(B.lift, F.biceps, { easier: d('Band curl') }),
  dbhammercurl: bf(B.lift, F.forearm, { easier: d('Band curl') }),
  dboverheadext: bf(B.extend, F.triceps, { easier: d('Chair tricep dips') }),
  bandcurl: bf(B.lift, F.biceps, { harder: d('Dumbbell curl') }),
}
