import { describe, expect, it } from 'vitest'
import { SECTIONS } from './sections'

/**
 * Day ink prompt, item 6: each menu says what it is for, as markup. Every
 * desktop header tab outside Today carries a `hint`; a tab added without one
 * would draw a bare label beside eleven described ones.
 */
describe('menu hints', () => {
  const tabs = SECTIONS.filter((s) => s.id !== 'today').flatMap((s) => s.tabs)
    .filter((t) => !t.phoneOnly && !t.viaPickleball && !t.viaTraining && (!t.train || t.view === 'fitness'))
  it('gives every desktop header tab outside Today a hint', () => {
    expect(tabs.length).toBeGreaterThan(10)
    for (const t of tabs) expect(t.hint, t.view).toMatch(/^[A-Z][^.!]{7,}$/)
  })
})
