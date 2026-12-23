import { describe, it, expect } from 'vitest'
import { CARDS, DOMAINS, DOMAIN_LABEL, GROUPS, entriesPerWeek, forDevice } from './insightsFilter'
import type { JournalData } from './types'

/**
 * The filter row IS the page's information architecture now — there are no
 * folds and no second tab left to fall back on. So the assertions here are
 * about the thing that breaks silently: a card that stops being reachable.
 */

describe('the card registry', () => {
  it('has no duplicate ids', () => {
    const ids = CARDS.map((c) => c.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('gives every domain at least one card', () => {
    // A chip that can only ever show "0" is a control that does nothing, and
    // it would look exactly like a working one.
    for (const d of DOMAINS) {
      expect(CARDS.filter((c) => c.domain === d).length, `${d} has no cards`).toBeGreaterThan(0)
    }
  })

  it('labels every domain', () => {
    for (const d of DOMAINS) expect(DOMAIN_LABEL[d]).toBeTruthy()
  })

  it('puts every card on a grouped tab under one of its rows, and leaves no row empty', () => {
    // A card with no group, or a misspelt one, is drawn under no row at all.
    for (const [d, names] of Object.entries(GROUPS)) {
      const cards = CARDS.filter((c) => c.domain === d)
      for (const c of cards) expect(names, c.id).toContain(c.group)
      for (const n of names!) expect(cards.some((c) => c.group === n), `${d}: ${n}`).toBe(true)
    }
  })
})

describe('entriesPerWeek', () => {
  const data = {
    entries: [
      { date: '2026-06-15', type: 'note', text: 'x' },
      { date: '2026-06-16', type: 'note', text: 'y' },
      { date: '2026-06-01', type: 'note', text: 'z' },
    ],
  } as unknown as JournalData

  it('returns one bucket per week, oldest first', () => {
    const out = entriesPerWeek(data, 4, '2026-06-18')
    expect(out).toHaveLength(4)
    expect(out.map((w) => w.week)).toEqual([...out.map((w) => w.week)].sort())
  })

  it('counts each entry exactly once across the buckets', () => {
    const out = entriesPerWeek(data, 12, '2026-06-18')
    expect(out.reduce((a, w) => a + w.entries, 0)).toBe(3)
  })

  it('reports an empty week as 0 rather than dropping it', () => {
    // A gap in the bars is the finding; a chart that silently skips quiet
    // weeks draws a flat line over them.
    const out = entriesPerWeek(data, 8, '2026-06-18')
    expect(out.some((w) => w.entries === 0)).toBe(true)
  })
})

describe('forDevice (COD-483)', () => {
  const every = Object.fromEntries(CARDS.map((c) => [c.id, c.id]))

  it('drops every chart on a phone except the key one per domain, and nothing else', () => {
    const phone = forDevice(every, true)
    for (const c of CARDS) expect(c.id in phone, c.id).toBe(!c.chart || !!c.phone)
    // The key charts the phone keeps (owner, 2026-10-31): one per question.
    expect(CARDS.filter((c) => c.phone).map((c) => c.id)).toEqual(['entryvolume', 'moodcal', 'sleepdebt', 'workoutmin', 'taskstrend'])
    // Measured at 390px when this landed: 14 panels draw an SVG or a tinted grid.
    // 15 since the Habits review: its two grids became one, and By weekday and
    // When you check in are bar charts in their own cards.
    expect(CARDS.filter((c) => c.chart)).toHaveLength(15)
  })

  it('leaves the desktop untouched', () => {
    expect(forDevice(every, false)).toBe(every)
  })
})
