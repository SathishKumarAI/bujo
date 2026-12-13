import { describe, expect, it } from 'vitest'
import { bandOf, trainingLoad } from './trainingLoad'
import type { Workout } from './types'

const w = (date: string, durationMin?: number, rpe?: number): Workout =>
  ({ id: date + (rpe ?? ''), date, activity: 'run', durationMin, rpe }) as Workout

describe('trainingLoad', () => {
  const today = '2026-12-13'

  it('compares this week with the four-week weekly average, in the same currency', () => {
    // One 60-minute RPE 5 session per week for four weeks: 300 a week.
    const s = [w('2026-12-12', 60, 5), w('2026-12-05', 60, 5), w('2026-11-28', 60, 5), w('2026-11-21', 60, 5)]
    const r = trainingLoad(s, today)
    expect(r.ok && r.load).toMatchObject({ acute: 300, chronic: 300, ratio: 1, band: 'steady', scored: 4, total: 4 })
  })

  it('reads a doubled week as a spike against a steady base', () => {
    const s = [w('2026-12-12', 60, 5), w('2026-12-11', 60, 5), w('2026-12-10', 60, 5), w('2026-12-05', 60, 5), w('2026-11-28', 60, 5), w('2026-11-21', 60, 5)]
    const r = trainingLoad(s, today)
    // acute 900, chronic 1800/4 = 450, ratio 2
    expect(r.ok && r.load.ratio).toBe(2)
    expect(r.ok && r.load.band).toBe('spike')
  })

  it('refuses a ratio under three scored sessions, and says how many there were', () => {
    const s = [w('2026-12-12', 60, 5), w('2026-12-10', 60, 5), w('2026-12-08', 45)]
    expect(trainingLoad(s, today)).toEqual({ ok: false, reason: 'few-scored', scored: 2, total: 3 })
  })

  it('ignores sessions outside the 28 days and in the future', () => {
    const s = [w('2026-11-01', 60, 9), w('2026-12-20', 60, 9), w('2026-12-12', 30, 4), w('2026-12-01', 30, 4), w('2026-11-20', 30, 4)]
    const r = trainingLoad(s, today)
    expect(r.ok && r.load).toMatchObject({ acute: 120, scored: 3, total: 3 })
  })

  it('bands at 0.8, 1.3 and 1.5', () => {
    expect([0.79, 0.8, 1.3, 1.31, 1.5, 1.51].map(bandOf)).toEqual(['low', 'steady', 'steady', 'high', 'high', 'spike'])
  })
})
