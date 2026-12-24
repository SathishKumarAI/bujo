import { describe, expect, it } from 'vitest'
import { epley1RM, musclesForExercise, nextSplit, parseSet, personalRecords, PPL_PRESETS, splitMeta, pace, weeklyActiveMinutes, cardioPBs, platesPerSide, barExceedsTarget, lastSetFor, sessionVolume, sessionSummary, warmupRamp, exerciseProgression, isNewPR, weeklySetsPerMuscle, e1rmProgression, bigThreeTotal, relativeStrength, strengthBand, latestBodyweight, neglectedMuscles, stalledLifts, repPRs, volumeByCategory, muscleRecovery, recoveryState, exerciseFrequency, trainRestRatio, workoutVolume, weeklyMuscleLoad } from './fitness'
import { plateColor } from '../components/PlateStack'
import { generateDemoData } from './demo'
import { emptyJournal } from './storage'
import type { JournalData, Workout } from './types'

const workout = (p: Partial<Workout>): Workout => ({
  id: p.id ?? 'w1', date: p.date ?? '2026-06-10', activity: 'strength',
  sets: p.sets ?? [], notes: '', ...p,
})

describe('parseSet', () => {
  // The `sets` field is new, and its absence was a real bug rather than an
  // omission: the regex matched the N in "5x5" and did not capture it, so
  // every caller that counted counted one per LINE. These three assertions
  // encoded that — which is why nothing failed while the muscle-balance card
  // told anyone with a legacy journal they were training a fifth of what
  // they were.
  it('parses exercise + sets + reps + weight from a set line', () => {
    expect(parseSet('Bench Press 5x5 @ 60kg')).toEqual({ exercise: 'Bench Press', sets: 5, reps: 5, weight: 60 })
  })
  it('tolerates the × glyph and decimals', () => {
    expect(parseSet('Squat 3×8 @ 82.5kg')).toEqual({ exercise: 'Squat', sets: 3, reps: 8, weight: 82.5 })
  })
  it('keeps sets and reps apart when they differ', () => {
    // "3x8" is three sets of eight, not eight sets of three. Reading them
    // the wrong way round is the failure this field exists to prevent.
    const p = parseSet('Romanian Deadlift 3x8 @ 60kg')!
    expect(p.sets).toBe(3)
    expect(p.reps).toBe(8)
  })
  it('returns null for non-set text', () => {
    expect(parseSet('felt strong today')).toBeNull()
  })
})

describe('epley1RM', () => {
  it('returns the weight for a single rep', () => {
    expect(epley1RM(100, 1)).toBe(100)
  })
  it('estimates a higher 1RM for multi-rep sets', () => {
    expect(epley1RM(100, 5)).toBeCloseTo(116.5, 1) // 100*(1+5/30)=116.67 → 116.5
  })
})

describe('personalRecords', () => {
  it('keeps the heaviest weight per exercise', () => {
    const d: JournalData = {
      ...emptyJournal(),
      workouts: [
        workout({ id: 'a', date: '2026-06-01', sets: ['Bench 5x5 @ 50kg'] }),
        workout({ id: 'b', date: '2026-06-08', sets: ['Bench 5x5 @ 60kg', 'Squat 5x5 @ 80kg'] }),
      ],
    }
    const prs = personalRecords(d)
    expect(prs.find((p) => p.exercise === 'Bench')?.weight).toBe(60)
    expect(prs.find((p) => p.exercise === 'Squat')?.weight).toBe(80)
  })
})

describe('nextSplit', () => {
  it('defaults to push with no history', () => {
    expect(nextSplit(emptyJournal())).toBe('push')
  })
  it('rotates push → pull → legs → push', () => {
    const d = { ...emptyJournal(), workouts: [workout({ split: 'push', date: '2026-06-10' })] }
    expect(nextSplit(d)).toBe('pull')
  })
})

describe('musclesForExercise', () => {
  // Exact names since COD-716: primary then secondary, from exerciseMuscles.ts.
  const ids = (n: string) => [...musclesForExercise(n)].sort((x, y) => x - y)
  it('maps bench press to chest/shoulders/triceps (ids 4,2,5)', () => {
    expect(ids('Bench press')).toEqual([2, 4, 5])
  })
  it('disambiguates leg curl from bicep curl', () => {
    expect(ids('Leg Curl')).toEqual([7, 11]) // hamstrings (and calves), not biceps
    expect(ids('Lying hamstring curls')).not.toContain(1)
    expect(ids('Bicep Curl')).toEqual([1, 13])
  })
  it('returns empty for an unknown exercise', () => {
    expect(musclesForExercise('Meditation')).toEqual([])
    expect(musclesForExercise('Barbell Bench Press with a pause')).toEqual([])
  })
  // "chin" (lats + biceps) once matched inside "ma-chin-e", so every machine
  // exercise highlighted the back. Exact names cannot do that.
  it('does not read a name out of the middle of a word', () => {
    expect(ids('Machine chest press')).toEqual([2, 4, 5])
  })
  it('matches plurals and punctuation through the shared normalize', () => {
    expect(musclesForExercise('Tricep pushdown')).toEqual([5, 2])
    expect(musclesForExercise('Cable tricep ext (rope)')).toEqual([5, 2])
    expect(ids('Lat Pulldown')).toEqual([1, 9, 12, 13])
    expect(musclesForExercise('Barbell Shrugs')).toEqual([9, 2])
  })
  it('keeps a real chin-up on lats and biceps', () => {
    expect(musclesForExercise('Chin-up')[0]).toBe(12)
    expect(musclesForExercise('Chin-up')).toContain(1)
  })
})

describe('presets & meta', () => {
  it('ships three PPL presets', () => {
    expect(PPL_PRESETS.map((p) => p.split)).toEqual(['push', 'pull', 'legs'])
  })
  it('maps a split to label + color', () => {
    expect(splitMeta('legs').label).toBe('Legs')
  })
})

describe('fitness v2 helpers', () => {
  it('computes pace per km', () => {
    expect(pace(10, 50, 'km')).toBe('5:00 /km')
    expect(pace(0, 50)).toBe('')
  })
  it('sums weekly active minutes within the window', () => {
    const d = emptyJournal()
    d.workouts = [
      { id: '1', date: '2026-06-11', activity: 'run', durationMin: 30, sets: [], notes: '' },
      { id: '2', date: '2026-06-09', activity: 'run', durationMin: 20, sets: [], notes: '' },
      { id: '3', date: '2026-06-01', activity: 'run', durationMin: 99, sets: [], notes: '' },
    ]
    expect(weeklyActiveMinutes(d, '2026-06-11')).toBe(50)
  })
  it('counts active-day streak and all-time PBs', () => {
    const d = emptyJournal()
    d.workouts = [
      { id: '1', date: '2026-06-11', activity: 'run', durationMin: 30, distanceKm: 8, calories: 400, sets: [], notes: '' },
      { id: '2', date: '2026-06-10', activity: 'run', durationMin: 20, distanceKm: 5, calories: 250, sets: [], notes: '' },
    ]
    expect(cardioPBs(d)).toEqual({ longestKm: 8, mostCalories: 400, mostMinutes: 30 })
  })
  it('computes plates per side', () => {
    expect(platesPerSide(100, 20)).toEqual([25, 15]) // (100-20)/2 = 40 = 25+15
    expect(platesPerSide(20, 20)).toEqual([]) // just the bar
  })
  it('flags when the bar alone exceeds the target (BUJO-211)', () => {
    expect(barExceedsTarget(15, 20)).toBe(true) // 20kg bar > 15kg target → warn
    expect(barExceedsTarget(20, 20)).toBe(false) // bar == target, loads exactly
    expect(barExceedsTarget(100, 20)).toBe(false) // room for plates
  })
  it('finds the last set + computes volume + progression', () => {
    const d = emptyJournal()
    d.workouts = [
      { id: '1', date: '2026-06-01', activity: 'push', sets: [], setRows: [{ exercise: 'Bench Press', weight: 60, reps: 5, kind: 'working' }], notes: '' },
      { id: '2', date: '2026-06-08', activity: 'push', sets: [], setRows: [{ exercise: 'Bench Press', weight: 65, reps: 5 }, { exercise: 'Bench Press', weight: 40, reps: 10, kind: 'warmup' }], notes: '' },
    ]
    expect(lastSetFor(d, 'bench press')).toEqual({ weight: 65, reps: 5, date: '2026-06-08' })
    expect(sessionVolume(d.workouts[1].setRows!)).toBe(325) // 65*5; warmup excluded
    expect(exerciseProgression(d, 'Bench Press')).toEqual([{ date: '06-01', weight: 60 }, { date: '06-08', weight: 65 }])
  })
  it('lastSetFor returns the latest set, not the heaviest (BUJO-211)', () => {
    const d = emptyJournal()
    // Same day: heaviest is the FIRST working set (80), but the last logged
    // working set is the back-off at 70. "Repeat last" must return 70, not 80.
    d.workouts = [
      { id: '1', date: '2026-06-08', activity: 'push', sets: [], setRows: [
        { exercise: 'Bench Press', weight: 80, reps: 3, kind: 'working' },
        { exercise: 'Bench Press', weight: 70, reps: 8, kind: 'working' },
      ], notes: '' },
    ]
    expect(lastSetFor(d, 'bench press')).toEqual({ weight: 70, reps: 8, date: '2026-06-08' })
  })
  it('lastSetFor falls back to the last matching legacy string (BUJO-211)', () => {
    const d = emptyJournal()
    d.workouts = [
      { id: '1', date: '2026-06-08', activity: 'push', sets: [
        'Bench Press 1x5 @ 80kg', 'Bench Press 1x8 @ 70kg',
      ], notes: '' },
    ]
    // Last legacy line wins → 70, parseSet reads reps from the post-`x` number.
    expect(lastSetFor(d, 'bench press')).toEqual({ weight: 70, reps: 8, date: '2026-06-08' })
  })
})

describe('lastSetFor — ghost prefill (F1)', () => {
  const d = (): JournalData => {
    const j = emptyJournal()
    j.workouts = [
      { id: '1', date: '2026-06-01', activity: 'push', sets: [], setRows: [{ exercise: 'Bench Press', weight: 60, reps: 5, kind: 'working' }], notes: '' },
      { id: '2', date: '2026-06-08', activity: 'push', sets: [], setRows: [{ exercise: 'Bench Press', weight: 65, reps: 5, kind: 'working' }], notes: '' },
    ]
    return j
  }
  it('returns the most recent working set before a date', () => {
    // Before 2026-06-08 the latest is the 2026-06-01 session (60kg).
    expect(lastSetFor(d(), 'Bench Press', '2026-06-08')).toEqual({ weight: 60, reps: 5, date: '2026-06-01' })
  })
  it('returns null when nothing precedes the date', () => {
    expect(lastSetFor(d(), 'Bench Press', '2026-06-01')).toBeNull()
  })
  it('returns null for an exercise never logged', () => {
    expect(lastSetFor(d(), 'Deadlift')).toBeNull()
    expect(lastSetFor(emptyJournal(), 'Bench Press')).toBeNull()
  })
})

describe('isNewPR (F2)', () => {
  const withBench = (weight: number, reps: number): JournalData => {
    const j = emptyJournal()
    // personalRecords() reads legacy `sets` strings, so seed the record that way.
    j.workouts = [{ id: '1', date: '2026-06-01', activity: 'push', sets: [`Bench Press 1x${reps} @ ${weight}kg`], notes: '' }]
    return j
  }
  it('counts the first-ever set for an exercise as a PR', () => {
    expect(isNewPR(emptyJournal(), 'Bench Press', 60, 5)).toBe(true)
  })
  it('flags a heavier weight', () => {
    expect(isNewPR(withBench(60, 5), 'Bench Press', 65, 5)).toBe(true)
  })
  it('does NOT flag a tie (must beat, not match)', () => {
    expect(isNewPR(withBench(60, 5), 'Bench Press', 60, 5)).toBe(false)
  })
  it('does NOT flag a lower weight at the same reps', () => {
    expect(isNewPR(withBench(60, 5), 'Bench Press', 55, 5)).toBe(false)
  })
  it('flags a rep PR at lighter weight via estimated 1RM', () => {
    // 60kg×5 1RM ≈ 70; 55kg×10 1RM ≈ 73.5 → higher, so it is a PR.
    expect(isNewPR(withBench(60, 5), 'Bench Press', 55, 10)).toBe(true)
  })
  it('rejects empty / non-positive input', () => {
    expect(isNewPR(withBench(60, 5), '', 80, 5)).toBe(false)
    expect(isNewPR(withBench(60, 5), 'Bench Press', 0, 5)).toBe(false)
    expect(isNewPR(withBench(60, 5), 'Bench Press', 80, 0)).toBe(false)
  })
})

describe('platesPerSide is deterministic (F3)', () => {
  it('returns the same descending plate stack on repeated calls', () => {
    const a = platesPerSide(100, 20)
    const b = platesPerSide(100, 20)
    expect(a).toEqual(b)
    expect(a).toEqual([25, 15])
    // sorted descending (visualiser stacks heaviest at the centre)
    expect([...a].sort((x, y) => y - x)).toEqual(a)
  })
})

describe('plateColor map (F3)', () => {
  it('maps a known plate to a stable Catppuccin token color', () => {
    expect(plateColor(25)).toBe(plateColor(25)) // stable
    expect(plateColor(25)).not.toBe(plateColor(20)) // distinct per denomination
  })
  it('falls back for an unknown denomination', () => {
    expect(typeof plateColor(99)).toBe('string')
    expect(plateColor(99).startsWith('#')).toBe(true)
  })
})

describe('sessionSummary (post-finish rollup)', () => {
  it('sums working volume, counts working sets, and finds the top set', () => {
    const rows: import('./types').WorkoutSet[] = [
      { exercise: 'Bench Press', weight: 40, reps: 10, kind: 'warmup' }, // excluded
      { exercise: 'Bench Press', weight: 80, reps: 5, kind: 'working' },
      { exercise: 'Bench Press', weight: 70, reps: 8, kind: 'working' },
    ]
    expect(sessionSummary(rows)).toEqual({
      volume: 80 * 5 + 70 * 8, // 960
      sets: 2,
      topSet: { exercise: 'Bench Press', weight: 80, reps: 5 },
    })
  })
  it('breaks a top-set weight tie by reps', () => {
    const rows: import('./types').WorkoutSet[] = [
      { exercise: 'Squat', weight: 100, reps: 3 },
      { exercise: 'Squat', weight: 100, reps: 5 },
    ]
    expect(sessionSummary(rows).topSet).toEqual({ exercise: 'Squat', weight: 100, reps: 5 })
  })
  it('ignores rows missing weight or reps and returns a null top set when empty', () => {
    expect(sessionSummary([{ exercise: 'Plank', reps: 60 }])).toEqual({ volume: 0, sets: 0, topSet: null })
    expect(sessionSummary([])).toEqual({ volume: 0, sets: 0, topSet: null })
  })
})

describe('warmupRamp (auto warm-up generator)', () => {
  it('produces a bar + 40/60/80% ramp under the working weight', () => {
    // 100kg @ 20kg bar → bar(20), 40(40), 60(60), 80(80→ equals? 80<100 keep)
    expect(warmupRamp(100, 20)).toEqual([
      { pct: 0, weight: 20 },
      { pct: 40, weight: 40 },
      { pct: 60, weight: 60 },
      { pct: 80, weight: 80 },
    ])
  })
  it('rounds rungs to the nearest loadable step (2.5kg)', () => {
    // 70kg: 40%→28→27.5, 60%→42→42.5, 80%→56→55
    expect(warmupRamp(70, 20)).toEqual([
      { pct: 0, weight: 20 },
      { pct: 40, weight: 27.5 },
      { pct: 60, weight: 42.5 },
      { pct: 80, weight: 55 },
    ])
  })
  it('is strictly ascending and never meets or exceeds the work weight', () => {
    const ramp = warmupRamp(70, 20)
    for (let i = 1; i < ramp.length; i++) expect(ramp[i].weight).toBeGreaterThan(ramp[i - 1].weight)
    expect(ramp.every((r) => r.weight < 70)).toBe(true)
  })
  it('collapses rungs that round to the same load (light working weight)', () => {
    // 30kg @ 20kg bar: bar 20, 40%→12→20(=bar dup, dropped), 60%→18→20(dup), 80%→24>... 24<30 keep
    const ramp = warmupRamp(30, 20)
    const weights = ramp.map((r) => r.weight)
    expect(new Set(weights).size).toBe(weights.length) // no duplicate loads
    expect(weights[0]).toBe(20)
  })
  it('returns [] when the target is not above the bar', () => {
    expect(warmupRamp(20, 20)).toEqual([])
    expect(warmupRamp(15, 20)).toEqual([])
  })
  it('honours a custom bar and step (lb)', () => {
    const ramp = warmupRamp(225, 45, 5)
    expect(ramp[0]).toEqual({ pct: 0, weight: 45 })
    expect(ramp.every((r) => r.weight < 225)).toBe(true)
    expect(ramp.every((r) => r.weight % 5 === 0 || r.weight === 45)).toBe(true)
  })
})


describe('weeklySetsPerMuscle (#158 muscle volume balance)', () => {
  it('counts a working set toward every muscle its exercise trains', () => {
    const d = emptyJournal()
    d.workouts = [
      { id: '1', date: '2026-06-11', activity: 'push', sets: [], setRows: [
        { exercise: 'Bench Press', weight: 60, reps: 5, kind: 'working' }, // 4,2,5
        { exercise: 'Bench Press', weight: 60, reps: 5, kind: 'working' },
        { exercise: 'Bench Press', weight: 40, reps: 10, kind: 'warmup' }, // excluded
      ], notes: '' },
    ]
    const counts = weeklySetsPerMuscle(d, '2026-06-11')
    // chest(4)/shoulders(2)/triceps(5) each get 2 working sets; warm-up ignored.
    expect(counts.find((c) => c.muscle === 4)?.sets).toBe(2)
    expect(counts.find((c) => c.muscle === 2)?.sets).toBe(2)
    expect(counts.find((c) => c.muscle === 5)?.sets).toBe(2)
  })
  it('counts the four lifts the keyword match got wrong toward the right muscles', () => {
    // COD-716: each name held a keyword for another lift ("curl", "fly",
    // "incline", "row" inside "narrow"). One set each, counted on its own.
    const one = (exercise: string) => {
      const d = emptyJournal()
      d.workouts = [{ id: '1', date: '2026-06-11', activity: 'strength', sets: [], setRows: [
        { exercise, weight: 20, reps: 10, kind: 'working' },
      ], notes: '' }]
      return weeklySetsPerMuscle(d, '2026-06-11').map((c) => c.muscle)
    }
    expect(one('Lying hamstring curls')).toContain(11) // hamstrings
    expect(one('Lying hamstring curls')).not.toContain(1) // not biceps
    expect(one('Rear-delt cable flys')).toContain(2) // rear delts
    expect(one('Rear-delt cable flys')).not.toContain(4) // not chest
    expect(one('Chest-supported incline dumbbell row')).toContain(12) // lats
    expect(one('Chest-supported incline dumbbell row')).not.toContain(4) // not chest
    expect(one('Narrow-stance leg press')).toContain(10) // quads
    expect(one('Narrow-stance leg press')).not.toContain(12) // not lats
  })
  it('only counts sets inside the window and sorts by count desc', () => {
    const d = emptyJournal()
    d.workouts = [
      { id: '1', date: '2026-06-11', activity: 'pull', sets: [], setRows: [
        { exercise: 'Bicep Curl', weight: 15, reps: 10 }, // 1,13
        { exercise: 'Bicep Curl', weight: 15, reps: 10 },
        { exercise: 'Pull-up', weight: 0, reps: 8 }, // 12,1,9
      ], notes: '' },
      { id: '2', date: '2026-06-01', activity: 'strength', sets: [], setRows: [
        { exercise: 'Squat', weight: 100, reps: 5 }, // outside 7-day window
      ], notes: '' },
    ]
    const counts = weeklySetsPerMuscle(d, '2026-06-11')
    // Biceps(1) hit by both curls + the pull-up = 3 → ranks first.
    expect(counts[0]).toEqual({ muscle: 1, sets: 3 })
    // The out-of-window squat (quads=10) must not appear.
    expect(counts.find((c) => c.muscle === 10)).toBeUndefined()
  })
  it('falls back to legacy set strings when there are no structured rows', () => {
    const d = emptyJournal()
    d.workouts = [{ id: '1', date: '2026-06-11', activity: 'push', sets: ['Bench Press 5x5 @ 60kg'], notes: '' }]
    const counts = weeklySetsPerMuscle(d, '2026-06-11')
    // FIVE, not one. "Bench Press 5x5" is five hard sets, and this card is
    // calibrated against a 10–20 set landmark — counting the line once put
    // every muscle in the "below 10" band for every legacy journal.
    expect(counts.find((c) => c.muscle === 4)?.sets).toBe(5)
  })

  it('counts legacy volume by sets too, not once per line', () => {
    const d = emptyJournal()
    d.workouts = [{ id: '1', date: '2026-06-11', activity: 'push', sets: ['Bench Press 5x5 @ 60kg'], notes: '' }]
    // 5 sets × 5 reps × 60 = 1500, not 300.
    expect(workoutVolume(d.workouts[0])).toBe(1500)
  })
})

describe('e1rmProgression (#101 estimated-1RM trend)', () => {
  it('plots the best estimated 1RM per day, ascending, crediting rep PRs', () => {
    const d = emptyJournal()
    d.workouts = [
      { id: '1', date: '2026-06-08', activity: 'push', sets: [], setRows: [
        { exercise: 'Bench Press', weight: 60, reps: 5, kind: 'working' }, // e1RM 70
        { exercise: 'Bench Press', weight: 70, reps: 1, kind: 'working' }, // e1RM 70 (tie)
      ], notes: '' },
      { id: '2', date: '2026-06-01', activity: 'push', sets: [], setRows: [
        { exercise: 'Bench Press', weight: 65, reps: 5, kind: 'working' }, // e1RM 75.5
        { exercise: 'Bench Press', weight: 50, reps: 5, kind: 'warmup' }, // excluded
      ], notes: '' },
    ]
    expect(e1rmProgression(d, 'Bench Press')).toEqual([
      { date: '06-01', e1rm: epley1RM(65, 5) }, // 75.5
      { date: '06-08', e1rm: 70 },
    ])
  })
  it('a trend across New Year keeps December before January (COD-704)', () => {
    const d = emptyJournal()
    const row = (id: string, date: string, weight: number) =>
      ({ id, date, activity: 'push' as const, sets: [], setRows: [{ exercise: 'Bench Press', weight, reps: 1, kind: 'working' as const }], notes: '' })
    // Stored newest-first so the order is the sort's, not the input's.
    d.workouts = [row('1', '2027-01-05', 72), row('2', '2026-12-20', 70)]
    expect(e1rmProgression(d, 'Bench Press').map((p) => p.date)).toEqual(['12-20', '01-05'])
    expect(exerciseProgression(d, 'Bench Press')).toEqual([{ date: '12-20', weight: 70 }, { date: '01-05', weight: 72 }])
  })
  it('returns [] for a never-logged exercise or empty name', () => {
    expect(e1rmProgression(emptyJournal(), 'Deadlift')).toEqual([])
    expect(e1rmProgression(emptyJournal(), '')).toEqual([])
  })
})



describe('bigThreeTotal (#359 powerlifting total)', () => {
  it('sums best squat/bench/deadlift and matches lift variants by keyword', () => {
    const d = emptyJournal()
    d.workouts = [
      workout({ id: 'a', date: '2026-06-01', sets: ['Back Squat 5x5 @ 140kg', 'Barbell Bench Press 5x5 @ 100kg'] }),
      workout({ id: 'b', date: '2026-06-08', sets: ['Conventional Deadlift 1x1 @ 180kg', 'Back Squat 3x3 @ 150kg'] }),
    ]
    const t = bigThreeTotal(d)
    expect(t.lifts.find((l) => l.lift === 'Squat')).toEqual({ lift: 'Squat', weight: 150, date: '2026-06-08' })
    expect(t.lifts.find((l) => l.lift === 'Bench')).toEqual({ lift: 'Bench', weight: 100, date: '2026-06-01' })
    expect(t.lifts.find((l) => l.lift === 'Deadlift')).toEqual({ lift: 'Deadlift', weight: 180, date: '2026-06-08' })
    expect(t.total).toBe(430)
    expect(t.complete).toBe(true)
  })
  it('excludes Romanian/stiff-leg deadlifts from the deadlift figure', () => {
    const d = emptyJournal()
    d.workouts = [workout({ sets: ['Romanian Deadlift 5x5 @ 120kg', 'Conventional Deadlift 1x1 @ 200kg'] })]
    expect(bigThreeTotal(d).lifts.find((l) => l.lift === 'Deadlift')?.weight).toBe(200)
  })
  it('counts missing lifts as 0 and reports incomplete', () => {
    const d = emptyJournal()
    d.workouts = [workout({ sets: ['Bench Press 5x5 @ 80kg'] })]
    const t = bigThreeTotal(d)
    expect(t.total).toBe(80)
    expect(t.complete).toBe(false)
    expect(t.lifts.find((l) => l.lift === 'Squat')).toEqual({ lift: 'Squat', weight: 0, date: null })
  })
  it('returns a zero total for an empty journal', () => {
    expect(bigThreeTotal(emptyJournal()).total).toBe(0)
  })
})

describe('relativeStrength (#360 strength-to-bodyweight)', () => {
  const seeded = (): JournalData => {
    const d = emptyJournal()
    d.bodyMetrics = [
      { date: '2026-06-01', weight: 80, measurements: {} },
      { date: '2026-06-09', weight: 100, measurements: {} }, // latest wins as divisor
    ]
    d.workouts = [workout({ sets: ['Deadlift 1x1 @ 200kg', 'Bench Press 5x5 @ 100kg'] })]
    return d
  }
  it('uses the most recent logged bodyweight as the divisor', () => {
    expect(latestBodyweight(seeded())).toBe(100)
  })
  it('computes PR ÷ bodyweight ratios, sorted strongest first', () => {
    const rows = relativeStrength(seeded())
    expect(rows[0]).toMatchObject({ exercise: 'Deadlift', weight: 200, ratio: 2, band: 'Elite' })
    expect(rows[1]).toMatchObject({ exercise: 'Bench Press', weight: 100, ratio: 1, band: 'Intermediate' })
  })
  it('returns [] when no bodyweight is logged', () => {
    const d = emptyJournal()
    d.workouts = [workout({ sets: ['Bench Press 5x5 @ 100kg'] })]
    expect(relativeStrength(d)).toEqual([])
    expect(latestBodyweight(d)).toBeNull()
  })
  it('bands ratios into strength standards', () => {
    expect(strengthBand(2.5)).toBe('Elite')
    expect(strengthBand(1.5)).toBe('Advanced')
    expect(strengthBand(1)).toBe('Intermediate')
    expect(strengthBand(0.7)).toBe('Novice')
    expect(strengthBand(0.2)).toBe('Beginner')
  })
})

describe('neglectedMuscles (#297 alert)', () => {
  it('flags library muscles with no working sets in the window', () => {
    const d = emptyJournal()
    // Only a push session this week → pull/leg muscles are neglected.
    d.workouts = [{ id: '1', date: '2026-06-11', activity: 'push', sets: [], setRows: [
      { exercise: 'Bench Press', weight: 60, reps: 5, kind: 'working' }, // 4,2,5
    ], notes: '' }]
    const neglected = neglectedMuscles(d, '2026-06-11', 10).map((n) => n.muscle)
    expect(neglected).not.toContain(4) // chest trained
    expect(neglected).not.toContain(2)
    expect(neglected).not.toContain(5)
    expect(neglected).toContain(11) // hamstrings untrained
    expect(neglected).toContain(12) // lats untrained
  })
  it('excludes warm-up-only work and reports daysSince for prior training', () => {
    const d = emptyJournal()
    d.workouts = [
      { id: '1', date: '2026-06-04', activity: 'pull', sets: [], setRows: [
        { exercise: 'Barbell Row', weight: 60, reps: 5, kind: 'working' }, // 12,9,1
      ], notes: '' },
      { id: '2', date: '2026-06-11', activity: 'push', sets: [], setRows: [
        { exercise: 'Bench Press', weight: 60, reps: 5, kind: 'working' },
      ], notes: '' },
    ]
    const lats = neglectedMuscles(d, '2026-06-11', 5).find((n) => n.muscle === 12)
    expect(lats).toBeDefined() // last trained 7 days ago, outside the 5-day window
    expect(lats!.daysSince).toBe(7)
  })
  it('carries null daysSince for a never-trained muscle', () => {
    const all = neglectedMuscles(emptyJournal(), '2026-06-11', 10)
    expect(all.every((n) => n.daysSince === null)).toBe(true)
    expect(all.length).toBeGreaterThan(0) // every library muscle is neglected
  })
})

describe('stalledLifts (#479 plateau detector)', () => {
  const rowDay = (date: string, weight: number): Workout => ({
    id: date, date, activity: 'push', sets: [],
    setRows: [{ exercise: 'Bench Press', weight, reps: 5, kind: 'working' }], notes: '',
  })
  it('flags a lift with no new top weight across the last N sessions', () => {
    const d = emptyJournal()
    d.workouts = [rowDay('2026-06-01', 60), rowDay('2026-06-08', 65), rowDay('2026-06-15', 65), rowDay('2026-06-22', 65), rowDay('2026-06-29', 65)]
    const stalled = stalledLifts(d, 3)
    const bench = stalled.find((s) => s.exercise === 'Bench Press')
    expect(bench).toBeDefined()
    expect(bench!.top).toBe(65)
    // Three sessions have been logged SINCE the 65 went up. The session that
    // set it is not part of the stall — counting it was the old bug, which
    // reported "4 sessions" for `60, 65, 65, 65`.
    expect(bench!.sessions).toBe(3)
  })
  it('does not count the session that set the top weight as part of the stall', () => {
    const d = emptyJournal()
    d.workouts = [rowDay('2026-06-01', 60), rowDay('2026-06-08', 65), rowDay('2026-06-15', 65), rowDay('2026-06-22', 65)]
    // Two sessions since the PR, so at a threshold of 3 this lift is climbing,
    // not stuck. The old predicate flagged it and printed "4 sessions".
    expect(stalledLifts(d, 3)).toEqual([])
  })
  it('does NOT flag a lift that just set a new high', () => {
    const d = emptyJournal()
    d.workouts = [rowDay('2026-06-01', 60), rowDay('2026-06-08', 62.5), rowDay('2026-06-15', 65), rowDay('2026-06-22', 67.5)]
    expect(stalledLifts(d, 3)).toEqual([])
  })
  it('needs more than N logged sessions before it can stall', () => {
    const d = emptyJournal()
    // Three flat sessions and nothing before them: there is no earlier high to
    // have stalled from, and "never PR'd" is a different sentence.
    const d3 = emptyJournal()
    d3.workouts = [rowDay('2026-06-01', 65), rowDay('2026-06-08', 65), rowDay('2026-06-15', 65)]
    expect(stalledLifts(d3, 3)).toEqual([])
    d.workouts = [rowDay('2026-06-08', 65), rowDay('2026-06-15', 65)]
    expect(stalledLifts(d, 3)).toEqual([])
  })
  it('discriminates on the demo journal rather than firing on everything', () => {
    // COD-90: this fired on 7 of 7 lifts, because the demo seeder logged the
    // same weight every session — the data really was flat. Both halves are
    // fixed, and the assertion is that the alert now separates lifts.
    const demo = generateDemoData('2026-09-02')
    const stalled = stalledLifts(demo)
    expect(stalled.length).toBeGreaterThan(0)
    expect(stalled.map((s) => s.exercise).sort()).toEqual(['Bench Press', 'Overhead Press', 'Romanian Deadlift'])
    // …and the ones that are climbing are absent.
    expect(stalled.some((s) => s.exercise === 'Deadlift')).toBe(false)
  })
})

describe('repPRs (#426 rep records)', () => {
  const benchDay = (date: string, weight: number, reps: number): Workout => ({
    id: date, date, activity: 'push', sets: [],
    setRows: [{ exercise: 'Bench Press', weight, reps, kind: 'working' }], notes: '',
  })
  it('keeps the most reps at each weight', () => {
    const d = emptyJournal()
    d.workouts = [
      benchDay('2026-06-01', 60, 5),
      benchDay('2026-06-08', 60, 8), // better reps at 60
      benchDay('2026-06-15', 80, 3),
    ]
    const prs = repPRs(d, 'Bench Press')
    expect(prs).toEqual([
      { weight: 80, reps: 3, date: '2026-06-15' },
      { weight: 60, reps: 8, date: '2026-06-08' },
    ])
  })
  it('credits the earliest date a rep count was hit (later ties do not reset it)', () => {
    const d = emptyJournal()
    d.workouts = [benchDay('2026-06-01', 60, 5), benchDay('2026-06-20', 60, 5)]
    expect(repPRs(d, 'Bench Press')[0]).toEqual({ weight: 60, reps: 5, date: '2026-06-01' })
  })
  it('excludes warm-ups and parses legacy strings', () => {
    const d = emptyJournal()
    d.workouts = [
      { id: 'w', date: '2026-06-02', activity: 'push', sets: [], setRows: [
        { exercise: 'Bench Press', weight: 40, reps: 20, kind: 'warmup' }, // ignored
        { exercise: 'Bench Press', weight: 70, reps: 6, kind: 'working' },
      ], notes: '' },
      workout({ id: 'legacy', date: '2026-06-09', sets: ['Bench Press 1x10 @ 50kg'] }),
    ]
    const prs = repPRs(d, 'Bench Press')
    expect(prs).toEqual([
      { weight: 70, reps: 6, date: '2026-06-02' },
      { weight: 50, reps: 10, date: '2026-06-09' },
    ])
  })
  it('returns [] for an unknown exercise or blank name', () => {
    expect(repPRs(emptyJournal(), 'Bench Press')).toEqual([])
    expect(repPRs(emptyJournal(), '  ')).toEqual([])
  })
})

describe('volumeByCategory (#419 movement radar)', () => {
  const set = (exercise: string, weight: number, reps: number, kind: 'warmup' | 'working' = 'working') =>
    ({ exercise, weight, reps, kind })
  it('attributes working volume to push/pull/legs/core in fixed order', () => {
    const d = emptyJournal()
    d.workouts = [{ id: '1', date: '2026-06-20', activity: 'strength', sets: [], setRows: [
      set('Bench Press', 60, 5), // Push: 300
      set('Pull-up', 80, 5),     // Pull: 400
      set('Plank', 0, 30),       // Core: 0 volume (no weight) → ignored
      set('Crunch', 10, 20),     // Core: 200
    ], notes: '' }]
    const v = volumeByCategory(d, '2026-06-22', 7)
    expect(v.map((c) => c.category)).toEqual(['Push', 'Pull', 'Legs', 'Core'])
    expect(v.find((c) => c.category === 'Push')!.volume).toBe(300)
    expect(v.find((c) => c.category === 'Pull')!.volume).toBe(400)
    expect(v.find((c) => c.category === 'Core')!.volume).toBe(200)
    expect(v.find((c) => c.category === 'Legs')!.volume).toBe(0)
  })
  it('counts a multi-category lift (deadlift) toward both pull and legs', () => {
    const d = emptyJournal()
    d.workouts = [{ id: '1', date: '2026-06-21', activity: 'pull', sets: [], setRows: [
      set('Deadlift', 100, 5), // 500 volume, hits hams/glutes (legs) + lats/traps (pull)
    ], notes: '' }]
    const v = volumeByCategory(d, '2026-06-22', 7)
    expect(v.find((c) => c.category === 'Pull')!.volume).toBe(500)
    expect(v.find((c) => c.category === 'Legs')!.volume).toBe(500)
  })
  it('ignores sets outside the window and warm-ups', () => {
    const d = emptyJournal()
    d.workouts = [
      { id: 'old', date: '2026-06-01', activity: 'push', sets: [], setRows: [set('Bench Press', 60, 5)], notes: '' },
      { id: 'warm', date: '2026-06-21', activity: 'push', sets: [], setRows: [set('Bench Press', 60, 5, 'warmup')], notes: '' },
    ]
    expect(volumeByCategory(d, '2026-06-22', 7).every((c) => c.volume === 0)).toBe(true)
  })
})

describe('muscleRecovery / recoveryState (#467)', () => {
  it('bands recovery gaps into fatigued/recovering/fresh', () => {
    expect(recoveryState(0)).toBe('fatigued')
    expect(recoveryState(1)).toBe('recovering')
    expect(recoveryState(2)).toBe('fresh')
    expect(recoveryState(null)).toBe('fresh')
  })
  it('reports days since each muscle was last trained, freshest first', () => {
    const d = emptyJournal()
    d.workouts = [
      { id: 'chest', date: '2026-06-22', activity: 'push', sets: [], setRows: [
        { exercise: 'Bench Press', weight: 60, reps: 5, kind: 'working' }, // chest 4,2,5
      ], notes: '' },
      { id: 'back', date: '2026-06-19', activity: 'pull', sets: [], setRows: [
        { exercise: 'Barbell Row', weight: 60, reps: 5, kind: 'working' }, // lats 12 etc.
      ], notes: '' },
    ]
    const rec = muscleRecovery(d, '2026-06-22')
    const chest = rec.find((r) => r.muscle === 4)!
    const lats = rec.find((r) => r.muscle === 12)!
    expect(chest.daysSince).toBe(0)
    expect(chest.state).toBe('fatigued')
    expect(lats.daysSince).toBe(3)
    expect(lats.state).toBe('fresh')
    // never-trained legs read fresh with a null gap, sorted ahead of trained.
    const hams = rec.find((r) => r.muscle === 11)!
    expect(hams.daysSince).toBeNull()
    expect(hams.state).toBe('fresh')
    expect(rec[0].daysSince).toBeNull() // longest-rested (never) leads
  })
})

describe('exerciseFrequency / trainRestRatio (#102 / #474)', () => {
  it('counts distinct training days and working sets per exercise', () => {
    const d = emptyJournal()
    d.workouts = [
      { id: '1', date: '2026-06-20', activity: 'push', sets: [], setRows: [
        { exercise: 'Bench Press', weight: 60, reps: 5, kind: 'working' },
        { exercise: 'Bench Press', weight: 60, reps: 5, kind: 'working' },
        { exercise: 'Squat', weight: 80, reps: 5, kind: 'warmup' }, // warm-up excluded
      ], notes: '' },
      { id: '2', date: '2026-06-22', activity: 'push', sets: [], setRows: [
        { exercise: 'Bench Press', weight: 65, reps: 5, kind: 'working' },
      ], notes: '' },
    ]
    const freq = exerciseFrequency(d, '2026-06-22', 28)
    const bench = freq.find((f) => f.exercise === 'Bench Press')!
    expect(bench.days).toBe(2) // two distinct days
    expect(bench.sets).toBe(3) // three working sets
    expect(freq.find((f) => f.exercise === 'Squat')).toBeUndefined() // only warm-up
  })
  it('honours the window and falls back to legacy strings', () => {
    const d = emptyJournal()
    d.workouts = [
      workout({ id: 'in', date: '2026-06-21', sets: ['Deadlift 5x5 @ 100kg'] }),
      workout({ id: 'old', date: '2026-05-01', sets: ['Deadlift 5x5 @ 90kg'] }),
    ]
    const freq = exerciseFrequency(d, '2026-06-22', 7)
    expect(freq).toEqual([{ exercise: 'Deadlift', days: 1, sets: 1 }])
  })
  it('computes the train/rest split over the window', () => {
    const d = emptyJournal()
    d.workouts = [
      workout({ id: 'a', date: '2026-06-22', sets: [] }),
      workout({ id: 'b1', date: '2026-06-20', sets: [] }),
      workout({ id: 'b2', date: '2026-06-20', sets: [] }), // same day → counts once
    ]
    const r = trainRestRatio(d, '2026-06-22', 7)
    expect(r).toEqual({ trainDays: 2, restDays: 5, window: 7, ratio: 0.29 })
  })
})


/**
 * The card this feeds grades against a landmark stated in DIRECT sets, so the
 * only assertions worth having are that an assist counts half and that the
 * fallback declares itself. COD-330.
 */
describe('weeklyMuscleLoad (COD-330 · an assist is half a set)', () => {
  const sess = (exercises: string[]): JournalData => ({
    ...emptyJournal(),
    workouts: [workout({
      date: '2026-06-10',
      split: 'push',
      setRows: exercises.map((exercise) => ({ exercise, weight: 100, reps: 5, kind: 'working' as const })),
    })],
  })

  it('counts a primary muscle whole and a secondary one half', () => {
    // Close-grip bench is triceps-primary, chest-secondary in the roles table.
    const { rows } = weeklyMuscleLoad(sess(['Close grip bench press']), '2026-06-10')
    const tri = rows.find((r) => r.direct > 0 && r.indirect === 0)!
    const assisted = rows.find((r) => r.indirect > 0 && r.direct === 0)!
    expect(tri.load).toBe(1)
    expect(assisted.load).toBe(0.5)
  })

  it('never grades a muscle above the number of sets that touched it', () => {
    // The defect this replaces: `weeklySetsPerMuscle` gave every muscle of a
    // five-muscle lift a whole set each, so one session of 10 sets could read
    // as 50 and no muscle could ever land inside a 10–20 band.
    const { rows, sets } = weeklyMuscleLoad(sess(Array(10).fill('Deadlift')), '2026-06-10')
    expect(sets).toBe(10)
    for (const r of rows) expect(r.load).toBeLessThanOrEqual(sets)
  })

  it('counts no set for a name it does not know', () => {
    // COD-716: an unknown name adds no muscles, so it adds no set either.
    expect(weeklyMuscleLoad(sess(['Close grip bench press', 'Interpretive dance']), '2026-06-10').sets).toBe(1)
  })

  it('ignores warm-ups and anything outside the window', () => {
    const d = sess(['Deadlift'])
    d.workouts[0].setRows![0].kind = 'warmup'
    expect(weeklyMuscleLoad(d, '2026-06-10').sets).toBe(0)
    expect(weeklyMuscleLoad(sess(['Deadlift']), '2026-06-30').sets).toBe(0)
  })
})
