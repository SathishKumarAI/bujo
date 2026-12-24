import { describe, expect, it } from 'vitest'
import { emptyJournal, exportJSON, exportMarkdown, importJSON, migrate, seedJournal } from './storage'
import { SCHEMA_VERSION } from './types'
import { entriesCsv } from './csv'
import { tasksToICS } from './ics'

describe('migrate', () => {
  it('turns private labels on for a new journal and leaves an older one as it was', () => {
    // Owner, 2026-12-22: on by default. A journal that never stored the switch
    // keeps showing names, so nobody's screen changes under them.
    expect(migrate(null).settings.discreetRecovery).toBe(true)
    expect(migrate({ entries: [] }).settings.discreetRecovery).toBe(true)
    expect(migrate({ settings: { theme: 'clay' } }).settings.discreetRecovery).toBe(false)
    expect(migrate({ settings: { discreetRecovery: true } }).settings.discreetRecovery).toBe(true)
    expect(migrate({ settings: { discreetRecovery: false } }).settings.discreetRecovery).toBe(false)
  })

  it('fills missing keys from an empty base', () => {
    const m = migrate({ entries: [{ id: 'x' }] })
    expect(m.version).toBeGreaterThan(0)
    expect(m.habits).toEqual([])
    expect(m.settings.theme).toBe('cadence')
    expect(m.nofap.relapses).toEqual([])
  })

  it('does not flip a theme somebody already chose', () => {
    // The default moved mocha → latte → clay (2026-12-13) → cadence (2026-12-22). `migrate` spreads the stored `settings`
    // OVER the defaults, so this holds by construction — but "by construction"
    // is what every silent settings reset was also true of right up until it
    // was not, and a theme reset is the most visible possible one.
    expect(migrate({ settings: { theme: 'mocha' } }).settings.theme).toBe('mocha')
    expect(migrate({ settings: { theme: 'neon' } }).settings.theme).toBe('neon')
    // A journal that stored no theme at all is a fresh one, and gets the new
    // default rather than the old one.
    expect(migrate({ habits: [] }).settings.theme).toBe('cadence')
  })
  it('returns a clean base for garbage input', () => {
    expect(migrate(null).entries).toEqual([])
    expect(migrate('nope').entries).toEqual([])
  })
  it('preserves provided settings over defaults', () => {
    const m = migrate({ settings: { theme: 'latte' } })
    expect(m.settings.theme).toBe('latte')
    expect(m.settings.tempUnit).toBe('F') // default kept
  })
})

describe('migrate — schema 3 workouts', () => {
  const v2 = (unit: 'km' | 'mi', workouts: Record<string, unknown>[]) => ({
    version: 2, settings: { distanceUnit: unit }, workouts,
  })
  const run = (distanceKm?: number) => ({ id: 'w1', date: '2026-06-10', activity: 'Run', sets: [], notes: '', distanceKm })

  it('normalises free-form activity labels to registry keys', () => {
    const m = migrate(v2('km', [
      { id: 'a', date: '2026-06-10', activity: 'Run', sets: [], notes: '' },
      { id: 'b', date: '2026-06-10', activity: 'Home', sets: [], notes: '' },
      { id: 'c', date: '2026-06-10', activity: 'Push day', split: 'push', sets: [], notes: '' },
    ]))
    expect(m.workouts.map((w) => w.activity)).toEqual(['run', 'homeWorkout', 'push'])
  })

  it('normalises activity even on an already-versioned journal (old clients still sync)', () => {
    const m = migrate({ version: 3, settings: { distanceUnit: 'km' }, workouts: [
      { id: 'a', date: '2026-06-10', activity: 'Run', sets: [], notes: '' },
    ] })
    expect(m.workouts[0].activity).toBe('run')
  })

  it('converts a v2 mi journal to canonical kilometres', () => {
    const m = migrate(v2('mi', [run(3)]))
    expect(m.workouts[0].distanceKm).toBeCloseTo(4.828, 2)
  })

  it('leaves a v2 km journal alone — its values were already metric', () => {
    expect(migrate(v2('km', [run(3)])).workouts[0].distanceKm).toBe(3)
  })

  it('does NOT re-convert a v3 journal, however many times it is loaded', () => {
    // The whole reason the conversion is version-gated: it is not idempotent,
    // and a second pass would multiply by 1.61 again on every app start.
    const once = migrate(v2('mi', [run(3)]))
    const twice = migrate(once)
    const thrice = migrate(twice)
    expect(twice.workouts[0].distanceKm).toBe(once.workouts[0].distanceKm)
    expect(thrice.workouts[0].distanceKm).toBe(once.workouts[0].distanceKm)
  })

  it('stamps the current schema version so the gate closes behind it', () => {
    expect(migrate(v2('mi', [run(3)])).version).toBe(SCHEMA_VERSION)
  })

  it('leaves a distance-less session untouched', () => {
    expect(migrate(v2('mi', [run(undefined)])).workouts[0].distanceKm).toBeUndefined()
  })

  it('treats a versionless legacy journal as pre-v3', () => {
    const m = migrate({ settings: { distanceUnit: 'mi' }, workouts: [run(3)] })
    expect(m.workouts[0].distanceKm).toBeCloseTo(4.828, 2)
  })
})

describe('seedJournal', () => {
  it('includes starter habits', () => {
    expect(seedJournal().habits.length).toBeGreaterThan(0)
  })
})

describe('export/import round-trip', () => {
  it('survives a JSON round-trip', () => {
    const j = seedJournal()
    const restored = importJSON(exportJSON(j))
    expect(restored.habits).toHaveLength(j.habits.length)
  })

  it('round-trips every new optional field (no backup data loss)', () => {
    const j = emptyJournal()
    j.fasts = [{ id: 'f1', start: '2026-06-10T20:00:00Z', end: '2026-06-11T12:00:00Z' }]
    j.habitTimes = { '2026-06-11': { h1: '2026-06-11T07:00:00Z' } }
    j.habitNotes = { '2026-06-11': { h1: 'felt great' } }
    j.metrics = [{ date: '2026-06-11', mood: 7, energy: 8 }]
    j.habits = [{ id: 'h1', name: 'Read', category: 'wellness', color: 'peach', startedOn: '2026-06-01', timeOfDay: 'morning', cue: 'after coffee', type: 'count', target: 8, floor: 3 }]
    j.settings = { ...j.settings, selfHostUrl: 'http://localhost:3000', selfHostToken: 'tok', fastTargetHours: 18, currencySymbol: '€' }
    // #123 cost/day + #316 commitment on the primary streak.
    j.nofap = { ...j.nofap, costPerDay: 12, commitment: { quitDate: '2026-06-01', reason: 'for my kids' }, addictions: [{ id: 'ad1', name: 'Sugar', startedOn: '2026-06-01', best: 5, relapses: [], costPerDay: 4 }] }
    // #95/#261 custom-goal deadline.
    j.customGoals = [{ id: 'cg1', label: 'Save', target: 500, value: 100, due: '2026-12-31', createdAt: '2026-06-01' }]
    // Typing-practice tracker.
    j.typingSessions = [{ id: 't1', date: '2026-06-11', durationMin: 30, wpm: 72, accuracy: 96, source: 'Monkeytype' }]
    j.settings = { ...j.settings, typingGoalMin: 45 }

    const r = importJSON(exportJSON(j))
    expect(r.fasts).toEqual(j.fasts)
    expect(r.habitTimes).toEqual(j.habitTimes)
    expect(r.habitNotes).toEqual(j.habitNotes)
    expect(r.metrics[0].energy).toBe(8)
    expect(r.habits[0].cue).toBe('after coffee')
    expect(r.habits[0].timeOfDay).toBe('morning')
    expect(r.habits[0].floor).toBe(3) // #280
    expect(r.settings.selfHostUrl).toBe('http://localhost:3000')
    expect(r.settings.fastTargetHours).toBe(18)
    expect(r.settings.currencySymbol).toBe('€') // #123
    expect(r.nofap.costPerDay).toBe(12) // #123
    expect(r.nofap.commitment).toEqual({ quitDate: '2026-06-01', reason: 'for my kids' }) // #316
    expect(r.nofap.addictions?.[0].costPerDay).toBe(4) // #123
    expect(r.customGoals?.[0].due).toBe('2026-12-31') // #95/#261
    expect(r.typingSessions?.[0]).toEqual(j.typingSessions![0]) // typing tracker
    expect(r.settings.typingGoalMin).toBe(45)
  })

  it('migrate loads old data lacking every new optional field (back-compat)', () => {
    // A pre-feature payload: habits/goals/nofap with none of the new fields.
    const old = {
      habits: [{ id: 'h1', name: 'Water', category: 'food', color: 'sky', startedOn: '2026-01-01', type: 'count', target: 8 }],
      customGoals: [{ id: 'cg1', label: 'Save', target: 500, value: 0, createdAt: '2026-01-01' }],
      nofap: { startedOn: '2026-01-01', best: 0, relapses: [] },
    }
    const m = migrate(old)
    expect(m.habits[0].floor).toBeUndefined()
    expect(m.customGoals?.[0].due).toBeUndefined()
    expect(m.nofap.costPerDay).toBeUndefined()
    expect(m.nofap.commitment).toBeUndefined()
    expect(m.settings.currencySymbol).toBeUndefined()
    // Typing tracker absent in old payloads → seeded empty, goal unset.
    expect(m.typingSessions).toEqual([])
    expect(m.settings.typingGoalMin).toBeUndefined()
  })
})

describe('exportMarkdown', () => {
  it('renders entries grouped by day with checkboxes', () => {
    const j = emptyJournal()
    j.entries.push({
      id: 'a', date: '2026-06-10', type: 'task', text: 'do thing',
      status: 'done', important: false, memory: false, tags: [], createdAt: '2026-06-10',
    })
    const md = exportMarkdown(j)
    expect(md).toContain('## 2026-06-10')
    expect(md).toContain('- [x] do thing')
  })
})

describe('a started task survives every way out and back in', () => {
  const started = (): ReturnType<typeof emptyJournal> => {
    const j = emptyJournal()
    j.entries.push({
      id: 's', date: '2026-06-10', type: 'task', text: 'write the report',
      status: 'started', important: false, memory: false, tags: [], createdAt: '2026-06-10',
    })
    return j
  }
  it('save and migrate keep it started, and a journal with none is unchanged', () => {
    expect(importJSON(exportJSON(started())).entries[0].status).toBe('started')
    expect(migrate(JSON.parse(JSON.stringify(started()))).entries[0].status).toBe('started')
    const old = emptyJournal()
    old.entries.push({ ...started().entries[0], status: 'open' })
    expect(importJSON(exportJSON(old)).entries[0].status).toBe('open')
  })
  it('CSV names it, Markdown draws it half-ticked, the calendar feed says so', () => {
    expect(entriesCsv(started())).toContain('task,started,')
    expect(exportMarkdown(started())).toContain('- [/] write the report')
    expect(tasksToICS(started(), new Date())).toContain('write the report (started)')
  })
})

describe('habit polarity — the seed, and the journals that predate it', () => {
  // The bug these catch, in one sentence: the reminder banner said "Log Alcohol
  // today to keep your 3-day streak alive", because `avoid` was never set on
  // anything and a quit habit was therefore indistinguishable from Exercise.

  it('seeds the three quit habits as quit habits', () => {
    const byName = Object.fromEntries(seedJournal().habits.map((h) => [h.name, h]))
    expect(byName.Caffeine.avoid).toBe(true)
    expect(byName.Sugar.avoid).toBe(true)
    expect(byName.Alcohol.avoid).toBe(true)
  })

  it('leaves the build habits alone — polarity is not blanket-applied', () => {
    const byName = Object.fromEntries(seedJournal().habits.map((h) => [h.name, h]))
    for (const n of ['Vegetables', 'Water 2L', 'Exercise', 'Vitamins', 'Read']) {
      expect(byName[n].avoid).toBeUndefined()
    }
  })

  it('migrates a pre-v4 journal, so an existing user is fixed too', () => {
    // Fixing the seed fixes nobody who already has a journal, which is everybody.
    const old = {
      ...emptyJournal(),
      version: 3,
      habits: [
        { id: 'a', name: 'Alcohol', category: 'stimulant', color: 'red', startedOn: '2026-01-01' },
        { id: 'b', name: 'Exercise', category: 'movement', color: 'teal', startedOn: '2026-01-01' },
      ],
    }
    const got = migrate(old)
    expect(got.habits.find((h) => h.name === 'Alcohol')?.avoid).toBe(true)
    expect(got.habits.find((h) => h.name === 'Exercise')?.avoid).toBeUndefined()
    expect(got.version).toBe(SCHEMA_VERSION)
  })

  it('does not re-flag a habit the user already unticked after the migration ran', () => {
    // One-shot by design: once the journal is saved at v4 the migration is not
    // reached again, so a deliberate untick sticks. Without the version gate
    // this would silently undo that choice on every single load.
    const already = {
      ...emptyJournal(),
      version: SCHEMA_VERSION,
      habits: [{ id: 'a', name: 'Alcohol', category: 'stimulant', color: 'red', startedOn: '2026-01-01' }],
    }
    expect(migrate(already).habits[0].avoid).toBeUndefined()
  })
})
