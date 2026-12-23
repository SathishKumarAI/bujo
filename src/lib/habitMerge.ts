import type { Habit, JournalData } from './types'
import { habitTarget } from './stats'

/**
 * TWO HABITS THAT ARE ONE · find them, offer a merge, and do it without loss.
 *
 * OWNS: which pairs look like the same habit, what a merge does to the
 * history, and the merge itself as one pure journal change.
 * DOES NOT OWN: the offer on screen (`components/trackers/HabitMergeOffer.tsx`)
 * or the undo (the store's `patchWithUndo`).
 *
 * Why it exists: the starter set seeds "Water 2L" and "Caffeine", and a person
 * who later adds "Water" (a glass count) or "Coffee" (a cup limit) has two
 * rows for one thing and two half-histories. Nothing here merges on its own.
 * A pair is OFFERED, once, and a declined pair is never offered again
 * (`settings.declinedOffers`).
 *
 * Every map keyed by a habit id is re-pointed: `habitLog`, `habitValues`,
 * `habitTimes`, `habitNotes`, `habitSkips`. Those are the only places a habit
 * id is stored. Goals read `Habit.weeklyGoal`, challenges keep their rules as
 * text, and the workout stamp finds its habit by name, so none of them holds
 * an id to re-point. A new map keyed by habit id goes in `mergeHabits` too.
 */

/** Names that mean the same habit although their stems differ. Small on purpose. */
const SYNONYMS: string[][] = [
  ['caffeine', 'coffee'],
  ['exercise', 'workout'],
  ['meditation', 'meditate'],
  ['read', 'reading'],
]

/** "Water 2L" and "water" give "water": lower case, no digits or units, no plural s. */
export function nameStem(name: string): string {
  return name
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w && !/\d/.test(w))
    .map((w) => (w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w))
    .join(' ')
}

function sameHabit(a: string, b: string): boolean {
  const x = nameStem(a)
  const y = nameStem(b)
  if (!x || !y) return false
  if (x === y) return true
  return SYNONYMS.some((group) => group.includes(x) && group.includes(y))
}

const numeric = (h: Habit) => (h.type ?? 'check') !== 'check'

/** The key a declined offer is stored under. Order-free. */
export const mergeOfferKey = (a: string, b: string) => `merge:${[a, b].sort().join('|')}`

export interface MergePair {
  /** The habit that goes away (archived, its history moved). */
  from: Habit
  /** The habit that stays and takes the history. */
  into: Habit
}

/**
 * Pairs of active habits that look like one habit, not yet declined.
 *
 * The one that stays is the one with a number (a count, timer or limit),
 * because a tick can become a number and a number cannot become a tick
 * without losing it. Between two of a kind, the older one stays.
 */
export function duplicateHabits(data: JournalData): MergePair[] {
  const declined = new Set(data.settings.declinedOffers ?? [])
  const live = data.habits.filter((h) => !h.archived)
  const out: MergePair[] = []
  const used = new Set<string>()
  for (let i = 0; i < live.length; i++) {
    for (let j = i + 1; j < live.length; j++) {
      const a = live[i]
      const b = live[j]
      if (used.has(a.id) || used.has(b.id)) continue
      if (!sameHabit(a.name, b.name) || declined.has(mergeOfferKey(a.id, b.id))) continue
      const aStays = numeric(a) !== numeric(b) ? numeric(a) : a.startedOn <= b.startedOn
      out.push(aStays ? { from: b, into: a } : { from: a, into: b })
      used.add(a.id)
      used.add(b.id)
    }
  }
  return out
}

/** The number a ticked day becomes on a numeric habit: its target, or 1 for a limit. */
function tickValue(into: Habit): number {
  return (into.type ?? 'check') === 'limit' ? 1 : habitTarget(into)
}

function unitWord(n: number, unit?: string): string {
  if (!unit) return String(n)
  return `${n} ${n === 1 && unit.endsWith('s') ? unit.slice(0, -1) : unit}`
}

export interface MergeResult {
  data: JournalData
  /** Days both habits held a number; the larger one was kept. */
  conflicts: number
}

/** Move every record of `fromId` onto `intoId`, then archive `fromId`. Pure. */
export function mergeHabits(d: JournalData, fromId: string, intoId: string): MergeResult {
  const from = d.habits.find((h) => h.id === fromId)
  const into = d.habits.find((h) => h.id === intoId)
  if (!from || !into || fromId === intoId) return { data: d, conflicts: 0 }
  const intoNumeric = numeric(into)
  const fromNumeric = numeric(from)
  let conflicts = 0

  const habitLog: JournalData['habitLog'] = {}
  const habitValues: NonNullable<JournalData['habitValues']> = { ...(d.habitValues ?? {}) }
  for (const [day, ids] of Object.entries(d.habitLog)) {
    if (!ids.includes(fromId)) { habitLog[day] = ids; continue }
    const rest = ids.filter((id) => id !== fromId)
    if (!intoNumeric) {
      habitLog[day] = rest.includes(intoId) ? rest : [...rest, intoId]
    } else {
      habitLog[day] = rest
      const vals = { ...(habitValues[day] ?? {}) }
      if (vals[intoId] == null) vals[intoId] = tickValue(into)
      habitValues[day] = vals
    }
  }
  if (fromNumeric) {
    for (const [day, vals] of Object.entries(habitValues)) {
      const v = vals[fromId]
      if (v == null) continue
      const next = { ...vals }
      delete next[fromId]
      if (intoNumeric) {
        if (next[intoId] != null && next[intoId] !== v) conflicts += 1
        next[intoId] = Math.max(next[intoId] ?? 0, v)
      } else if (v > 0) {
        const ids = habitLog[day] ?? []
        if (!ids.includes(intoId)) habitLog[day] = [...ids, intoId]
      }
      habitValues[day] = next
    }
  }

  // Per-day maps of one value: keep the staying habit's, else take the other's.
  const repoint = <T,>(m: Record<string, Record<string, T>> | undefined, join?: (a: T, b: T) => T) => {
    if (!m) return m
    const out: Record<string, Record<string, T>> = {}
    for (const [day, row] of Object.entries(m)) {
      if (!(fromId in row)) { out[day] = row; continue }
      const next = { ...row }
      const moved = next[fromId]
      delete next[fromId]
      next[intoId] = intoId in next && join ? join(next[intoId], moved) : (next[intoId] ?? moved)
      out[day] = next
    }
    return out
  }
  const habitTimes = repoint(d.habitTimes)
  const habitNotes = repoint(d.habitNotes, (a, b) => (a === b ? a : `${a}\n${b}`))

  let habitSkips = d.habitSkips
  if (habitSkips?.[fromId]) {
    const { [fromId]: moved, ...rest } = habitSkips
    habitSkips = { ...rest, [intoId]: [...new Set([...(rest[intoId] ?? []), ...moved])].sort() }
  }

  const startedOn = from.startedOn < into.startedOn ? from.startedOn : into.startedOn
  const habits = d.habits.map((h) =>
    h.id === intoId ? { ...h, startedOn } : h.id === fromId ? { ...h, archived: true } : h)

  return {
    data: {
      ...d,
      habits,
      habitLog,
      ...(d.habitValues || Object.keys(habitValues).length ? { habitValues } : {}),
      ...(habitTimes ? { habitTimes } : {}),
      ...(habitNotes ? { habitNotes } : {}),
      ...(habitSkips ? { habitSkips } : {}),
    },
    conflicts,
  }
}

/** What a merge will do, as short points for the offer. */
export function describeMerge(d: JournalData, { from, into }: MergePair): string[] {
  const { conflicts } = mergeHabits(d, from.id, into.id)
  const lines = [`Every day logged on ${from.name} moves to ${into.name}.`]
  if (numeric(into) && !numeric(from)) {
    lines.push(`A ticked day becomes ${unitWord(tickValue(into), into.unit)} on ${into.name}, if that day has no number yet.`)
  }
  if (conflicts > 0) {
    lines.push(`${conflicts} ${conflicts === 1 ? 'day has' : 'days have'} a number on both. The larger number stays.`)
  }
  if (from.startedOn < into.startedOn) lines.push(`${into.name} starts on ${from.startedOn}, so the streak counts the older days.`)
  lines.push(`Notes and planned skips move too. ${from.name} goes to the archive, not the bin.`)
  return lines
}
