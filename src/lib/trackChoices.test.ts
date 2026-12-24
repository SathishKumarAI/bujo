import { describe, expect, it } from 'vitest'
import { seedJournal } from './storage'
import { applyTracks, isUntouched } from './trackChoices'

/**
 * The welcome's one answer, written to the journal. The failures: a new
 * journal that opens on habits nobody picked, and an existing journal that
 * loses a habit or a switch because someone went back to the start screen.
 */
describe('applyTracks', () => {
  it('swaps the starter habits of a new journal for the ones the picks bring', () => {
    const d = applyTracks(seedJournal(), ['reading', 'mood'])
    expect(d.habits.map((h) => h.name)).toEqual(['Read'])
    expect(d.settings.tracks).toEqual(['mood', 'reading'])
    expect(d.settings.storageMode).toBe('local')
    expect(d.settings.cycleTrackerEnabled).toBe(false)
    expect(d.settings.nofapEnabled).toBe(false)
  })

  it('always leaves one habit to mark, even when no pick brings one', () => {
    expect(applyTracks(seedJournal(), ['tasks']).habits.map((h) => h.name)).toEqual(['Drink water'])
  })

  it('reads no pick as "show everything", Cycle and Recovery included', () => {
    const d = applyTracks(seedJournal(), [])
    expect(d.settings.tracks).toEqual(['habits', 'food', 'exercise', 'mood', 'tasks', 'reading'])
    expect(d.settings.cycleTrackerEnabled).toBe(true)
    expect(d.settings.nofapEnabled).toBe(true)
  })

  it('keeps every habit and both switches of a journal someone has used', () => {
    const used = seedJournal()
    used.habitLog['2026-12-01'] = [used.habits[0].id]
    expect(isUntouched(used)).toBe(false)
    const d = applyTracks(used, ['food'])
    expect(d.habits).toEqual(used.habits)
    expect(d.habitLog).toEqual(used.habitLog)
    expect(d.settings.cycleTrackerEnabled).toBe(used.settings.cycleTrackerEnabled)
    expect(d.settings.nofapEnabled).toBe(used.settings.nofapEnabled)
    expect(d.settings.tracks).toEqual(['food'])
  })
})
