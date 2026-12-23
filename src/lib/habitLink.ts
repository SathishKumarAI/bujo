/**
 * LINKED HABITS · one entry fills the habit it belongs to.
 *
 * DERIVED, not written. A linked habit reads its source when it is asked
 * ("did I do it on this day?"), so the source stays the only truth: delete the
 * workout and the stamp goes with it, and nothing is copied into `habitLog`
 * that could drift. A tick the person made by hand IS in `habitLog` and stays.
 *
 * Owns: which source a `Habit.link` key reads and the words that say why.
 * Does not own: the done rule (`habitDoneOn` in `stats.ts` calls `stampOn`),
 * or the tap (`toggleHabit` in `store.tsx`, with `linkSource` below).
 *
 * Keys: 'exercise' | 'reading' | 'recurrence:<id>' | 'challenge:<id>:<n>'.
 * Only a build habit of type `check` can carry a stamp.
 */
import type { Habit, JournalData } from './types'
import { fullLabelOf } from '../domain/activities'

export const LINK_EXERCISE = 'exercise'
export const LINK_READING = 'reading'

/** What the link does, for the editor's menu. */
export function linkKind(link: string | undefined): 'exercise' | 'reading' | 'recurrence' | 'challenge' | null {
  if (!link) return null
  if (link === LINK_EXERCISE || link === LINK_READING) return link
  if (link.startsWith('recurrence:')) return 'recurrence'
  if (link.startsWith('challenge:')) return 'challenge'
  return null
}

/** Is the link live for this habit on this day (not off, not before `linkFrom`)? */
function live(h: Habit, day: string): boolean {
  if (!h.link || h.linkOff || h.avoid || (h.type ?? 'check') !== 'check') return false
  return !h.linkFrom || day >= h.linkFrom
}

/** Days a Program lift was ticked and is still ticked (a ticked-off lift takes its date with it). */
function programTicked(data: JournalData): Set<string> {
  const done = new Set(data.settings.programDone ?? [])
  return new Set(Object.entries(data.settings.programDoneOn ?? {}).filter(([k]) => done.has(k)).map(([, d]) => d))
}

const mins = (m?: number) => (m ? `, ${m} min` : '')

/** The source's own answer, ignoring a removal. Null when nothing fills it. */
function source(data: JournalData, h: Habit, day: string): string | null {
  switch (linkKind(h.link)) {
    case 'exercise': {
      const rows = [
        ...data.workouts.filter((w) => w.date === day).map((w) => `${fullLabelOf(w.activity, w.subActivity)}${mins(w.durationMin)}`),
        ...(data.pickleball ?? []).filter((p) => p.date === day).map((p) => `Pickleball${mins(p.durationMin)}`),
        ...(programTicked(data).has(day) ? ['Program'] : []),
      ]
      return rows.length ? rows[0] + (rows.length > 1 ? ` and ${rows.length - 1} more` : '') : null
    }
    case 'reading': {
      const b = (data.books ?? []).find((x) => x.pageOn === day)
      return b ? `${b.title}, page ${b.currentPage ?? 0}` : null
    }
    case 'recurrence': {
      const id = h.link!.slice('recurrence:'.length)
      const e = data.entries.find((x) => x.date === day && x.recurringId === id && x.status === 'done')
      return e ? e.text : null
    }
    case 'challenge': {
      const [, cid, n] = h.link!.split(':')
      if (!(data.challengeLog?.[cid]?.[day] ?? []).includes(Number(n))) return null
      return data.challenges?.find((c) => c.id === cid)?.rules[Number(n)] ?? 'Challenge item'
    }
    default:
      return null
  }
}

/**
 * Why this habit is stamped on this day, in words ("Pickleball, 45 min"), or
 * null when no linked source fills it. A stamp the person removed reads null.
 */
export function stampOn(data: JournalData, h: Habit, day: string): string | null {
  if (!live(h, day)) return null
  if ((data.stampsRemoved?.[h.id] ?? []).includes(day)) return null
  return source(data, h, day)
}

/** Does a source exist for this day, removed or not? Decides what a tap does. */
export function hasSourceOn(data: JournalData, h: Habit, day: string): boolean {
  return live(h, day) && source(data, h, day) != null
}

/** Every day this habit is stamped by its link. For callers that walk days, not ask one. */
export function stampDays(data: JournalData, h: Habit): string[] {
  const cand = new Set<string>()
  switch (linkKind(h.link)) {
    case 'exercise':
      data.workouts.forEach((w) => cand.add(w.date))
      ;(data.pickleball ?? []).forEach((p) => cand.add(p.date))
      programTicked(data).forEach((d) => cand.add(d))
      break
    case 'reading':
      ;(data.books ?? []).forEach((b) => b.pageOn && cand.add(b.pageOn))
      break
    case 'recurrence':
      data.entries.forEach((e) => e.recurringId === h.link!.slice(11) && cand.add(e.date))
      break
    case 'challenge':
      Object.keys(data.challengeLog?.[h.link!.split(':')[1]] ?? {}).forEach((d) => cand.add(d))
      break
  }
  return [...cand].filter((d) => stampOn(data, h, d) != null)
}

/**
 * One tap on a habit tile, link-aware. Pure; the store calls it.
 *
 * - Done by a stamp: the tap removes it. A workout or page stamp is kept in
 *   `stampsRemoved` so it stays removed; a task or challenge item is the one
 *   answer itself, so the tap reopens that.
 * - Not done: a source that exists but was removed is restored; a task or
 *   challenge item is ticked; with no source the tap writes `habitLog` as it
 *   always did, and that hand tick survives the workout being deleted.
 */
export function toggleHabitIn(d: JournalData, habitId: string, date: string): JournalData {
  const h = d.habits.find((x) => x.id === habitId)
  const cur = d.habitLog[date] ?? []
  const ticked = cur.includes(habitId)
  const stamped = h != null && stampOn(d, h, date) != null
  const kind = h && live(h, date) ? linkKind(h.link) : null
  const hasSource = h != null && hasSourceOn(d, h, date)
  const adding = !(ticked || stamped)
  const byTombstone = kind === 'exercise' || kind === 'reading'

  let out: JournalData = { ...d }
  const times = { ...(d.habitTimes?.[date] ?? {}) }
  const log = (list: string[]) => ({ ...d.habitLog, [date]: list })

  if (adding && hasSource && byTombstone) {
    // The source exists and the person had removed its stamp: put it back.
    const rest = (d.stampsRemoved?.[habitId] ?? []).filter((x) => x !== date)
    const sr = { ...(d.stampsRemoved ?? {}) }
    if (rest.length) sr[habitId] = rest
    else delete sr[habitId]
    out = { ...out, stampsRemoved: sr }
    if (!Object.keys(sr).length) delete out.stampsRemoved
  } else if (adding && kind === 'challenge') {
    const [, cid, n] = h!.link!.split(':')
    out = setChallengeRule(out, cid, date, Number(n), true)
  } else if (adding && kind === 'recurrence' && hasSource === false && d.entries.some((e) => e.date === date && e.recurringId === h!.link!.slice(11))) {
    out = setTaskDone(out, h!.link!.slice(11), date, 'done')
  } else if (adding) {
    if (!h?.avoid) times[habitId] = new Date().toISOString()
    out = { ...out, habitLog: log([...cur, habitId]), habitTimes: { ...(d.habitTimes ?? {}), [date]: times } }
  } else {
    // Removing. A hand tick goes; a stamp is overruled or its source reopened.
    delete times[habitId]
    out = { ...out, habitLog: log(cur.filter((x) => x !== habitId)), habitTimes: { ...(d.habitTimes ?? {}), [date]: times } }
    if (stamped && byTombstone) {
      out = { ...out, stampsRemoved: { ...(d.stampsRemoved ?? {}), [habitId]: [...(d.stampsRemoved?.[habitId] ?? []), date] } }
    } else if (stamped && kind === 'challenge') {
      const [, cid, n] = h!.link!.split(':')
      out = setChallengeRule(out, cid, date, Number(n), false)
    } else if (stamped && kind === 'recurrence') {
      out = setTaskDone(out, h!.link!.slice(11), date, 'open')
    }
  }
  return out
}

const OFFER_WORDS: Record<string, string> = { exercise: 'exercise', read: 'reading', vitamins: 'vitamins' }
const OFFER_TEXT: Record<string, string> = { exercise: 'Exercise to your workouts', reading: 'Read to Reading', vitamins: 'Vitamins to the Take vitamins task' }

/**
 * Habits that could be linked, found by the words in their names, case
 * insensitive, with no link yet. Only an OFFER: the person says yes before any
 * `link` is written. Vitamins is offered only when a daily "Take vitamins"
 * task exists to read.
 */
export function linkOffers(data: JournalData): { habit: Habit; link: string; text: string }[] {
  const task = data.recurrences.find((r) => r.type === 'task' && r.freq === 'daily' && r.text.trim().toLowerCase() === 'take vitamins')
  const out: { habit: Habit; link: string; text: string }[] = []
  for (const h of data.habits) {
    if (h.archived || h.avoid || h.link || (h.type ?? 'check') !== 'check') continue
    const word = OFFER_WORDS[h.name.trim().toLowerCase()]
    if (!word) continue
    if (word === 'vitamins') {
      if (task) out.push({ habit: h, link: `recurrence:${task.id}`, text: OFFER_TEXT[word] })
    } else out.push({ habit: h, link: word, text: OFFER_TEXT[word] })
  }
  return out
}

function setChallengeRule(d: JournalData, cid: string, day: string, n: number, on: boolean): JournalData {
  const byDay = { ...(d.challengeLog?.[cid] ?? {}) }
  const rest = (byDay[day] ?? []).filter((i) => i !== n)
  byDay[day] = on ? [...rest, n] : rest
  if (byDay[day].length === 0) delete byDay[day]
  return { ...d, challengeLog: { ...(d.challengeLog ?? {}), [cid]: byDay } }
}

function setTaskDone(d: JournalData, recId: string, day: string, status: 'done' | 'open'): JournalData {
  return {
    ...d,
    entries: d.entries.map((e) => (e.date === day && e.recurringId === recId && e.type === 'task' ? { ...e, status } : e)),
  }
}
