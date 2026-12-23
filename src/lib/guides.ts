import type { ViewId } from '../components/shell/viewChrome'
import type { SectionGates } from '../components/shell/sections'
import { HOME_EXERCISES } from './homeExerciseData'
import { ACADEMY_DRILLS, TECHNIQUES as SHOTS } from './pickleballAcademy'
import { TECHNIQUES as COPING } from './coping'
import { MINDSET_LIBRARY } from './mindset'
import { PROGRAMS, daysComplete, resumeAt } from './programs'

/**
 * THE GUIDES SHELF, the data (round two redesign, 8.6): every guide and
 * library the app already holds, and where each one lives.
 *
 * Owns: the list, its search, and which guide leads for a page ("Help with
 * this page"). Does NOT own any guide's content: a guide OPENS where it lives,
 * so there is one copy of every manual. Drawing: `views/Guides.tsx`.
 *
 * How a guide opens at the right place, in two parts:
 * - `sticky` writes the page's own remembered chapter (`useStickyState`'s
 *   key and value), so the page arrives on that chapter.
 * - `guide` adds `?guide=1`, which a page whose guide sits behind a closed
 *   fold reads once to open it (Pull-ups, Home workout, Strength, Mindset).
 *   The param is dropped on the next view change (`lib/deepLink.ts`).
 *
 * Add a guide: a row here. If its page keeps it behind a fold, that page
 * reads `readDeepLink().guide` too. `guides.test.ts` checks every sticky value
 * is one its page accepts.
 */
export interface Guide {
  id: string
  title: string
  blurb: string
  /** Search terms the title and blurb do not already hold. */
  keywords: string[]
  view: ViewId
  sticky?: { key: string; value: string }
  guide?: true
  /** Pages whose "Help with this page" leads with this guide. */
  topics: ViewId[]
  /** Hidden while its page is turned off in Settings, as its tab is. */
  gate?: keyof SectionGates
  /** Chapters Guides lists when this guide leads (`?topic=`), each opened
   *  directly: values its page's `sticky` key accepts. */
  chapters?: { value: string; label: string }[]
}

export const GUIDES: Guide[] = [
  {
    id: 'pullups', title: 'Pull-ups', blurb: 'Form, methods, progressions, equipment',
    keywords: ['dead hang', 'negative', 'chin-up', 'bar', 'formats', 'training set', 'principles'],
    view: 'pullups', sticky: { key: 'pullups.chapter', value: 'form' }, guide: true, topics: ['pullups'],
    // `PU_PANELS` in views/Pullups.tsx, less History (the record, not a guide).
    chapters: [
      { value: 'formats', label: 'Formats' }, { value: 'ability', label: 'Training set' },
      { value: 'form', label: 'Form' }, { value: 'progressions', label: 'Progressions' },
      { value: 'principles', label: 'Principles' }, { value: 'equipment', label: 'Equipment' },
    ],
  },
  {
    id: 'homeworkout', title: 'Home workout', blurb: `${HOME_EXERCISES.length} movements, how to train`,
    keywords: ['bodyweight', 'push-up', 'squat', 'dumbbell', 'band', 'equipment', 'sources'],
    view: 'homeworkout', sticky: { key: 'homeworkout.panel', value: 'movements' }, guide: true, topics: ['homeworkout'],
  },
  {
    id: 'pickleball', title: 'Pickleball', blurb: `${SHOTS.length} shots, ${ACADEMY_DRILLS.length} drills, warm-up`,
    keywords: ['dink', 'serve', 'drop', 'volley', 'drills', 'skill ladder', 'injuries', 'mental game', 'formats', 'coaching'],
    view: 'coaching', sticky: { key: 'coaching.chapter', value: 'shots' }, topics: ['pickleball', 'coaching'],
  },
  {
    id: 'strength', title: 'Strength', blurb: 'Exercise database and anatomy',
    keywords: ['muscle map', 'lift', 'exercise', 'wger', 'anatomy', 'lookup', 'cues'],
    view: 'gym', sticky: { key: 'gym.panel', value: 'lookup' }, guide: true, topics: ['gym', 'program', 'fitness'],
  },
  {
    id: 'recovery', title: 'Recovery', blurb: 'Breathing, urge surfing, starting again',
    keywords: ['coping', 'techniques', 'urge', 'reset', 'ladder', 'halt check', ...COPING.map((t) => t.title)],
    view: 'recovery', sticky: { key: 'recovery.group', value: 'reference' }, topics: ['recovery'], gate: 'nofap',
  },
  {
    id: 'cycle', title: 'Cycle', blurb: 'Phases, food, reading your chart',
    keywords: ['phase', 'temperature', 'period', 'ovulation', 'manual', 'luteal'],
    view: 'cycle', sticky: { key: 'cycle.group', value: 'guide' }, topics: ['cycle'], gate: 'cycle',
  },
  {
    id: 'mindset', title: 'Mindset', blurb: `${MINDSET_LIBRARY.length} principles for how you think`,
    keywords: ['focus', 'resilience', 'growth', 'composure', 'confidence', 'discipline', 'library'],
    view: 'mindset', guide: true, topics: ['mindset'],
  },
  {
    id: 'help', title: 'How the app works', blurb: 'Every page, the bullets and the glossary',
    keywords: ['help', 'tutorial', 'bullet', 'legend', 'glossary', 'features', 'manual'],
    view: 'help', topics: [],
  },
]

/** The guides this journal shows: a turned-off page's guide goes with its tab. */
export const guidesFor = (gates: SectionGates) => GUIDES.filter((g) => !g.gate || gates[g.gate])

/** Every word must appear somewhere in the guide, as `searchGuide` does. */
export function searchGuides(list: Guide[], query: string): Guide[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  return list.filter((g) => {
    const hay = [g.title, g.blurb, ...g.keywords].join(' ').toLowerCase()
    return words.every((w) => hay.includes(w))
  })
}

/** The guide for a page, if one leads for it. */
export const guideFor = (view: ViewId | null) => (view ? GUIDES.find((g) => g.topics.includes(view)) : undefined)

/**
 * "FOR TODAY": the guides for today's planned workout, with the day in words.
 *
 * A program is planned when it is started and not finished (the test
 * `nextUp.ts` uses for Today's "Start workout"); its day is `resumeAt`, the
 * day its tracker opens on. The guide is the one that leads for the
 * program's page: Pull-ups for the pull-up program, Strength for a Program
 * day. One line per guide, in `PROGRAMS` order.
 */
export function todaysGuides(done: readonly string[], list: Guide[] = GUIDES): { guide: Guide; why: string }[] {
  const out: { guide: Guide; why: string }[] = []
  for (const p of PROGRAMS) {
    const total = p.weeks.reduce((n, w) => n + w.days.filter((d) => d.exercises.length).length, 0)
    const n = daysComplete(p, [...done])
    if (n === 0 || n >= total) continue
    const guide = list.find((g) => g.topics.includes(p.home))
    if (!guide || out.some((x) => x.guide === guide)) continue
    const at = resumeAt(p, [...done])
    const focus = p.weeks.find((w) => w.week === at.week)?.days.find((d) => d.day === at.day)?.focus
    out.push({ guide, why: `For today: ${p.short}, week ${at.week} day ${at.day}${focus ? `, ${focus}` : ''}` })
  }
  return out
}

/** Write a page's remembered chapter before it mounts (`useStickyState`'s key). */
export function rememberChapter(sticky?: { key: string; value: string }) {
  if (!sticky) return
  try {
    localStorage.setItem(`bujo.ui.${sticky.key}`, sticky.value)
  } catch { /* private mode: the page opens on its default chapter */ }
}
