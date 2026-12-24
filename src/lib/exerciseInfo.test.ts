import { describe, expect, it } from 'vitest'
import { EXERCISES, exerciseEntry, exerciseInfo, normalizeExerciseName } from './exerciseInfo'
import { PROGRAMS } from './programs'
import { HOME_EXERCISES } from './homeExercises'
import { PULLUP_PROGRESSIONS } from './pullups'
import { EXERCISE_LIBRARY } from './fitness'

/** A program row as the moves it holds: "Warm-up: X" is X, "Superset: A + B" is A and B. */
function moves(row: string): string[] {
  const s = row.replace(/^(Warm-up|Finisher):\s*/, '')
  return s.startsWith('Superset:') ? s.slice('Superset:'.length).split(' + ').map((x) => x.trim()) : [s]
}

/** Every built-in exercise source, in the order a person meets them. */
function sources(): { source: string; names: string[] }[] {
  const out = PROGRAMS.map((p) => {
    const names = new Set<string>()
    for (const w of p.weeks) for (const d of w.days) for (const x of d.exercises) for (const m of moves(x.name)) names.add(m)
    return { source: `Program: ${p.name}`, names: [...names] }
  })
  out.push({ source: 'Home workout movements (lib/homeExerciseData.ts)', names: HOME_EXERCISES.map((x) => x.name) })
  out.push({ source: 'Pull-up progressions (lib/pullups.ts)', names: PULLUP_PROGRESSIONS.map((x) => x.name) })
  out.push({ source: 'Gym exercise library (lib/fitness.ts)', names: [...EXERCISE_LIBRARY] })
  return out
}

describe('exerciseInfo', () => {
  it('gives no running tip to crunches, though "crunches" holds "run"', () => {
    expect(exerciseInfo('Abdominal crunches')).toBeNull()
    expect(exerciseInfo('Cable crunches')).toBeNull()
    expect(exerciseInfo('Bicycle crunches')).toBeNull()
  })

  it('gives no overhead press tip to a lateral raise', () => {
    for (const n of ['Lateral raises', 'Lateral Raise', 'Dumbbell lateral raises', 'Cable lateral raises', 'Side lateral raises']) {
      expect(exerciseInfo(n)?.cue ?? '').not.toMatch(/press in a straight line/)
    }
  })

  it('gives no biceps curl tip to a leg curl', () => {
    for (const n of ['Lying hamstring curls', 'Seated hamstring curl', 'Leg Curl']) expect(exerciseInfo(n)).toBeNull()
  })

  it('matches parts of no words: a known name inside a longer one is not a match', () => {
    expect(exerciseInfo('Squat')).not.toBeNull()
    expect(exerciseInfo('Squat thrusts and a bit more')).toBeNull()
    expect(exerciseInfo('Running')).toBeNull()
    expect(exerciseInfo('Hyperextension')).toBeNull()
    expect(exerciseInfo('interpretive dance')).toBeNull()
  })

  it('matches a name in any case, spacing, punctuation and with or without a final s', () => {
    expect(exerciseEntry('  PULL UP ')?.id).toBe('pull-up')
    expect(exerciseEntry('pull-ups')?.id).toBe('pull-up')
    expect(exerciseEntry('Planks (Tabata 20s/10s)')?.id).toBe('plank')
    expect(normalizeExerciseName('Overhead Press')).toBe('overhead press')
  })

  it('gives every name and alias to one exercise only, and every id once', () => {
    const owner = new Map<string, string>()
    for (const x of EXERCISES) {
      for (const n of [x.name, ...x.aliases]) {
        const key = normalizeExerciseName(n)
        expect(owner.get(key) ?? x.id, `"${n}" is on ${owner.get(key)} and ${x.id}`).toBe(x.id)
        owner.set(key, x.id)
      }
    }
    expect(new Set(EXERCISES.map((x) => x.id)).size).toBe(EXERCISES.length)
  })

  it('lists the tip of every exercise in every built-in program', async () => {
    const tipName = new Map<string, string>([
      ['Brace your core', 'squat'], ['Neutral spine', 'hinge'], ['Retract shoulder', 'chest press'],
      ['Squeeze glutes', 'overhead press'], ['Pull with the elbows', 'row'], ['Start from a full', 'pull-up'],
      ['Pin elbows', 'curl'], ['Keep elbows tucked', 'triceps'], ['Full stretch', 'calf'],
      ['Tuck the pelvis', 'core'], ['Land softly', 'run'],
    ])
    const label = (cue: string) => [...tipName].find(([k]) => cue.startsWith(k))?.[1] ?? '?'
    const lines = [
      '# Exercise tips, every built-in exercise',
      '#',
      '# Written by src/lib/exerciseInfo.test.ts. Do not edit by hand.',
      '# Update with: npx vitest run src/lib/exerciseInfo.test.ts -u',
      '# Each line: exercise name, then the tip it shows ("none" = no tip).',
      '# A superset row is listed as its two moves. "Warm-up:" and',
      '# "Finisher:" labels are taken off.',
    ]
    const seen = new Map<string, boolean>()
    for (const s of sources()) {
      lines.push('', `## ${s.source}`)
      for (const n of s.names) {
        const tip = exerciseInfo(n)
        seen.set(normalizeExerciseName(n), tip != null)
        lines.push(tip ? `${n} | ${label(tip.cue)} | ${tip.cue}` : `${n} | none`)
      }
    }
    const withTip = [...seen.values()].filter(Boolean).length
    lines.push('', '## Count (each different name once)', `with a tip: ${withTip}`, `none: ${seen.size - withTip}`, `total: ${seen.size}`, '')
    await expect(lines.join('\n')).toMatchFileSnapshot('./__snapshots__/exerciseTips.txt')
  })
})
