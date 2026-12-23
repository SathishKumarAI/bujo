import { beforeEach, describe, expect, it } from 'vitest'
import { TRAIN, isTrainView, lastTrainView, rememberTrain } from './training'
import { SECTIONS, landingOf } from './sections'

const gates = { cycle: true, nofap: true, focused: true }

describe('Body opens on the training page chosen last', () => {
  beforeEach(() => localStorage.clear())

  it('opens on Cardio before anything was chosen', () => {
    expect(lastTrainView()).toBe('fitness')
    expect(landingOf('body', gates)).toBe('fitness')
  })

  it('opens on the last choice, and Trainer is still the Program page', () => {
    rememberTrain('pullups')
    expect(landingOf('body', gates)).toBe('pullups')
    rememberTrain('trainer')
    expect(landingOf('body', gates)).toBe('program')
  })

  it('ignores a stored choice that is no longer a button', () => {
    localStorage.setItem('bujo.ui.train.last', 'crossfit')
    expect(landingOf('body', gates)).toBe('fitness')
  })
})

describe('the training row and the Body tabs agree', () => {
  const body = SECTIONS.find((s) => s.id === 'body')!

  it('every training button opens a Body tab marked `train`, and every such tab has a button', () => {
    const marked = body.tabs.filter((t) => t.train).map((t) => t.view).sort()
    const buttons = [...new Set(TRAIN.map((t) => t.view))].sort()
    expect(buttons).toEqual(marked)
    expect(TRAIN.every((t) => isTrainView(t.view))).toBe(true)
  })

  it('Challenges is a Plan tab now, not a Body one', () => {
    expect(body.tabs.some((t) => t.view === 'challenges')).toBe(false)
    expect(SECTIONS.find((s) => s.id === 'plan')!.tabs.some((t) => t.view === 'challenges')).toBe(true)
  })
})
