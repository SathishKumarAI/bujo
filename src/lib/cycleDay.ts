import type { CyclePoint } from './types'
import { NO_PERIOD } from './cycleInsights'
import { MONTHS, WEEKDAY_NAMES, fromISODay } from './date'
import { TAG_FIELDS } from '../components/cycle/dayFields'

/**
 * THE DAY ON THE CYCLE PAGE, in the words and answers the page asks with.
 *
 * Owns: what "I am tracking" hides, the bleeding answer, the seven feelings
 * and where each is stored, "What helped?", and a day said back in words.
 * Does not own: any estimate (`lib/ovulation.ts`, `lib/cycleInsights.ts`) or
 * the patterns across cycles (`lib/cycleCompare.ts`).
 *
 * NOTHING HERE CHANGES WHAT A STORED ENTRY MEANS. Every answer maps onto the
 * fields `CyclePoint` already had: the bleeding answer is the `period`,
 * `spotting` and `no-period` flags plus `flow`; the feelings are the `cramps`
 * flag, `symptoms` and `moodTags`. The only new fields are `fine` and
 * `helped`, both optional.
 */

export type Track = 'period' | 'fertility' | 'menopause'

export const TRACKS: { id: Track; label: string }[] = [
  { id: 'period', label: 'My period' },
  { id: 'fertility', label: 'Getting pregnant' },
  { id: 'menopause', label: 'Changes near menopause' },
]

/**
 * Where a person starts. Anyone who already logs a temperature or an ovulation
 * test starts on Getting pregnant, so nothing they log disappears for them.
 */
export function defaultTrack(log: CyclePoint[], goal?: 'understand' | 'conceive'): Track {
  if (goal === 'conceive') return 'fertility'
  return log.some((e) => e.temp != null || (e.lh != null && e.lh !== 'not-taken')) ? 'fertility' : 'period'
}

/** "Wednesday, December 23". */
export function longDay(iso: string): string {
  const d = fromISODay(iso)
  return `${WEEKDAY_NAMES[d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()}`
}

/** "December 23". */
export function monthDay(iso: string): string {
  const d = fromISODay(iso)
  return `${MONTHS[d.getMonth()]} ${d.getDate()}`
}

/** "December 27 to 29", or "December 30 to January 1" across a month. */
export function rangeText(from: string, to: string): string {
  if (from === to) return monthDay(from)
  const a = fromISODay(from), b = fromISODay(to)
  return a.getMonth() === b.getMonth() ? `${monthDay(from)} to ${b.getDate()}` : `${monthDay(from)} to ${monthDay(to)}`
}

// ── Bleeding ────────────────────────────────────────────────────────────────

export type Bleed = 'no' | 'spotting' | 'light' | 'medium' | 'heavy'
export const BLEEDS: { id: Bleed; label: string }[] = [
  { id: 'no', label: 'No' },
  { id: 'spotting', label: 'Spotting' },
  { id: 'light', label: 'Light' },
  { id: 'medium', label: 'Medium' },
  { id: 'heavy', label: 'Heavy' },
]
const BLEED_FLAGS = ['period', 'spotting', NO_PERIOD]

/**
 * The answer an entry holds. `bleeding` is an older period day saved with no
 * amount: it presses no button and is said as "Bleeding". `very-heavy`, an
 * older amount, presses Heavy and is said as "Very heavy bleeding".
 */
export function bleedOf(e: CyclePoint | undefined): Bleed | 'bleeding' | null {
  const f = e?.flags ?? []
  if (f.includes('period')) return !e?.flow ? 'bleeding' : e.flow === 'very-heavy' ? 'heavy' : e.flow
  if (f.includes('spotting')) return 'spotting'
  if (f.includes(NO_PERIOD)) return 'no'
  return null
}

/** The patch for one press. Pressing the answer already held clears it. */
export function bleedPatch(e: CyclePoint | undefined, answer: Bleed): Partial<CyclePoint> {
  const next = bleedOf(e) === answer ? null : answer
  const rest = (e?.flags ?? []).filter((f) => !BLEED_FLAGS.includes(f))
  if (next == null) return { flags: rest, flow: undefined }
  if (next === 'no') return { flags: [...rest, NO_PERIOD], flow: undefined }
  if (next === 'spotting') return { flags: [...rest, 'spotting'], flow: undefined }
  return { flags: [...rest, 'period'], flow: next }
}

// ── Feelings ────────────────────────────────────────────────────────────────

export interface Feeling {
  id: string
  label: string
  /** "Headaches came between…" and "Headaches are likely". */
  noun: string
  likely: string
  /** A pain, so "What helped?" opens under it. */
  pain?: true
  has: (e: CyclePoint | undefined) => boolean
  set: (e: CyclePoint | undefined, on: boolean) => Partial<CyclePoint>
  /** Where it is stored, so "Add more" does not offer it twice. */
  key: 'flags' | 'symptoms' | 'moodTags'
  value: string
}

function stored(key: Feeling['key'], value: string): Pick<Feeling, 'has' | 'set' | 'key' | 'value'> {
  return {
    key,
    value,
    has: (e) => !!e?.[key]?.includes(value),
    set: (e, on) => {
      const cur = e?.[key] ?? []
      const next = on ? [...cur.filter((x) => x !== value), value] : cur.filter((x) => x !== value)
      return key === 'flags' ? { flags: next } : { [key]: next.length ? next : undefined }
    },
  }
}

const CRAMPS: Feeling = { id: 'cramps', label: 'Cramps', noun: 'Cramps', likely: 'Cramps are likely', pain: true, ...stored('flags', 'cramps') }
const HEADACHE: Feeling = { id: 'headache', label: 'Headache', noun: 'Headaches', likely: 'Headaches are likely', pain: true, ...stored('symptoms', 'headache') }
const LOW_MOOD: Feeling = { id: 'low', label: 'Low mood', noun: 'Low mood', likely: 'Mood may dip', ...stored('moodTags', 'low') }

/** Six per track, in the order they are asked; "Fine" is drawn before them. */
export const FEELINGS: Record<Track, Feeling[]> = {
  period: [
    CRAMPS,
    HEADACHE,
    { id: 'bloating', label: 'Bloating', noun: 'Bloating', likely: 'Bloating is likely', ...stored('symptoms', 'bloating') },
    { id: 'tired', label: 'Tired', noun: 'Tiredness', likely: 'Tiredness is likely', ...stored('symptoms', 'fatigue') },
    { id: 'breasts', label: 'Tender breasts', noun: 'Tender breasts', likely: 'Tender breasts are likely', ...stored('symptoms', 'breast tenderness') },
    LOW_MOOD,
  ],
  fertility: [],
  menopause: [
    { id: 'flashes', label: 'Hot flashes', noun: 'Hot flashes', likely: 'Hot flashes are likely', ...stored('symptoms', 'hot flashes') },
    { id: 'sweats', label: 'Night sweats', noun: 'Night sweats', likely: 'Night sweats are likely', ...stored('symptoms', 'night sweats') },
    { id: 'sleep', label: 'Poor sleep', noun: 'Poor sleep', likely: 'Poor sleep is likely', ...stored('symptoms', 'poor sleep') },
    LOW_MOOD,
    HEADACHE,
    { id: 'joints', label: 'Joint pain', noun: 'Joint pain', likely: 'Joint pain is likely', pain: true, ...stored('symptoms', 'joint pain') },
  ],
}
FEELINGS.fertility = FEELINGS.period

/** Every feeling any track asks about, once. */
export const ALL_FEELINGS: Feeling[] = [...new Map([...FEELINGS.period, ...FEELINGS.menopause].map((f) => [f.id, f])).values()]

/** A feeling is on the day (the calendar's purple dot). "Fine" is not one. */
export const feltSomething = (e: CyclePoint | undefined) => ALL_FEELINGS.some((f) => f.has(e))

/**
 * One press on a feeling. "Fine" clears the others; any other clears "Fine".
 * The patches compose on a working copy, because clearing three feelings is
 * three writes to the same arrays.
 */
export function feelingPatch(e: CyclePoint | undefined, track: Track, id: string): Partial<CyclePoint> {
  const work: CyclePoint = { date: e?.date ?? '', flags: [], ...e }
  const out: Partial<CyclePoint> = {}
  const apply = (p: Partial<CyclePoint>) => { Object.assign(work, p); Object.assign(out, p) }
  if (id === 'fine') {
    const on = !work.fine
    apply({ fine: on ? true : undefined })
    if (on) for (const f of FEELINGS[track]) if (f.has(work)) apply(f.set(work, false))
    return out
  }
  const f = FEELINGS[track].find((x) => x.id === id)
  if (!f) return out
  const on = !f.has(work)
  apply(f.set(work, on))
  if (on && work.fine) apply({ fine: undefined })
  return out
}

/**
 * What "Add more about this day" offers under Symptoms, Mood words and
 * Cravings: the usual options and anything already stored, less what the
 * feelings above already ask. A value logged under another track stays
 * reachable here, so no entry is lost from view.
 */
export function moreTags(track: Track, e: CyclePoint | undefined) {
  const asked = FEELINGS[track]
  return TAG_FIELDS.map((t) => ({
    key: t.key,
    label: t.key === 'moodTags' ? 'Mood words' : t.label,
    options: [...new Set([...t.options, ...(e?.[t.key] ?? [])])]
      .filter((o) => !asked.some((f) => f.key === t.key && f.value === o)),
  }))
}

// ── What helped ─────────────────────────────────────────────────────────────

export const HELPS: { id: string; label: string }[] = [
  { id: 'heat', label: 'Heat' },
  { id: 'rest', label: 'Rest' },
  { id: 'walk', label: 'A walk' },
  { id: 'medicine', label: 'Medicine' },
  { id: 'nothing', label: 'Nothing' },
]

/** One press. "Nothing" clears the others; any other clears "Nothing". */
export function helpedPatch(e: CyclePoint | undefined, id: string): Partial<CyclePoint> {
  const cur = e?.helped ?? []
  const next = cur.includes(id) ? cur.filter((x) => x !== id)
    : id === 'nothing' ? ['nothing'] : [...cur.filter((x) => x !== 'nothing'), id]
  return { helped: next.length ? next : undefined }
}

/** Fewer answered days than this, and the page says nothing about how often. */
export const HELP_MIN = 5

/**
 * How often each one helped, over the days with a pain on which the person
 * said what helped. Null until there are five such days. A count of what was
 * written down: never a suggestion, never a medicine or a dose.
 */
export function helpedSummary(log: CyclePoint[]): string | null {
  const pains = ALL_FEELINGS.filter((f) => f.pain)
  const days = log.filter((e) => e.helped?.length && pains.some((p) => p.has(e)))
  if (days.length < HELP_MIN) return null
  const counts = HELPS.filter((h) => h.id !== 'nothing')
    .map((h) => ({ h, n: days.filter((e) => e.helped!.includes(h.id)).length }))
    .filter((x) => x.n > 0)
  const head = `On the ${days.length} days you said what helped with pain,`
  if (counts.length === 0) return `${head} nothing helped.`
  return `${head} ${counts.map((x) => `${x.h.label.toLowerCase()} helped on ${x.n}`).join(', ')}.`
}

// ── A day in words ──────────────────────────────────────────────────────────

const MUCUS_WORDS: Record<string, string> = { 'egg-white': 'clear and stretchy' }
const BLEED_WORDS: Record<string, string> = {
  no: 'No bleeding', spotting: 'Spotting', light: 'Light bleeding', medium: 'Medium bleeding', heavy: 'Heavy bleeding', bleeding: 'Bleeding',
}

/**
 * Everything on a day, as short lines. Every stored field is said, except
 * the fertility signs (signs of ovulation, temperature, the ovulation test,
 * mucus) when the track is not Getting pregnant: someone tracking only their
 * period never sees them (the brief's Done list). They stay in the journal.
 */
export function dayWords(e: CyclePoint | undefined, unit: string, track: Track = 'fertility'): string[] {
  if (!e) return []
  const out: string[] = []
  const f = e.flags
  const b = bleedOf(e)
  if (b) out.push(e.flow === 'very-heavy' ? 'Very heavy bleeding' : BLEED_WORDS[b])
  if (f.includes('period') && f.includes('spotting')) out.push('Spotting')
  if (e.pads != null) out.push(`Pads or tampons: ${e.pads}`)
  const felt = ALL_FEELINGS.filter((x) => x.has(e)).map((x) => x.label)
  if (e.fine && felt.length === 0) out.push('Felt fine')
  if (felt.length) out.push(`Felt: ${felt.join(', ').toLowerCase()}`)
  if (e.helped?.length) out.push(`Helped: ${e.helped.map((h) => HELPS.find((x) => x.id === h)?.label ?? h).join(', ').toLowerCase()}`)
  const asked = new Set(ALL_FEELINGS.map((x) => `${x.key}:${x.value}`))
  const extra = (key: 'symptoms' | 'moodTags' | 'cravings') => (e[key] ?? []).filter((v) => !asked.has(`${key}:${v}`))
  if (extra('symptoms').length) out.push(`Also: ${extra('symptoms').join(', ')}`)
  if (extra('moodTags').length) out.push(`Mood words: ${extra('moodTags').join(', ')}`)
  if (extra('cravings').length) out.push(`Cravings: ${extra('cravings').join(', ')}`)
  if (f.includes('pms')) out.push('Premenstrual symptoms')
  if (track === 'fertility') {
    if (f.includes('ovulation')) out.push('Signs of ovulation')
    if (e.temp != null) out.push(`Temperature ${e.temp} °${unit}${e.tempDisturbed ? ', left out of the estimate' : ''}`)
    else if (e.tempDisturbed) out.push('Short night, illness, alcohol or travel')
    if (e.lh) out.push(`Ovulation test: ${e.lh.replace('-', ' ')}`)
    if (e.mucus) out.push(`Mucus: ${MUCUS_WORDS[e.mucus] ?? e.mucus}`)
  }
  if (e.intimacy) out.push(`Sex: ${e.intimacy}`)
  if (e.mood != null) out.push(`Mood ${e.mood} of 5`)
  if (e.energy != null) out.push(`Energy ${e.energy} of 5`)
  if (e.drive != null) out.push(`Drive ${e.drive} of 5`)
  if (e.note?.trim()) out.push(`Note: ${e.note.trim()}`)
  return out
}
