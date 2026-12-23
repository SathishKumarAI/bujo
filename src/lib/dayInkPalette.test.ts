import { afterEach, describe, expect, it } from 'vitest'
import { cat, DAY_INKS, setActiveInkDay, setActiveTheme } from './colors'

/** Day ink prompt, item 7: inline colours follow the day's ink under Cadence, and only there. */
afterEach(() => { setActiveTheme('mocha'); setActiveInkDay('wed') })

describe('cat() under Day ink', () => {
  it('prints decorative accents and the section colour in the day\'s ink', () => {
    setActiveTheme('cadence'); setActiveInkDay('thu')
    for (const n of ['teal', 'green', 'blue', 'mauve', 'sec']) expect(cat(n), n).toBe(DAY_INKS.thu)
  })
  it('keeps red and peach, which mean needs care', () => {
    setActiveTheme('cadence'); setActiveInkDay('thu')
    expect(cat('red')).not.toBe(DAY_INKS.thu)
    expect(cat('peach')).not.toBe(DAY_INKS.thu)
  })
  it('leaves every other theme as it was', () => {
    setActiveTheme('latte'); setActiveInkDay('thu')
    expect(cat('teal')).not.toBe(DAY_INKS.thu)
  })
})
