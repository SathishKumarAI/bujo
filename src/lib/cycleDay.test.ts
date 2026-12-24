import { describe, expect, it } from 'vitest'
import {
  bleedOf, bleedPatch, dayWords, defaultTrack, feelingPatch, helpedPatch, helpedSummary, moreTags, rangeText,
} from './cycleDay'
import type { CyclePoint } from './types'

const day = (p: Partial<CyclePoint> = {}): CyclePoint => ({ date: '2026-12-23', flags: [], ...p })

describe('the bleeding answer keeps the stored meaning', () => {
  it('reads every older shape', () => {
    expect(bleedOf(day({ flags: ['period'] }))).toBe('bleeding')
    expect(bleedOf(day({ flags: ['period'], flow: 'very-heavy' }))).toBe('heavy')
    expect(bleedOf(day({ flags: ['period'], flow: 'medium' }))).toBe('medium')
    expect(bleedOf(day({ flags: ['spotting'] }))).toBe('spotting')
    expect(bleedOf(day({ flags: ['no-period'] }))).toBe('no')
    expect(bleedOf(day())).toBeNull()
  })

  it('writes the old flags and flow, and keeps every other flag', () => {
    const e = day({ flags: ['cramps', 'spotting'] })
    expect(bleedPatch(e, 'light')).toEqual({ flags: ['cramps', 'period'], flow: 'light' })
    expect(bleedPatch(e, 'no')).toEqual({ flags: ['cramps', 'no-period'], flow: undefined })
    expect(bleedPatch(e, 'spotting')).toEqual({ flags: ['cramps'], flow: undefined })
    expect(bleedPatch(day({ flags: ['period'], flow: 'heavy' }), 'heavy')).toEqual({ flags: [], flow: undefined })
  })
})

describe('the feelings', () => {
  it('lets Fine clear the others, and any other clear Fine', () => {
    const e = day({ flags: ['cramps', 'pms'], symptoms: ['headache', 'acne'] })
    const p = feelingPatch(e, 'period', 'fine')
    expect(p.fine).toBe(true)
    expect(p.flags).toEqual(['pms'])
    expect(p.symptoms).toEqual(['acne'])
    expect(feelingPatch(day({ fine: true }), 'period', 'tired')).toEqual({ symptoms: ['fatigue'], fine: undefined })
  })

  it('offers in Add more what the seven do not ask, and anything already stored', () => {
    const tags = moreTags('period', day({ symptoms: ['hot flashes'] }))
    const symptoms = tags.find((t) => t.key === 'symptoms')!.options
    expect(symptoms).not.toContain('headache')
    expect(symptoms).toContain('hot flashes')
    expect(symptoms).toContain('acne')
  })
})

describe('what helped', () => {
  it('lets Nothing clear the others', () => {
    expect(helpedPatch(day({ helped: ['heat'] }), 'nothing')).toEqual({ helped: ['nothing'] })
    expect(helpedPatch(day({ helped: ['nothing'] }), 'rest')).toEqual({ helped: ['rest'] })
    expect(helpedPatch(day({ helped: ['rest'] }), 'rest')).toEqual({ helped: undefined })
  })

  it('says how often only after five answered days with pain', () => {
    const pain = (n: number, helped: string[]) => day({ date: `2026-12-${String(n).padStart(2, '0')}`, flags: ['cramps'], helped })
    const four = [1, 2, 3, 4].map((n) => pain(n, ['heat']))
    expect(helpedSummary(four)).toBeNull()
    const five = [...four, pain(5, ['rest'])]
    expect(helpedSummary(five)).toBe('On the 5 days you said what helped with pain, heat helped on 4, rest helped on 1.')
    // A day without a pain does not count.
    expect(helpedSummary([...four, day({ date: '2026-12-09', helped: ['heat'] })])).toBeNull()
  })
})

describe('a day in words', () => {
  it('leaves the fertility signs out for My period and Changes near menopause', () => {
    const e = day({ flags: ['period', 'ovulation'], flow: 'light', temp: 97.4, lh: 'peak', mucus: 'sticky', energy: 2 })
    for (const t of ['period', 'menopause'] as const) {
      expect(dayWords(e, 'F', t)).toEqual(['Light bleeding', 'Energy 2 of 5'])
    }
    expect(dayWords(e, 'F', 'fertility')).toContain('Ovulation test: peak')
  })

  it('says every stored field on Getting pregnant', () => {
    const w = dayWords(day({
      flags: ['period', 'pms', 'ovulation'], flow: 'very-heavy', temp: 97.4, tempDisturbed: true, lh: 'peak',
      mucus: 'egg-white', intimacy: 'protected', mood: 3, energy: 2, drive: 4, note: 'Saw the GP',
      symptoms: ['headache', 'acne'], cravings: ['salty'], moodTags: ['calm'], helped: ['heat'],
    }), 'F')
    expect(w).toEqual([
      'Very heavy bleeding', 'Felt: headache', 'Helped: heat', 'Also: acne', 'Mood words: calm', 'Cravings: salty',
      'Premenstrual symptoms', 'Signs of ovulation', 'Temperature 97.4 °F, left out of the estimate',
      'Ovulation test: peak', 'Mucus: clear and stretchy', 'Sex: protected', 'Mood 3 of 5', 'Energy 2 of 5',
      'Drive 4 of 5', 'Note: Saw the GP',
    ])
  })
})

describe('where a person starts', () => {
  it('starts on Getting pregnant when temperatures or tests are logged', () => {
    expect(defaultTrack([day({ temp: 97.1 })])).toBe('fertility')
    expect(defaultTrack([day({ lh: 'negative' })])).toBe('fertility')
    expect(defaultTrack([day({ lh: 'not-taken' }), day({ flags: ['period'] })])).toBe('period')
    expect(defaultTrack([], 'conceive')).toBe('fertility')
  })
})

describe('date ranges', () => {
  it('reads as a person writes it', () => {
    expect(rangeText('2026-12-27', '2026-12-29')).toBe('December 27 to 29')
    expect(rangeText('2026-12-30', '2027-01-01')).toBe('December 30 to January 1')
  })
})
