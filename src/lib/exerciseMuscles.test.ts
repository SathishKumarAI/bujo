import { describe, it, expect } from 'vitest'
import { M, MUSCLE_TABLE_NAMES, muscleWorkFor, allMusclesForExercise } from './exerciseMuscles'
import { EXERCISES, normalizeExerciseName } from './exerciseInfo'
import { MUSCLES } from './muscles'
import { builtInExerciseSources } from './builtInExercises'

const NAME = new Map(MUSCLES.map((m) => [m.id, m.name]))

describe('muscleWorkFor', () => {
  it('gives a leg curl the hamstrings, not the biceps', () => {
    for (const n of ['Leg Curl', 'Lying hamstring curls', 'Seated hamstring curl', 'Lying leg curl']) {
      expect(muscleWorkFor(n)?.primary, n).toEqual([M.hamstrings])
      expect(allMusclesForExercise(n), n).not.toContain(M.biceps)
    }
  })

  it('matches parts of no words: a known name inside a longer one is not a match', () => {
    expect(muscleWorkFor('Squat')).not.toBeNull()
    expect(muscleWorkFor('Squat thrusts and a bit more')).toBeNull()
    expect(muscleWorkFor('Curl')).toBeNull()
    expect(muscleWorkFor('Bench')).toBeNull()
    // "narrow" holds "row"; it used to give a leg press the lats.
    expect(muscleWorkFor('Narrow-stance leg press')?.primary).toEqual([M.quads, M.glutes])
    expect(muscleWorkFor('interpretive dance')).toBeNull()
    expect(muscleWorkFor('')).toBeNull()
    expect(allMusclesForExercise('interpretive dance')).toEqual([])
  })

  it('gives a bent-over fly the rear delts and a chest-supported row the back', () => {
    expect(muscleWorkFor('Bent-over flys')?.primary).toEqual([M.shoulders, M.traps])
    expect(muscleWorkFor('Chest-supported incline dumbbell row')?.primary).toEqual([M.lats, M.traps])
  })

  it('reads an exerciseInfo alias as its main name', () => {
    // "Flat barbell bench" is an alias of "Bench press" in exerciseInfo.ts only.
    expect(muscleWorkFor('Flat barbell bench')).toBe(muscleWorkFor('Bench press'))
    expect(muscleWorkFor('  BACK SQUAT ')).toBe(muscleWorkFor('Squat'))
  })

  it('gives every exerciseInfo alias the muscles of its main name', () => {
    for (const x of EXERCISES) {
      for (const a of x.aliases) expect(muscleWorkFor(a), `${a} of ${x.name}`).toBe(muscleWorkFor(x.name))
    }
  })

  it('lists every name once, and every name reaches its own row', () => {
    const keys = MUSCLE_TABLE_NAMES.map(normalizeExerciseName)
    expect(keys.filter((k, i) => keys.indexOf(k) !== i)).toEqual([])
    for (const n of MUSCLE_TABLE_NAMES) expect(muscleWorkFor(n), n).not.toBeNull()
  })

  it('never names a muscle the anatomy art cannot draw, nor one muscle twice', () => {
    for (const n of MUSCLE_TABLE_NAMES) {
      const w = muscleWorkFor(n)!
      for (const id of [...w.primary, ...w.secondary]) expect(NAME.has(id), `${n} → unknown muscle id ${id}`).toBe(true)
      expect(w.primary.filter((p) => w.secondary.includes(p)), n).toEqual([])
    }
  })

  it('lists the muscles of every exercise in every built-in program', async () => {
    const list = (ids: number[]) => ids.map((id) => NAME.get(id)).join(', ')
    const lines = [
      '# Muscles, every built-in exercise',
      '#',
      '# Written by src/lib/exerciseMuscles.test.ts. Do not edit by hand.',
      '# Update with: npx vitest run src/lib/exerciseMuscles.test.ts -u',
      '# Each line: exercise name | primary | secondary ("none" = no muscles).',
      '# A superset row is listed as its two moves. "Warm-up:" and',
      '# "Finisher:" labels are taken off.',
    ]
    const seen = new Map<string, boolean>()
    for (const s of builtInExerciseSources()) {
      lines.push('', `## ${s.source}`)
      for (const n of s.names) {
        const w = muscleWorkFor(n)
        seen.set(normalizeExerciseName(n), w != null)
        lines.push(w ? `${n} | ${list(w.primary)} | ${list(w.secondary) || '-'}` : `${n} | none`)
      }
    }
    const mapped = [...seen.values()].filter(Boolean).length
    lines.push('', '## Count (each different name once)', `with muscles: ${mapped}`, `none: ${seen.size - mapped}`, `total: ${seen.size}`, '')
    await expect(lines.join('\n')).toMatchFileSnapshot('./__snapshots__/exerciseMuscles.txt')
  })
})
