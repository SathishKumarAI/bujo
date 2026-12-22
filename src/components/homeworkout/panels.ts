import { HOME_EXERCISES } from '../../lib/homeExercises'

/**
 * Home workout's guide panels, in bar order, and the sticky key that holds
 * the open one. Shared by `Review` (the bar) and the view (links that open
 * the bar on a panel). Its own file so `Review.tsx` exports only components.
 *
 * Ordered for someone who has just trained: History first. Reference last, in
 * the order it gets consulted.
 */
export const HW_PANELS = [
  { id: 'history', label: 'History', blurb: 'Sessions, the calendar and what you logged' },
  { id: 'movements', label: 'Movements', blurb: `${HOME_EXERCISES.length} exercises · pick a family for its chapter` },
  { id: 'programming', label: 'How to train', blurb: 'Sets, reps, rest — and getting harder without a rack' },
  { id: 'equipment', label: 'Equipment', blurb: 'In the order it is worth buying' },
  { id: 'sources', label: 'Sources', blurb: 'Every claim in the manual, traced' },
] as const

export const HW_PANEL_KEY = 'homeworkout.panel'
