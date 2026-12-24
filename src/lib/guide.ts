import { MEMBERS, SECTIONS, type SectionId } from '../components/shell/sections'
import { VIEW_CHROME, type ViewId } from '../components/shell/viewChrome'

/**
 * THE GUIDE · one catalogue of everything this app can do, and why.
 *
 * `docs/pages/help.md` recorded the bug this file exists to kill: every screen
 * was documented three times — in its card ⓘ, in `VIEW_CHROME.help` behind the
 * top bar's "?", and again in hand-written prose inside `views/Help.tsx`. Three
 * copies drift, and they had: Help named fifteen screens while the app has
 * twenty-four, so Goals, Program, Nutrition, Coaching, Reading, Mindset, Stats,
 * Pickleball and Home workout were undocumented in the one place a lost user
 * goes looking.
 *
 * So this module holds **only what `VIEW_CHROME` does not**:
 *
 * - `what` is `VIEW_CHROME[view].help` — never restated here.
 * - `title` is `VIEW_CHROME[view].title`.
 * - the grouping comes from `SECTIONS` / `MEMBERS`, so moving a tab between
 *   sections moves it in the guide with no edit here.
 * - `why`, `how` and `words` are the three things nothing else in the app
 *   records, and are therefore the only prose this file owns. The page's
 *   "How this works" panel (`shell/PageHelp.tsx`) draws all three (Task 14).
 *
 * `guide.test.ts` asserts the cover both ways — an entry for every navigable
 * view, and no entry for a view that no longer exists. That test is the point:
 * a guide that silently stops covering a page is worse than no guide, because
 * it still reads as complete.
 */

export interface GuideEntry {
  /** What this page is for. One sentence. */
  why: string
  /**
   * How to use it: two or three steps. A control is named in [brackets], in
   * the exact words on it; the panel draws it bold, the guide drops the
   * brackets, and `scripts/page-help-names.mjs` fails when the page has no
   * control by that name.
   */
  how: string[]
  /** Words on this page that need explaining, four at most: [word, what it means]. */
  words?: [string, string][]
  /** Search terms the title and the `help` blurb do not already contain. */
  keywords?: string[]
}

/** Real surfaces that belong to no nav section. */
const SETUP: ViewId[] = ['settings']

/**
 * Deliberately uncovered, listed rather than left absent so the test can tell
 * "decided" from "forgotten": `help` is this page, and `kitchen-sink` is a
 * design-system review surface reachable only by typing its id.
 */
export const UNGUIDED: ViewId[] = [
  'help',
  'kitchen-sink',
  /* A redirect, not a page: the habit grid is Today's `habits` surface now, so
     its guidance lives in Today's entry rather than under a heading that opens
     a forwarding component. The id survives because fifteen places link to it
     — see `views/Trackers.tsx`. */
  'trackers',
  /* Insights' category tabs (round two redesign). One page in five more
     addresses: the `insights` entry documents all six, and a guide card per
     tab would say "Insights" six times. */
  'insights-mood', 'insights-habits', 'insights-body', 'insights-tasks', 'insights-records',
  /* Today's tabs (2026-12-22), the same way: the `today` entry documents all five. */
  'today-checkin', 'today-tasks', 'today-notes', 'today-trends',
]

/*
 * Plain words for a reader over fifty who does not enjoy software
 * (`docs/prompts/page-help.md`). Every step names a control by the words on
 * its button today, read off the running app at 1440 with `?demo=1`. When a
 * button is renamed, the step that names it is wrong, and the names gate
 * (`scripts/page-help-names.mjs`) says which.
 *
 * The ten pages in the task list's table (Today, Plan, Train, Nutrition,
 * Recovery, Cycle, Mind, Focus, Insights, Settings) use its text; "Train" is
 * the Strength, Program, Pull-ups and Home workout pages. The rest are written
 * the same way. "How it helps", #674's fourth list, is gone: the panel holds
 * four sections on one screen at the largest text size.
 */

/** A control named in a step: `[Save check-in]`. */
export const PRESS = /\[([^\]]+)\]/g

/** The names a step presses, in order. */
export function pressed(step: string): string[] {
  return [...step.matchAll(PRESS)].map((m) => m[1])
}

/** A step as plain text, for every place that does not draw the names bold. */
export const plainStep = (step: string) => step.replace(PRESS, '$1')
export const ENTRIES: Partial<Record<ViewId, GuideEntry>> = {
  today: {
    why: 'Mark what you did and how you feel.',
    how: [
      'Press a habit when it is done.',
      'Move the sliders and press [Save check-in].',
      'Press the arrows to see another day.',
    ],
    words: [
      ['Stamp', 'you did it.'],
      ['Kept so far', 'a limit you have not gone over today.'],
    ],
    keywords: ['log', 'capture', 'diary', 'entry', 'bullet', 'rapid logging', 'gratitude', 'memory', 'habits', 'dot grid', 'streak', 'consistency', 'tracking', 'trackers', 'water', 'stimulants', 'check-in', 'mood', 'tasks', 'notes', 'trends'],
  },
  plan: {
    why: 'See your week and decide about old tasks.',
    how: [
      'Look at the week.',
      'Tick old tasks.',
      'Press [Move to today], [Tomorrow] or [Drop selected].',
    ],
    words: [['Overdue', 'a task from an earlier day.']],
    keywords: ['migration', 'migrated', 'task migrated', 'overdue', 'recurring', 'routine', 'repeats', 'ics', 'calendar import', 'weekly', 'moved to next month'],
  },
  monthly: {
    why: 'See the whole month on one page.',
    how: [
      'Each day shows its mood and how much you wrote.',
      'Press a day, then press [Open this day] to go to it.',
      'Under "About this month", write where you are and your goals.',
    ],
    keywords: ['calendar', 'month', 'spread', 'location', 'travel', 'photo'],
  },
  goals: {
    why: 'See every target you set, in one list.',
    how: [
      'Read "Do more this week" for the targets to reach.',
      'Read "Keep under this week" for the limits to keep.',
      'Press [Add goal] to set a new target.',
    ],
    words: [['Met', 'you reached the target this week.']],
    keywords: ['targets', 'progress', 'rollup', 'overview', 'longer goals'],
  },
  fitness: {
    why: 'Write down a walk, a run or another session.',
    how: [
      'Pick the activity, for example [Walk] or [Run].',
      'Set the [Minutes] and the [Miles].',
      'Press [Save session].',
    ],
    keywords: ['workout', 'exercise', 'cardio', 'run', 'walk', 'training', 'session', 'rpe', 'repeat last session'],
  },
  gym: {
    why: 'Follow a workout, or write down one you did.',
    how: [
      'Choose a routine, for example [Push].',
      'Press [Start workout].',
      'Press [Set done] after each set, then [Finish workout].',
    ],
    words: [
      ['Set', 'one round of an exercise.'],
      ['Reps', 'how many times you do it.'],
    ],
    keywords: ['strength', 'lifting', 'sets', 'reps', 'plate calculator', '1rm', 'personal record', 'pr', 'muscle map'],
  },
  program: {
    why: 'Follow a twelve-week plan, one day at a time.',
    how: [
      'Choose a day, for example [Day 1].',
      'Press [Start workout].',
      'Press [Set done] after each set, then [Finish workout].',
    ],
    words: [
      ['Set', 'one round of an exercise.'],
      ['Reps', 'how many times you do it.'],
    ],
    keywords: ['hypertrophy', 'build muscle', 'trainer', '12 week', 'ppl', 'push pull legs', 'block', 'phase'],
  },
  pickleball: {
    why: 'Write down the games you played and how they went.',
    how: [
      'Pick [Doubles] or [Singles].',
      'Set [Games won], [Games lost] and [Minutes].',
      'Press [Save session].',
    ],
    words: [['Drill', 'one shot, practiced again and again.']],
    keywords: ['sport', 'match', 'games', 'win rate', 'doubles', 'singles', 'partner'],
  },
  pullups: {
    why: 'A six-week plan takes you from your first pull-up to more.',
    how: [
      'Choose a day, for example [Day 1].',
      'Press [Start workout].',
      'Press [Set done] after each set, then [Finish workout].',
    ],
    words: [
      ['Set', 'one round of an exercise.'],
      ['Negatives', 'you lower yourself from the bar, slowly.'],
    ],
    keywords: ['pull up', 'chin up', 'bodyweight', 'ladder', 'pyramid', 'emom', 'progression'],
  },
  coaching: {
    why: 'A twelve-week plan tells you what to practice each day.',
    how: [
      'Open the week marked Now.',
      'Press [Start the 60-minute session] for the full plan.',
      'Press a drill when you have done it.',
    ],
    words: [
      ['Kitchen', 'the zone next to the net.'],
      ['Dink', 'a soft shot into the kitchen.'],
    ],
    keywords: ['academy', 'drills', 'curriculum', 'skill ladder', 'mental game', 'pickleball coaching', 'nvz'],
  },
  nutrition: {
    why: 'Write down what you ate.',
    how: [
      'Search for a food, or press one of your usual foods.',
      'Each press adds one serving.',
      'See what is left for today under "Left today".',
    ],
    words: [
      ['Protein, carbs, fat', 'the three main parts of food.'],
      ['kcal', 'calories.'],
    ],
    keywords: ['food', 'macros', 'calories', 'protein', 'carbs', 'fat', 'diet', 'eating', 'meal'],
  },
  challenges: {
    why: 'Follow a challenge with fixed rules for a fixed number of days.',
    how: [
      'Tick each rule when you have done it today.',
      'Write what you did under [What was it?].',
      'Pick a day under [Open a day] to see or correct it.',
    ],
    keywords: ['75 hard', '90 day', 'discipline', 'streak', 'challenge'],
  },
  recovery: {
    why: 'Note an urge, whether you held or not.',
    how: [
      'Press [I held] or [It was hard, I gave in].',
      'Say what helped.',
      'Press [Save].',
    ],
    words: [['Urge', 'a strong pull to do something.']],
    keywords: ['recovery', 'abstinence', 'nofap', 'urges', 'relapse', 'milestones', 'halt', 'halt check', 'slip', 'log a slip', 'tap to log a slip', 'i had some', 'breathe now'],
  },
  cycle: {
    why: 'Track your cycle day by day.',
    how: [
      'Answer Are you bleeding today? with one press, for example [Light] or [No].',
      'It saves by itself.',
      'See what is likely next at the top.',
    ],
    words: [['Estimate', 'a guess from past cycles. Do not use it as birth control.']],
    keywords: ['period', 'fertility', 'temperature', 'bbt', 'phase', 'menstrual'],
  },
  mindset: {
    why: 'One idea a day to practice.',
    how: [
      'Read today’s card.',
      'Try it once.',
      'Press [Mark practiced].',
    ],
    keywords: ['mental', 'psychology', 'resilience', 'discipline', 'composure', 'thinking', 'principles'],
  },
  reading: {
    why: 'Keep track of the books you read.',
    how: [
      'Press [Add book] to put a book on your shelf.',
      'Type the page you are on, then press [Update page].',
      'Keep an article for later with [Save link].',
    ],
    keywords: ['books', 'shelf', 'pages', 'rating', 'library', 'read later', 'learnings'],
  },
  collections: {
    why: 'Keep lists and people that do not belong to one day.',
    how: [
      'Press [New collection] to start a list.',
      'Press [Add a person] to keep a birthday.',
      'Items without a date wait in the [Inbox].',
    ],
    words: [['Tag', 'a word after # that groups your entries.']],
    keywords: ['future log', 'lists', 'birthdays', 'friends', 'contacts', 'custom pages', 'tags', 'people'],
  },
  focus: {
    why: 'Work without interruption.',
    how: [
      'Pick a length, for example [25 min].',
      'Press [Start].',
      'The block is saved when it ends.',
    ],
    keywords: ['deep work', 'coding', 'flow', 'pomodoro', 'interruptions', 'developer', 'work', 'timer', 'log a past session'],
  },
  insights: {
    why: 'See patterns in what you logged.',
    how: [
      'Read a finding.',
      'Press [See the days] to check it.',
      'Rate mood and sleep often for better answers.',
    ],
    words: [['Strong link', 'two things often happen together. It does not prove one causes the other.']],
    keywords: ['findings', 'overview', 'streaks', 'weekly review', 'correlation', 'charts', 'analytics', 'heatmap', 'scatter', 'radar', 'year in pixels', 'stats', 'index', 'reflection', 'goes with'],
  },
  homeworkout: {
    why: 'Train at home, with no equipment.',
    how: [
      'Choose a routine, for example [Full body].',
      'Press [Start workout].',
      'Press [Set done] after each set, then [Finish workout].',
    ],
    words: [['Set', 'one round of an exercise.']],
    keywords: ['bodyweight', 'no equipment', 'home', 'calisthenics', 'demos', 'choose a routine'],
  },
  history: {
    why: 'See every session from every sport in one list.',
    how: [
      'Under [Show], pick a kind of training.',
      'Under [When], pick how far back to look.',
      'Press a session to see it or to correct it.',
    ],
    keywords: ['past', 'sessions', 'log', 'record', 'edit', 'correct', 'workouts', 'ask your data'],
  },
  guides: {
    why: 'Find every manual in the app in one place.',
    how: [
      'Type one word in [Search], for example dink.',
      'Press a guide to open it at the right chapter.',
    ],
    keywords: ['manual', 'library', 'reference', 'how to', 'form', 'drills', 'movements', 'help'],
  },
  settings: {
    why: 'Change how Cadence works and protect your journal.',
    how: [
      'Choose what to track.',
      'Pick your units.',
      'Press [Data], then [Save a copy] of your journal.',
    ],
    // The trailing eight came from the retired `account` entry. Kept rather
    // than dropped: they are what someone types when they cannot find sign-in,
    // and the page they used to resolve to no longer exists (COD-297).
    keywords: ['export', 'import', 'backup', 'save a copy', 'restore', 'theme', 'dark mode', 'units', 'privacy', 'passcode', 'demo data', 'reminders', 'text size', 'what to track', 'login', 'sign in', 'sign out', 'account', 'google', 'passphrase', 'devices', 'profile',
      // The old words for controls renamed in plain words (Task 9), so a search
      // by the name someone remembers still lands here.
      'export json', 'import json', 'backup integrity', 'checksum', 'check that my copy works', 'push to cloud', 'pull from cloud', 'send to my other devices', 'get from my other devices', 'private and local-first', 'local-first', 'only on this device'],
  },
}

/**
 * The view whose entry speaks for the page on screen. A Today or Insights TAB
 * (`today-tasks`, `insights-mood`) is one page in several addresses
 * (`UNGUIDED` says why), so it answers with its page: the id before the dash.
 */
export function guideViewFor(view: ViewId): ViewId | undefined {
  if (ENTRIES[view]) return view
  const page = view.split('-')[0] as ViewId
  return ENTRIES[page] ? page : undefined
}

export interface GuideCard {
  view: ViewId
  /** From `VIEW_CHROME` — never written twice. */
  title: string
  subtitle?: string
  /** What it is. `VIEW_CHROME[view].help`, the app's single source for this. */
  what: string
  why: string
  how: string[]
  /** Which nav section it lives under, or `setup` for Account and Settings. */
  group: SectionId | 'setup'
  groupLabel: string
  /** The tab's own label, which is not always the page title — `nofap` is "Recovery". */
  navLabel: string
}

const GROUP_LABEL: Record<SectionId | 'setup', string> = {
  today: 'Today',
  plan: 'Plan',
  body: 'Body',
  mind: 'Mind',
  insights: 'Insights',
  setup: 'Your journal',
}

/** Tab labels, keyed by view, read off the nav rather than re-typed. */
const NAV_LABEL: Partial<Record<ViewId, string>> = (() => {
  const m: Partial<Record<ViewId, string>> = {}
  for (const s of SECTIONS) for (const t of s.tabs) m[t.view] = t.label
  return m
})()

/**
 * Every navigable view, in nav order, with Account/Settings last. Home workout
 * used to be appended here by hand; it is a Body tab now (COD-564), and the
 * hand-added copy drew its card twice. Built once at module load — it is a pure
 * function of three constants and never changes at runtime.
 */
export const GUIDE: GuideCard[] = (() => {
  const ordered: ViewId[] = [
    ...SECTIONS.flatMap((s) => s.tabs.map((t) => t.view)),
    ...SETUP,
  ]
  return ordered.flatMap((view) => {
    const entry = ENTRIES[view]
    const chrome = VIEW_CHROME[view]
    // A view with no entry is a bug `guide.test.ts` catches at build time. At
    // runtime, skip it — a missing paragraph is not a reason to white-screen
    // somebody's journal.
    if (!entry || !chrome?.help) return []
    const group = SETUP.includes(view) ? 'setup' : (MEMBERS[view] ?? 'setup')
    return [{
      view,
      title: chrome.title,
      subtitle: chrome.subtitle,
      what: chrome.help,
      why: entry.why,
      how: entry.how.map(plainStep),
      group,
      groupLabel: GROUP_LABEL[group],
      navLabel: NAV_LABEL[view] ?? chrome.title,
    }]
  })
})()

/** The groups in nav order, each with its cards. Empty groups are dropped. */
export function guideByGroup(cards: GuideCard[] = GUIDE) {
  const order: (SectionId | 'setup')[] = [...SECTIONS.map((s) => s.id), 'setup']
  return order
    .map((id) => ({ id, label: GROUP_LABEL[id], cards: cards.filter((c) => c.group === id) }))
    .filter((g) => g.cards.length > 0)
}

/**
 * Substring search over everything a card holds, plus its keywords.
 *
 * Deliberately not fuzzy. The corpus is twenty-four cards; a fuzzy matcher over
 * a corpus that small returns most of it for most queries, which is the same as
 * returning nothing. Multi-word queries match on ALL words across ANY field —
 * "log workout" has to find Fitness even though no single field holds the
 * phrase.
 *
 * `shown` is `isViewShown` for the journal: a page switched off in Settings ›
 * What to track is not found, and an empty query lists only the pages on.
 */
export function searchGuide(query: string, shown: (view: ViewId) => boolean = () => true): GuideCard[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const on = GUIDE.filter((c) => shown(c.view))
  if (words.length === 0) return on
  return on.filter((c) => {
    const hay = [
      c.title, c.navLabel, c.subtitle ?? '', c.what, c.why, c.how.join(' '), (ENTRIES[c.view]?.words ?? []).flat().join(' '), c.groupLabel,
      (ENTRIES[c.view]?.keywords ?? []).join(' '),
    ].join(' ').toLowerCase()
    return words.every((w) => hay.includes(w))
  })
}

/**
 * A paragraph as its sentences, for a phone that reads points (CLAUDE.md
 * "Points, not paragraphs"). For copy this module does not own — `what` is
 * `VIEW_CHROME.help`, a glossary entry is `glossary.json` — so the desktop keeps
 * the paragraph and the phone draws the same words one sentence per line.
 * Splits only where a sentence ends and a capital starts the next, so "e.g. a"
 * and "0.3–0.5" stay whole. `helpPoints.test.ts` holds every split to a floor.
 */
export function asPoints(text: string): string[] {
  const out: string[] = []
  for (const s of text.trim().split(/(?<=[.!?])\s+(?=[A-Z“"(])/)) {
    // A three-word sentence ("A Body tab.") is not a point on its own; it
    // rides with the line before it rather than drawing as a stub.
    if (out.length && (s.length < 16 || out[out.length - 1].length < 16)) out[out.length - 1] += ` ${s}`
    else out.push(s)
  }
  return out
}

// ── Tutorials ───────────────────────────────────────────────────────────────

export interface TutorialStep {
  title: string
  /**
   * One idea per line — a phone reads them as points (CLAUDE.md "Points, not
   * paragraphs"). The desktop joins them back into the paragraph it always
   * drew, so the lines are whole sentences, never fragments.
   */
  body: string[]
  /** Where to go to do it. Omitted when the step is a decision, not a screen. */
  to?: ViewId
}

export interface Tutorial {
  id: string
  title: string
  /** What you will have at the end — an outcome, not a topic list. */
  blurb: string
  /** Honest, not aspirational. */
  effort: string
  steps: TutorialStep[]
}

/**
 * Three tutorials at three time-scales, because the failure mode of a journal
 * is not "I could not find the button" — it is abandonment in week two.
 *
 * Every step names a control by the words on its button today, the same rule
 * as `ENTRIES`. First run asks one question and opens Today
 * (`views/Welcome.tsx`); there is no tour. These stay, and can be picked up on
 * day nine when the question is no longer "what is this" but "what do I do
 * with it now".
 */
export const TUTORIALS: Tutorial[] = [
  {
    id: 'first-five-minutes',
    title: 'Your first five minutes',
    blurb: 'One day logged end to end, so the app has something real in it.',
    effort: '5 minutes, once',
    steps: [
      {
        title: 'Load the demo and look around',
        body: [
          'Settings, Data tab, Load demo data fills about thirty days, so every chart has something in it.',
          'Do this before you write anything of your own: it replaces the journal.',
        ],
        to: 'settings',
      },
      {
        title: 'Mark a habit on Today',
        body: [
          'On the Day tab, press a habit tile when you have done it.',
          'Press it again if you pressed the wrong one.',
        ],
        to: 'today',
      },
      {
        title: 'Add a task',
        body: [
          'Open the Tasks tab on Today and press Add task.',
          'Or use "Search or add" in the top bar from any page.',
        ],
        to: 'today',
      },
      {
        title: 'Rate the day',
        body: [
          'Under "How are you?", set mood, stress and energy, then press Save check-in.',
          'Add your hours slept. Insights builds its findings from these numbers, so a day without them is a blank there.',
        ],
        to: 'today',
      },
      {
        title: 'Save a backup copy',
        body: [
          'Settings, Data tab: press Save a copy. That saves your journal as a file.',
          'Your journal exists only in this browser.',
          'Do it now, while it costs nothing, so the habit is in place before the journal is worth losing.',
        ],
        to: 'settings',
      },
    ],
  },
  {
    id: 'first-week',
    title: 'Your first week',
    blurb: 'A daily loop that survives a bad day, and two habits you can actually see.',
    effort: 'about a minute a day',
    steps: [
      {
        title: 'Pick two habits. Two.',
        body: [
          'On Today, press Add a habit.',
          'Two is not a soft start, it is the right number: eleven habits is a list you stop marking on day four.',
        ],
        to: 'today',
      },
      {
        title: 'Anchor the log to something you already do',
        body: [
          'Decide when you write: with coffee, or before bed.',
          'A journal with no fixed time is one you do at 1am once a week and then stop.',
        ],
      },
      {
        title: 'Mark your habits and rate the day, every day',
        body: [
          'Press the habit tiles, then set mood, stress and energy. Under a minute.',
          'Skipping the notes is fine; skipping the check-in is what leaves holes in every chart later.',
        ],
        to: 'today',
      },
      {
        title: 'Log one session of whatever you train',
        body: [
          'Cardio for anything timed, Strength for sets and reps.',
          'One session is enough to make the week view mean something.',
        ],
        to: 'fitness',
      },
      {
        title: 'On day seven, run the weekly review',
        body: [
          'Insights: press Start weekly review. Say how the week went, one thing for next week, and one line about what to change.',
          'This is the step that turns a pile of entries into something you have actually read.',
        ],
        to: 'insights',
      },
    ],
  },
  {
    id: 'first-month',
    title: 'Your first month',
    blurb: 'Old tasks decided, the charts that finally have enough data, and a backup you trust.',
    effort: 'twenty minutes at month end',
    steps: [
      {
        title: 'Decide on old tasks, and drop some on purpose',
        body: [
          'Plan, Week: under "Decide on overdue tasks", select tasks.',
          'Press Move to today or Tomorrow, or Drop selected.',
          'Dropping is not failure: a task carried for five weeks was never going to happen, and was costing you attention every time you read past it.',
        ],
        to: 'plan',
      },
      {
        title: 'Look for the empty weeks first',
        body: [
          'Open Insights, then the Habits tab.',
          'The empty weeks are the finding.',
          'Everything else on that tab is detail about the weeks that were not empty.',
        ],
        to: 'insights',
      },
      {
        title: 'Check sleep against mood',
        body: [
          'Open Insights, then the Mood and sleep tab.',
          'Thirty days is roughly where this becomes readable.',
          'Most people are confidently wrong about their own answer, which is the reason to look rather than guess.',
        ],
        to: 'insights',
      },
      {
        title: 'Set the new month up',
        body: [
          'Month: under "About this month", write where you are and your goals, and add a photo.',
          'Two minutes, and it is what makes the month findable a year from now.',
        ],
        to: 'monthly',
      },
      {
        title: 'Save a copy again, and keep the file',
        body: [
          'Settings, Data tab: Save a copy, and Export Markdown if you want it readable in Obsidian or Logseq.',
          'A monthly copy is the entire backup plan, and it is yours to run: no server is holding one.',
        ],
        to: 'settings',
      },
    ],
  },
]
