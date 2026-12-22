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
  { id: 'hyper12', label: 'Hypertrophy', view: 'program', pick: 'hyper12' },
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
  } catch { /* private mode: Body opens on Cardio */ }
}
