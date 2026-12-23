import type { ViewId } from './viewChrome'

/**
 * BODY'S TRAINING BUTTONS, the data (round two redesign, step 3b).
 *
 * Owns: which training kinds the row under Body's header offers, in order,
 * which view each opens, and the remembered last choice. The drawing is
 * `TrainRow.tsx`; the "Train" tab that stands for all of them is in
 * `SectionTabs` (banner form).
 *
 * Hypertrophy and Trainer are both the Program page; `pick` is the program
 * they select (`useProgram`'s sticky `program.pick`), which replaces the
 * switch inside Program on a desktop.
 *
 * Add a training page: a row here and `train: true` on its tab in
 * `sections.ts`.
 */
export interface TrainKind {
  id: string
  label: string
  view: ViewId
  /** Program only: the program this button selects. */
  pick?: 'hyper12' | 'trainer'
}

export const TRAIN: TrainKind[] = [
  { id: 'hyper12', label: 'Build muscle', view: 'program', pick: 'hyper12' },
  { id: 'trainer', label: 'Trainer', view: 'program', pick: 'trainer' },
  { id: 'gym', label: 'Strength', view: 'gym' },
  { id: 'pullups', label: 'Pull-ups', view: 'pullups' },
  { id: 'homeworkout', label: 'Home workout', view: 'homeworkout' },
  { id: 'fitness', label: 'Cardio', view: 'fitness' },
  { id: 'pickleball', label: 'Pickleball', view: 'pickleball' },
]

export const PROGRAM_PICKS = ['hyper12', 'trainer'] as const
/** The sticky key `useProgram` stores Program's pick under. */
export const PROGRAM_PICK_KEY = 'program.pick'

const LAST_KEY = 'bujo.ui.train.last'

export const isTrainView = (view: ViewId) => TRAIN.some((t) => t.view === view)

/** The training page Body opens on: the last one chosen, Cardio before any. */
export function lastTrainView(): ViewId {
  try {
    const id = localStorage.getItem(LAST_KEY)
    return TRAIN.find((t) => t.id === id)?.view ?? 'fitness'
  } catch {
    return 'fitness'
  }
}

export function rememberTrain(id: string) {
  try {
    localStorage.setItem(LAST_KEY, id)
    const uses = trainUses()
    uses[id] = (uses[id] ?? 0) + 1
    localStorage.setItem(USES_KEY, JSON.stringify(uses))
  } catch { /* private mode: Body opens on Cardio */ }
}

/** How often each training page was chosen, on this device (a UI hint, not journal data). */
const USES_KEY = 'bujo.ui.train.uses'

export function trainUses(): Record<string, number> {
  try {
    const v = JSON.parse(localStorage.getItem(USES_KEY) ?? '{}')
    return v && typeof v === 'object' ? v : {}
  } catch {
    return {}
  }
}

/**
 * The three kinds used most, most first; a tie keeps `TRAIN`'s order, so a
 * new journal sees the first three (Day ink prompt, item 8: "Show the three
 * the person uses most, then All workouts").
 */
export function topTrain(uses: Record<string, number>, n = 3): TrainKind[] {
  return TRAIN.map((t, i) => ({ t, i })).sort((a, b) => (uses[b.t.id] ?? 0) - (uses[a.t.id] ?? 0) || a.i - b.i).slice(0, n).map((x) => x.t)
}
