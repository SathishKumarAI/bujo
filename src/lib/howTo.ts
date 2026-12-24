// "HOW TO DO IT" for one exercise (Task 13): the card shown under the exercise
// name during a workout, in the program lists and in the exercise library.
//
// OWNS: which lines a card shows, in the order the card shows them, and the
// approval rule. DOES NOT OWN the words. Existing words come from
// `lib/homeExerciseData.ts` (steps, the common mistake, easier and harder
// versions) and `lib/exerciseInfo.ts` (the tip). New words are drafts in
// `lib/howToDraftsHome.ts` and `lib/howToDraftsGym.ts`.
//
// **The approval rule.** A line already in the app is `existing` and shows.
// A line written for this card is a `draft` and shows only when the data file
// gives it an `approvedBy` and an `approvedOn`. A card with no line to show is
// no card. Every draft is listed in `docs/exercise-drafts.md`, written by
// `howTo.test.ts`, for the owner to read.

import { EXERCISES, exerciseEntry, normalizeExerciseName } from './exerciseInfo'
import { HOME_EXERCISES, type HomeExercise } from './homeExercises'
import { HOME_DRAFTS } from './howToDraftsHome'
import { GYM_DRAFTS } from './howToDraftsGym'
import type { JournalData } from './types'
import { isShown, type HowToDraft, type Line } from './howToLine'

export { d, isShown, type HowToDraft, type Line } from './howToLine'

const ex = (text: string): Line => ({ text, source: 'existing' })

/** What the card shows, approved lines only, in card order. */
export interface HowToCard {
  id: string
  name: string
  ready?: string
  steps: string[]
  breathe?: string
  feel?: string
  mistake?: string
  easier?: string
  harder?: string
}

/** The last line of every card, and the note before a workout's first set. Text from the task list, exactly. */
export const SAFETY_LINE = 'Stop if you have chest pain or pressure, trouble breathing, dizziness, or sharp pain. Call emergency services for chest pain that does not go away. Ask your doctor before starting if you have a health condition or have not exercised in a while.'
/** Where the safety line links: the NHS exercise page (`HOME_SOURCES` `nhsflex`). */
export const SAFETY_URL = 'https://www.nhs.uk/live-well/exercise/strength-and-flex-exercise-plan-how-to-videos/'

export const HOW_TO_DRAFTS: Record<string, HowToDraft> = { ...GYM_DRAFTS, ...HOME_DRAFTS }

const HOME_BY_NAME = new Map(HOME_EXERCISES.map((h) => [normalizeExerciseName(h.name), h]))
const HOME_BY_ID = new Map(HOME_EXERCISES.map((h) => [h.id, h]))
/** A gym entry whose name or alias IS a home movement uses the home movement's words. */
const HOME_OF_ENTRY = new Map<string, HomeExercise>()
for (const x of EXERCISES) {
  const h = [x.name, ...x.aliases].map((n) => HOME_BY_NAME.get(normalizeExerciseName(n))).find(Boolean)
  if (h) HOME_OF_ENTRY.set(x.id, h)
}

/** The card id for a name: a home movement's id, else the gym entry's id, else null. */
export function howToId(name: string): string | null {
  const h = HOME_BY_NAME.get(normalizeExerciseName(name))
  if (h) return h.id
  const e = exerciseEntry(name)
  if (!e) return null
  return HOME_OF_ENTRY.get(e.id)?.id ?? e.id
}

/** The home movement for a name, when there is one (for Swap on Home workout). */
export function homeMovement(name: string): HomeExercise | null {
  const id = howToId(name)
  return (id && HOME_BY_ID.get(id)) || null
}

/** Every line for a card id, existing and draft, before the approval rule. */
export function linesFor(id: string, drafts = HOW_TO_DRAFTS): HowToDraft & { name: string } | null {
  const h = HOME_BY_ID.get(id)
  const e = h ? null : EXERCISES.find((x) => x.id === id)
  if (!h && !e) return null
  const old: HowToDraft = h
    ? {
        ready: ex(h.how),
        steps: h.cues.map(ex),
        mistake: ex(h.mistake),
        easier: h.easier ? ex(HOME_BY_ID.get(h.easier)!.name) : undefined,
        harder: h.harder ? ex(HOME_BY_ID.get(h.harder)!.name) : undefined,
      }
    : { steps: [ex(e!.tip.cue)], mistake: ex(e!.tip.watch) }
  const nu = drafts[id] ?? {}
  // An approved draft wins over an existing line; an unapproved one never shows.
  const pick = (k: Exclude<keyof HowToDraft, 'steps'>) => (isShown(nu[k]) ? nu[k] : old[k] ?? nu[k])
  const newSteps = nu.steps?.filter(isShown) ?? []
  return {
    name: h?.name ?? e!.name,
    ready: pick('ready'),
    steps: newSteps.length ? nu.steps : old.steps ?? nu.steps,
    breathe: pick('breathe'),
    feel: pick('feel'),
    mistake: pick('mistake'),
    easier: pick('easier'),
    harder: pick('harder'),
  }
}

/** The card for an exercise name: approved lines only, or null when none. */
export function howToCard(name: string, drafts = HOW_TO_DRAFTS): HowToCard | null {
  const id = howToId(name)
  const l = id && linesFor(id, drafts)
  if (!id || !l) return null
  const t = (x: Line | undefined) => (isShown(x) ? x.text : undefined)
  const card: HowToCard = {
    id, name: l.name,
    ready: t(l.ready),
    steps: (l.steps ?? []).filter(isShown).map((s) => s.text),
    breathe: t(l.breathe), feel: t(l.feel), mistake: t(l.mistake),
    // Only an exercise that exists in the app, so Swap has somewhere to go.
    easier: l.easier && howToId(l.easier.text) ? t(l.easier) : undefined,
    harder: l.harder && howToId(l.harder.text) ? t(l.harder) : undefined,
  }
  const any = card.ready || card.steps.length || card.breathe || card.feel || card.mistake || card.easier || card.harder
  return any ? card : null
}

/** True when the journal holds a set of this exercise: the card then opens closed. */
export function loggedBefore(data: Pick<JournalData, 'workouts'>, name: string): boolean {
  const n = normalizeExerciseName(name)
  return (data.workouts ?? []).some((w) =>
    (w.setRows ?? []).some((r) => normalizeExerciseName(r.exercise) === n)
    || w.sets.some((s) => s.toLowerCase().startsWith(name.toLowerCase())))
}
