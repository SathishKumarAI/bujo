import { addDays, todayISO } from './date'
import type { Workout } from './types'

/**
 * TRAINING LOAD · this week's effort against your own four-week normal.
 *
 * Owns the arithmetic only; `fitness/Cards.tsx` `TrainingLoadCard` draws it.
 *
 * Session load is minutes x RPE (Foster's session-RPE, the version Strava's
 * Fitness & Freshness approximates without power data), so it needs no
 * device. Acute is the last seven days ending today; chronic is the 28 days
 * ending today divided by four, so the two are in the same currency (load
 * per week). Their ratio is the acute:chronic workload ratio.
 *
 * Same scope as the card beside it: the caller passes the sessions of ONE
 * mode, never a mix (the "minutes against a target computed over other rows"
 * trap in CLAUDE.md).
 *
 * A FLOOR, and it is the point: under three sessions with an effort score in
 * the 28 days, or a chronic load of zero, the answer is `null` with the
 * reason, never a ratio. A ratio from two sessions is a number about the
 * calendar, not about training (the momentum "floor of two" trap).
 */
export type LoadBand = 'low' | 'steady' | 'high' | 'spike'

export interface TrainingLoad {
  /** Load in the seven days ending today. */
  acute: number
  /** Average weekly load over the 28 days ending today. */
  chronic: number
  /** acute / chronic, two decimals. */
  ratio: number
  band: LoadBand
  /** Sessions in the 28 days that carried both minutes and an effort score. */
  scored: number
  /** All sessions in the 28 days, scored or not. */
  total: number
}

export type TrainingLoadResult =
  | { ok: true; load: TrainingLoad }
  | { ok: false; reason: 'few-scored' | 'no-base'; scored: number; total: number }

/** Below 0.8 you are doing less than usual; above 1.5 is the spike the research warns about. */
export function bandOf(ratio: number): LoadBand {
  if (ratio < 0.8) return 'low'
  if (ratio <= 1.3) return 'steady'
  if (ratio <= 1.5) return 'high'
  return 'spike'
}

const sessionLoad = (s: Workout) => (s.durationMin && s.rpe ? s.durationMin * s.rpe : 0)

export function trainingLoad(sessions: Workout[], today = todayISO()): TrainingLoadResult {
  const weekStart = addDays(today, -6)
  const monthStart = addDays(today, -27)
  let acute = 0
  let month = 0
  let scored = 0
  let total = 0
  for (const s of sessions) {
    if (s.date < monthStart || s.date > today) continue
    total += 1
    const l = sessionLoad(s)
    if (!l) continue
    scored += 1
    month += l
    if (s.date >= weekStart) acute += l
  }
  if (scored < 3) return { ok: false, reason: 'few-scored', scored, total }
  const chronic = month / 4
  if (chronic === 0) return { ok: false, reason: 'no-base', scored, total }
  const ratio = Math.round((acute / chronic) * 100) / 100
  return { ok: true, load: { acute: Math.round(acute), chronic: Math.round(chronic), ratio, band: bandOf(ratio), scored, total } }
}
