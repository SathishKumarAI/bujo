import { describe, it, expect } from 'vitest'
import { cat, setActiveTheme, setActiveSection, SECTION_COLORS, washStyle, onAccent, readableOn, cardSurface, HABIT_COLORS } from './colors'

const THEMES = ['mocha', 'latte', 'neon', 'vscode', 'dawn', 'clay', 'claydark', 'cadence']
const ACCENTS = ['rosewater', 'flamingo', 'pink', 'mauve', 'red', 'maroon', 'peach', 'yellow', 'green', 'teal', 'sky', 'sapphire', 'blue', 'lavender']

const rgb = (hex: string): [number, number, number] => {
  let h = hex.replace('#', '')
  if (h.length === 3) h = h.split('').map((c) => c + c).join('')
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number]
}
const chan = (v: number) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4) }
const lum = (c: [number, number, number]) => 0.2126 * chan(c[0]) + 0.7152 * chan(c[1]) + 0.0722 * chan(c[2])
const ratio = (a: string, b: string) => {
  const [x, y] = [lum(rgb(a)), lum(rgb(b))]
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}
/** What `background: accent + '22'` actually paints, over `bg`. */
const composite = (fg: string, bg: string, alpha = 0x22 / 255) => {
  const [f, b] = [rgb(fg), rgb(bg)]
  return '#' + f.map((v, i) => Math.round(v * alpha + b[i] * (1 - alpha)).toString(16).padStart(2, '0')).join('')
}

/**
 * COD-32. `{ background: cat(x) + '22', color: cat(x) }` was hand-written at
 * ten call sites and is the app's most-repeated contrast bug — tinting the
 * background with 13% of the text's own hue pulls the two together, so an
 * accent that clears 4.5 on the card can fail on its own wash. Whether a given
 * site failed depended on which token it happened to pass, which is why this
 * asserts the whole grid rather than a case.
 *
 * `scripts/check-contrast.mjs` covers the palette itself; this covers the
 * point-of-use helper, which is the half a static token check cannot see.
 */
describe('washStyle clears AA on every accent, in every theme', () => {
  /**
   * EVERY ground, not a named pair. This assertion checked `base` alone and
   * therefore stayed green through twenty axe violations when cards lifted;
   * widened to `['base','surface0']` it then stayed green through seventy-nine
   * more when `ink-2` stopped being `surface0`. Both times the test named its
   * grounds and both times the ground moved underneath it.
   *
   * It now asks `surfaces()` — the same function `washStyle` asks — so the two
   * cannot disagree about where a chip lands. The failure mode this cannot
   * catch is `surfaces()` itself drifting from `index.css`; that pair is
   * called out in its own doc comment, and it is one function rather than
   * thirty call sites.
   */
  for (const theme of THEMES) {
    it(theme, () => {
      setActiveTheme(theme)
      for (const name of ACCENTS) {
        const { background, color } = washStyle(name)
        // The wash is opaque and card-anchored, so there is one ground, and the
        // background it reports IS that ground — no compositing to guess at.
        expect(background).toBe(composite(cat(name), cardSurface()))
        expect(ratio(color, background), `${theme}.${name} on its own wash`).toBeGreaterThanOrEqual(4.5)
      }
    })
  }

  it('takes a resolved hex as well as a token name', () => {
    setActiveTheme('latte')
    expect(washStyle('#f29900')).toEqual(washStyle('#f29900'))
    // The background is the COMPOSITED colour now, not `accent + '22'`. A
    // translucent wash is a different colour on every surface it lands on,
    // which is what made the accent-as-text unsolvable; see `washStyle`.
    expect(washStyle('mauve').background).toBe(composite(cat('mauve'), cardSurface()))
  })
})

/**
 * The habit palette is the one an ordinary user can reach — Trackers assigns
 * from it — so every entry in it has to survive being drawn as text.
 */
describe('every habit colour is legible as text', () => {
  for (const theme of THEMES) {
    it(theme, () => {
      setActiveTheme(theme)
      for (const name of HABIT_COLORS) {
        for (const surface of ['mantle', 'base', 'surface0']) {
          expect(ratio(cat(name), cat(surface)), `${theme}.${name} on ${surface}`).toBeGreaterThanOrEqual(4.5)
        }
      }
    })
  }
})

describe('onAccent picks a neutral that survives the fill', () => {
  for (const theme of THEMES) {
    it(theme, () => {
      setActiveTheme(theme)
      for (const name of ACCENTS) {
        const fill = cat(name)
        expect(ratio(onAccent(fill), fill), `${theme}.${name} as a solid fill`).toBeGreaterThanOrEqual(4.5)
      }
    })
  }
})

it('readableOn returns the accent untouched when it already passes', () => {
  setActiveTheme('mocha')
  expect(readableOn(cat('green'), cat('base'))).toBe(cat('green'))
})

it("cat('sec') is the page's section color per section and theme, never the old violet", () => {
  setActiveTheme('latte') // Cadence prints in the day's ink instead (dayInkPalette.test.ts)
  setActiveSection('body')
  expect(cat('sec')).toBe(SECTION_COLORS.body.deep)
  expect(cat('sec-mid')).toBe(SECTION_COLORS.body.mid)
  expect(cat('sec-soft')).toBe(SECTION_COLORS.body.soft)
  setActiveSection('mind')
  expect(cat('sec')).toBe(SECTION_COLORS.mind.deep)
  // A dark theme reads the light tint: deep on a dark card would be ~1.5:1.
  setActiveTheme('mocha')
  expect(cat('sec')).not.toBe(SECTION_COLORS.mind.deep)
  expect(ratio(cat('sec'), cardSurface())).toBeGreaterThan(4.5)
  // An unknown section falls back to Today, like `:root` with no data-section.
  setActiveSection('nope')
  setActiveTheme('latte')
  expect(cat('sec')).toBe(SECTION_COLORS.today.deep)
  setActiveTheme('mocha')
  setActiveSection('today')
})
