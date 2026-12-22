import { describe, it, expect } from 'vitest'
import { parseCapture, captureProblem, normalizeExercise, normalizeSpoken, type CaptureCtx, type CaptureResult } from './capture'

const ctx: CaptureCtx = {
  exercises: ['Bench Press', 'Squat', 'Deadlift', 'Overhead Press', 'Lat Pulldown'],
  habits: ['Water', 'Meditate', 'Read'],
  unit: 'kg',
}

describe('parseCapture — gym sets', () => {
  const cases: [string, Partial<Extract<CaptureResult, { kind: 'gym' }>>][] = [
    ['bench 80x5', { exercise: 'Bench Press', weight: 80, reps: 5, unit: 'kg' }],
    ['squat 100×5 @8', { exercise: 'Squat', weight: 100, reps: 5, rpe: 8 }],
    ['ohp 40kg x 8 rpe7', { exercise: 'Overhead Press', weight: 40, reps: 8, rpe: 7, unit: 'kg' }],
    ['bench 135lb x5', { exercise: 'Bench Press', weight: 135, reps: 5, unit: 'lb' }],
  ]
  it.each(cases)('%s', (input, expected) => {
    const r = parseCapture(input, ctx)
    expect(r.kind).toBe('gym')
    expect(r).toMatchObject(expected)
    expect(r.confidence).toBeGreaterThanOrEqual(0.7)
  })

  it('weight-only form: "bench 80kg" → 80kg, no reps', () => {
    const r = parseCapture('bench 80kg', ctx)
    expect(r.kind).toBe('gym')
    if (r.kind === 'gym') {
      expect(r.exercise).toBe('Bench Press')
      expect(r.weight).toBe(80)
      expect(r.unit).toBe('kg')
      expect(r.reps).toBeUndefined()
    }
  })

  it('weight-only form (no unit): "bench 80" → 80kg weight', () => {
    const r = parseCapture('bench 80', ctx)
    expect(r.kind).toBe('gym')
    if (r.kind === 'gym') {
      expect(r.weight).toBe(80)
      expect(r.reps).toBeUndefined()
    }
  })

  it('reps-only form: "pullups 12" → 12 reps, no weight', () => {
    const r = parseCapture('pullups 12', ctx)
    expect(r.kind).toBe('gym')
    if (r.kind === 'gym') {
      expect(r.exercise).toBe('Pull-up')
      expect(r.reps).toBe(12)
      expect(r.weight).toBeUndefined()
    }
  })

  it('single-number form requires a known exercise (else not gym)', () => {
    // unknown name + bare number must NOT be claimed as a gym set
    expect(parseCapture('foobar 50', ctx).kind).not.toBe('gym')
  })

  it('still parses an unknown exercise name, with lower confidence', () => {
    const r = parseCapture('facepull 25x15', ctx)
    expect(r.kind).toBe('gym')
    if (r.kind === 'gym') {
      expect(r.exercise).toBe('Facepull')
      expect(r.weight).toBe(25)
      expect(r.reps).toBe(15)
      expect(r.confidence).toBeLessThan(0.9)
    }
  })
})

describe('parseCapture — cardio', () => {
  it('ran 5k 28min → Run with distance + duration', () => {
    const r = parseCapture('ran 5k 28min', ctx)
    expect(r).toMatchObject({ kind: 'cardio', activity: 'run', distanceKm: 5, durationMin: 28 })
  })
  it('converts miles to km', () => {
    const r = parseCapture('ran 3mi', ctx)
    expect(r.kind).toBe('cardio')
    if (r.kind === 'cardio') expect(r.distanceKm).toBeCloseTo(4.83, 1)
  })
  it('walk 1h 30min → 90 minutes', () => {
    const r = parseCapture('walk 1h 30min', ctx)
    expect(r).toMatchObject({ kind: 'cardio', activity: 'walk', durationMin: 90 })
  })
  it('bare activity word still matches, lower confidence', () => {
    const r = parseCapture('cycled today', ctx)
    expect(r.kind).toBe('cardio')
    expect(r.confidence).toBeLessThan(0.85)
  })
})

describe('parseCapture — metrics', () => {
  it('mood 7', () => {
    expect(parseCapture('mood 7', ctx)).toMatchObject({ kind: 'metric', mood: 7 })
  })
  it('slept 8h', () => {
    expect(parseCapture('slept 8h', ctx)).toMatchObject({ kind: 'metric', sleep: 8 })
  })
  it('combines several metrics in one line', () => {
    expect(parseCapture('mood 8 stress 3', ctx)).toMatchObject({ kind: 'metric', mood: 8, stress: 3 })
  })
  it('clamps out-of-range values', () => {
    const r = parseCapture('mood 99', ctx)
    if (r.kind === 'metric') expect(r.mood).toBe(10)
  })
})

describe('parseCapture — habits', () => {
  it('matches a known habit with a count', () => {
    expect(parseCapture('water 6', ctx)).toMatchObject({ kind: 'habit', habit: 'Water', value: 6 })
  })
  it('matches a bare habit name as a toggle', () => {
    const r = parseCapture('meditate', ctx)
    expect(r).toMatchObject({ kind: 'habit', habit: 'Meditate' })
    if (r.kind === 'habit') expect(r.value).toBeUndefined()
  })
  it('falls through to bullet when no habit matches', () => {
    expect(parseCapture('xyzzy', ctx).kind).toBe('bullet')
  })
  it('does NOT toggle a habit on a mere prefix ("med" ≠ Meditate)', () => {
    const r = parseCapture('med', ctx)
    expect(r.kind).not.toBe('habit')
  })
  it('requires an exact habit-name match (case-insensitive)', () => {
    expect(parseCapture('MEDITATE', ctx)).toMatchObject({ kind: 'habit', habit: 'Meditate' })
  })
  it('does not match a habit when extra (non-count) words follow', () => {
    // "water plants" is a task, not a log against the Water habit.
    expect(parseCapture('water plants', ctx).kind).toBe('bullet')
  })
})

describe('parseCapture — bullet fallback', () => {
  it('arbitrary text becomes a note (never dropped)', () => {
    const r = parseCapture('buy milk and call the dentist', ctx)
    expect(r.kind).toBe('bullet')
    expect(r.raw).toBe('buy milk and call the dentist')
  })
  it('explicit signifiers raise confidence', () => {
    const explicit = parseCapture('t call mom #work', ctx)
    const plain = parseCapture('random thought', ctx)
    expect(explicit.kind).toBe('bullet')
    expect(explicit.confidence).toBeGreaterThan(plain.confidence)
  })
  it('empty input is a zero-confidence bullet', () => {
    expect(parseCapture('   ', ctx)).toMatchObject({ kind: 'bullet', confidence: 0 })
  })
})

describe('normalizeSpoken', () => {
  it('combines tens and ones', () => {
    expect(normalizeSpoken('eighty five')).toBe('85')
    expect(normalizeSpoken('twenty two')).toBe('22')
  })
  it('maps units and connectors', () => {
    expect(normalizeSpoken('eighty kilos by five')).toBe('80 kg x 5')
  })
  it('handles hundreds', () => {
    expect(normalizeSpoken('two hundred')).toBe('200')
    expect(normalizeSpoken('hundred')).toBe('100')
  })
  it('leaves non-number words alone', () => {
    expect(normalizeSpoken('call the dentist')).toBe('call the dentist')
  })
})

describe('parseCapture — dictated (voice) input', () => {
  it('"bench eighty by five" → gym 80x5', () => {
    expect(parseCapture('bench eighty by five', ctx)).toMatchObject({ kind: 'gym', exercise: 'Bench Press', weight: 80, reps: 5 })
  })
  it('"squat hundred by five rpe eight" → gym 100x5 @8', () => {
    expect(parseCapture('squat hundred by five rpe eight', ctx)).toMatchObject({ kind: 'gym', weight: 100, reps: 5, rpe: 8 })
  })
  it('"ran five k" → cardio 5km', () => {
    expect(parseCapture('ran five k', ctx)).toMatchObject({ kind: 'cardio', activity: 'run', distanceKm: 5 })
  })
  it('"mood seven" → metric mood 7', () => {
    expect(parseCapture('mood seven', ctx)).toMatchObject({ kind: 'metric', mood: 7 })
  })
  it('keeps original words for journal bullets', () => {
    const r = parseCapture('call John at five', ctx)
    expect(r.kind).toBe('bullet')
    expect(r.raw).toBe('call John at five')
  })
})

describe('normalizeExercise', () => {
  it('resolves aliases', () => {
    expect(normalizeExercise('bench', ctx.exercises)).toBe('Bench Press')
    expect(normalizeExercise('dl', ctx.exercises)).toBe('Deadlift')
  })
  it('prefix-matches the library', () => {
    expect(normalizeExercise('lat', ctx.exercises)).toBe('Lat Pulldown')
  })
  it('titlecases an unknown name', () => {
    expect(normalizeExercise('cable fly', ctx.exercises)).toBe('Cable Fly')
  })
})

/**
 * The seven sentences the cadence handoff's Search or add box must read.
 * "push" is a search, not a save, so here it only has to stay a plain note
 * (low confidence), which is what lets the panel rank search hits first.
 */
describe('parseCapture · Search or add sentences', () => {
  const ctx = {
    exercises: ['Bench press'], habits: ['Read'],
    foods: ['Poha', 'Dal (lentil curry)', 'Curd / dahi'],
    today: '2026-12-22', // a Tuesday
    clampValues: false,
  }

  it('ran 5k in 28 minutes: a 5 km, 28 minute run', () => {
    expect(parseCapture('ran 5k in 28 minutes', ctx)).toMatchObject({ kind: 'cardio', activity: 'run', distanceKm: 5, durationMin: 28 })
  })

  it('mood 7 saves; mood 14 is refused with the range, never clamped', () => {
    const ok = parseCapture('mood 7', ctx)
    expect(ok).toMatchObject({ kind: 'metric', mood: 7 })
    expect(captureProblem(ok)).toBeNull()
    const bad = parseCapture('mood 14', ctx)
    expect(bad).toMatchObject({ kind: 'metric', mood: 14 })
    expect(captureProblem(bad)).toBe('Mood goes from 0 to 10')
  })

  it('had poha: one serving of poha; a short name finds the full one', () => {
    expect(parseCapture('had poha', ctx)).toMatchObject({ kind: 'food', food: 'Poha', servings: 1 })
    expect(parseCapture('ate 2 dal', ctx)).toMatchObject({ kind: 'food', food: 'Dal (lentil curry)', servings: 2 })
    expect(parseCapture('had a curd', ctx)).toMatchObject({ kind: 'food', food: 'Curd / dahi' })
  })

  it('an unknown food stays a note rather than inventing a food', () => {
    expect(parseCapture('had a long day', ctx).kind).toBe('bullet')
  })

  it('slept 7.5 hours: sleep 7.5', () => {
    expect(parseCapture('slept 7.5 hours', ctx)).toMatchObject({ kind: 'metric', sleep: 7.5 })
  })

  it('call mom Friday: a task for the coming Friday, never today', () => {
    expect(parseCapture('call mom Friday', ctx)).toMatchObject({ kind: 'task', text: 'call mom', date: '2026-12-25' })
    expect(parseCapture('call mom tuesday', ctx)).toMatchObject({ kind: 'task', date: '2026-12-29' })
    expect(parseCapture('t pay rent tomorrow', ctx)).toMatchObject({ kind: 'task', text: 'pay rent', date: '2026-12-23' })
  })

  it('push stays a low-confidence note, so search can lead', () => {
    expect(parseCapture('push', ctx)).toMatchObject({ kind: 'bullet', confidence: 0.3 })
  })
})
