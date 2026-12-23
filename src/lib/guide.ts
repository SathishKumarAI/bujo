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
 * - `why`, `how` and `helps` are the three things nothing else in the app
 *   records, and are therefore the only prose this file owns. The page's
 *   "How this helps" panel (`shell/PageHelp.tsx`) draws all three.
 *
 * `guide.test.ts` asserts the cover both ways — an entry for every navigable
 * view, and no entry for a view that no longer exists. That test is the point:
 * a guide that silently stops covering a page is worse than no guide, because
 * it still reads as complete.
 */

export interface GuideEntry {
  /** What the page is for. One plain sentence. */
  why: string
  /** Two to four steps, each something you can do now, in the words on the screen. */
  how: string[]
  /** One to three points: what the person GETS ("You see which habits slip"), not what the page does. */
  helps: string[]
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
 * button is renamed, the step that names it is wrong: grep the old words here.
 */
export const ENTRIES: Partial<Record<ViewId, GuideEntry>> = {
  today: {
    why: 'This is where you mark your habits and say how the day went, so every other page has something to show you.',
    how: [
      'Press a habit tile when you have done it. Press it again to undo.',
      'Under "How are you?", set mood, stress and energy, then press Save check-in.',
      'Use Tasks (Log on a phone) for the day’s list, and Notes for one line about the day.',
      'To add a task or a note from any page, use "Search or add" in the top bar.',
    ],
    helps: [
      'You see at a glance which habits are done and which are still to go.',
      'A few presses a day are enough for Insights to show what lifts or lowers your mood.',
      'The Trends tab shows how steady each habit has been this month.',
    ],
    keywords: ['log', 'capture', 'diary', 'entry', 'bullet', 'rapid logging', 'gratitude', 'memory', 'habits', 'dot grid', 'streak', 'consistency', 'tracking', 'trackers', 'water', 'stimulants', 'check-in', 'mood'],
  },
  plan: {
    why: 'Old tasks pile up and hide the ones that matter, so this page asks you to decide on each one.',
    how: [
      'Look at the week. Each day lists what is still open on it.',
      'Under "Decide on overdue tasks", select tasks, then press Move to today, Tomorrow or Drop selected.',
      'Under Repeats, add a task that comes back every day or every week.',
      'Press "Add repeat or import calendar" to bring in a calendar file.',
    ],
    helps: [
      'Your list stays short, so you can trust what is on it.',
      'Dropping a task you will not do is a decision, not a failure.',
    ],
    keywords: ['migration', 'migrated', 'task migrated', 'overdue', 'recurring', 'routine', 'ics', 'calendar import', 'weekly', 'moved to next month'],
  },
  monthly: {
    why: 'One look at the month shows which weeks went well and which did not.',
    how: [
      'Each day in the calendar shows its mood and how many entries it has.',
      'Press a day to see what happened, then press "Open this day" to go to it.',
      'Under "About this month", write where you are and your goals, and add a photo.',
    ],
    helps: [
      'You notice a bad stretch early, before it becomes a habit.',
      'A photo and a place make the month easy to remember a year from now.',
    ],
    keywords: ['calendar', 'month', 'spread', 'location', 'travel', 'photo'],
  },
  goals: {
    why: 'Every target you set on other pages is collected here, in one list.',
    how: [
      'Read "Do more this week" and "Keep under this week" to see where each target stands.',
      'Read "Longer goals" for challenges, books and your best streak.',
      'Press Add goal to set a new target.',
    ],
    helps: [
      'You see which targets are on pace before the week is over.',
      'A limit kept at zero, such as no sugar, counts as a good result.',
    ],
    keywords: ['targets', 'progress', 'rollup', 'overview'],
  },
  fitness: {
    why: 'Here you log walks, runs and other sessions, and see if the week is on track.',
    how: [
      'Under "Log a session", pick the activity, type the minutes and miles, then press Save session.',
      'Press "Repeat last session" to log the same thing again in one press.',
      'Read "This week" to see your minutes against the target.',
    ],
    helps: [
      'You know if you have moved enough this week without counting in your head.',
      '"What you do" shows which activities take most of your time.',
    ],
    keywords: ['workout', 'exercise', 'cardio', 'run', 'walk', 'training', 'session', 'rpe'],
  },
  gym: {
    why: 'A lift means most next to what you lifted last time, and this page keeps that record for you.',
    how: [
      'Press Start workout, or pick an exercise under "Log a set".',
      'Type the pounds and the reps, then press Save set. Press Finish session at the end.',
      'Use the Plate calculator to see which plates go on the bar.',
    ],
    helps: [
      '"Where you stand" shows your sets this week, the lifts that stalled and your records.',
      'The weekly chart shows if the weight you lift goes up over time.',
    ],
    keywords: ['strength', 'lifting', 'sets', 'reps', 'plate calculator', '1rm', 'personal record', 'pr', 'muscle map'],
  },
  program: {
    why: 'A twelve-week plan tells you what to lift on each day, so you do not have to decide.',
    how: [
      'Pick the day at the top. Its exercises show under "Today’s exercises".',
      'Press a set number when you finish that set, and press "Note what you did" to write the weight.',
      'Press Watch form to see how an exercise is done.',
      'Press Mark all done when the whole day is finished.',
    ],
    helps: [
      'You can stop and start again, and the plan keeps your place.',
      'Rest times and the walk after each workout are written on the page.',
    ],
    keywords: ['hypertrophy', 'build muscle', '12 week', 'ppl', 'push pull legs', 'block', 'phase'],
  },
  pickleball: {
    why: 'A game of pickleball is more than minutes, so this page keeps the games you won and lost.',
    how: [
      'Under "Log a session", pick Doubles or Singles, type games won, games lost and minutes, then press Save session.',
      'Press "Add partner, place or notes" to say who you played with and where.',
      'Try Today’s drill, then press Drilled.',
    ],
    helps: [
      'The line at the top shows the share of games you won.',
      'Recent sessions show who you played and how each one went.',
    ],
    keywords: ['sport', 'match', 'games', 'win rate', 'doubles', 'singles', 'partner'],
  },
  pullups: {
    why: 'A six-week plan takes you from your first pull-up to more, one day at a time.',
    how: [
      'Pick the day at the top and do the exercises under "Today’s exercises".',
      'Press a set number when you finish that set. For a free session, press Log a session.',
      'Press Open guides for form, methods and the next steps.',
    ],
    helps: [
      'Your training set comes from your best effort, so each day is the right size for you.',
      '"Last session" shows your reps and your week against the goal.',
    ],
    keywords: ['pull up', 'chin up', 'bodyweight', 'ladder', 'pyramid', 'emom', 'progression'],
  },
  coaching: {
    why: 'A twelve-week plan tells you what to practise on each day, not only what you played.',
    how: [
      'Read "Today’s focus" for what to practise today.',
      'Press "Start the 60-minute session" for a full plan of the session.',
      'Open a week in the 12-week plan, do its drills, then press Drilled.',
      'Use the Library to look up a shot, a drill or a warm-up.',
    ],
    helps: [
      'You know what to work on next, so practice is not random.',
      'The skill ladder shows the level you are at and the next one up.',
    ],
    keywords: ['academy', 'drills', 'curriculum', 'skill ladder', 'mental game', 'pickleball coaching'],
  },
  nutrition: {
    why: 'Writing down what you eat shows if the day was on target, not only how much you ate.',
    how: [
      'Search for a food, or press a food under "Your usual" to add one serving.',
      'Under "What you ate", press minus or plus to change the servings.',
      'Press "Add your own food, recipe or totals" for a food that is not on the list.',
    ],
    helps: [
      '"Left today" shows how many calories you have left.',
      'You see if you ate enough protein and stayed under the carb and fat limits.',
    ],
    keywords: ['food', 'macros', 'calories', 'protein', 'carbs', 'fat', 'diet', 'eating', 'meal'],
  },
  challenges: {
    why: 'A challenge has fixed rules for a fixed number of days, and this page counts each day for you.',
    how: [
      'Under Today, press each rule when you have done it.',
      'Press "What was it?" to note what you did for that rule.',
      'Read "All 75 days": filled is done, outlined is missed, grey is still to come.',
      'Press a day under "Open a day" to see or correct it.',
    ],
    helps: [
      'You see how many days are done and how many are left.',
      'Missed days stay in view, so you always know where you stand.',
    ],
    keywords: ['75 hard', '90 day', 'discipline', 'streak', 'challenge'],
  },
  recovery: {
    why: 'A streak counter is only useful if you can also write down the hard moments, with no judgement.',
    how: [
      'Under "Log a moment", press "I held" or "It was hard, I gave in".',
      'Pick what helped and what it was, then press Save.',
      'Press "Breathe now" when an urge comes.',
    ],
    helps: [
      'The ring shows your days clean beside your best streak.',
      '"What works for you" shows which kind of help works most often.',
      'Everything on this page stays on this device.',
    ],
    keywords: ['recovery', 'abstinence', 'nofap', 'urges', 'relapse', 'milestones', 'halt', 'halt check', 'slip', 'log a slip', 'tap to log a slip', 'i had some'],
  },
  cycle: {
    why: 'A waking temperature taken each day shows the shape of your cycle, if few days are missing.',
    how: [
      'Under "Log today", type your waking temperature.',
      'Pick Period, Spotting or No period, and any other signs.',
      'Press a day under "Pick a day" to see or change it. Every answer saves as you go.',
    ],
    helps: [
      '"Where you are" shows your phase and about when the next period is due.',
      'Nothing is shared, and every date it gives is marked as an estimate.',
    ],
    keywords: ['period', 'fertility', 'temperature', 'bbt', 'phase', 'menstrual'],
  },
  mindset: {
    why: 'How you talk to yourself after a bad day can be trained, one idea at a time.',
    how: [
      'Read today’s principle at the top and the task under "Try today".',
      'Press Mark practiced when you have done it.',
      'Keep up to three principles in focus. Press Swap to change one.',
    ],
    helps: [
      'One small task a day is easier to keep than a long list.',
      '"Where you practice" shows which ideas you have used most.',
    ],
    keywords: ['mental', 'psychology', 'resilience', 'discipline', 'composure', 'thinking'],
  },
  reading: {
    why: 'Seeing the page you are on, and how far is left, helps you finish books.',
    how: [
      'Press Add book to put a book on your shelf.',
      'Under "Now reading", type the page you are on, then press Update page.',
      'Write what you learned under Learnings, and keep articles under "Read later".',
    ],
    helps: [
      'You see the day you will finish the book at your current pace.',
      'The year box shows books finished and pages read against your goal.',
    ],
    keywords: ['books', 'shelf', 'pages', 'rating', 'library'],
  },
  collections: {
    why: 'Not everything has a date, so lists, people and tags live on this page.',
    how: [
      'Press New collection to start a list, for example books to read or things to pack.',
      'Open "People and birthdays" to keep birthdays in one place, and press Add a person.',
      'Read "Coming up" for everything dated after today.',
    ],
    helps: [
      'Lists and birthdays are easy to find, not lost between daily entries.',
      'Items without a date wait in the Inbox until you deal with them.',
    ],
    keywords: ['future log', 'lists', 'birthdays', 'friends', 'contacts', 'custom pages', 'tags'],
  },
  focus: {
    why: 'Deep work does not show on a habit tile, so this page records how long and how well you worked.',
    how: [
      'Pick a block length under Work timer, then press Start.',
      'A finished block logs itself. For work done without the timer, press "Log a past session".',
    ],
    helps: [
      '"What works for you" shows the block length and the day when you focus best.',
      'You see your hours this week next to a usual week.',
    ],
    keywords: ['deep work', 'coding', 'flow', 'pomodoro', 'interruptions', 'developer', 'work', 'timer'],
  },
  insights: {
    why: 'This page reads your journal back to you and shows what goes with what.',
    how: [
      'Start on Overview. Read the findings, then press "See the days" to check one.',
      'Use the tabs for charts by subject: Mood and sleep, Habits, Training, Tasks and Records.',
      'Press "Start weekly review" once a week to look back and pick one thing for next week.',
    ],
    helps: [
      'You learn what goes with a better mood, for example more sleep.',
      '"Do next" gives you one small thing to do today.',
      'Each finding says "goes with", never "causes", so it does not claim more than it knows.',
    ],
    keywords: ['findings', 'overview', 'streaks', 'weekly review', 'correlation', 'charts', 'analytics', 'heatmap', 'scatter', 'radar', 'year in pixels', 'stats', 'index', 'reflection'],
  },
  homeworkout: {
    why: 'No equipment is the most common reason to skip a workout, and this page needs none.',
    how: [
      'Under "Choose a routine", pick one, for example Full body. You can edit every exercise.',
      'Do the exercises under "Today’s session" and press each set when it is done.',
      'Press Open guides to see how each movement is done.',
    ],
    helps: [
      '"Ready to progress" tells you when a movement is easy and what to try next.',
      'Every session counts toward your week, like any other workout.',
    ],
    keywords: ['bodyweight', 'no equipment', 'home', 'calisthenics', 'demos'],
  },
  history: {
    why: 'Every session from every sport is in one list, so you can see what you did last week.',
    how: [
      'Under Show, pick a kind, or leave All training to see every sport.',
      'Under When, pick how far back to look.',
      'Press a session to see it or to correct it.',
    ],
    helps: [
      '"Ask your data" answers questions such as "Am I training enough?"',
      'A correction made here is the same correction on the page where you logged it.',
    ],
    keywords: ['past', 'sessions', 'log', 'record', 'edit', 'correct', 'workouts'],
  },
  guides: {
    why: 'Every manual in the app is on one shelf, so you do not need to know which page holds it.',
    how: [
      'Type one word in Search, for example dink or dead hang.',
      'Press a guide to open it where it lives, at the right chapter.',
    ],
    helps: [
      'You find how to do a movement or a shot in a few seconds.',
      'From any page, "Open the full guide" brings you here with that page first.',
    ],
    keywords: ['manual', 'library', 'reference', 'how to', 'form', 'drills', 'movements', 'help'],
  },
  settings: {
    why: 'Everything about the journal itself: your name, how it looks, where it is kept and how to save a copy.',
    how: [
      'Account: set your name, your units and what to track.',
      'Appearance: choose a theme and a text size.',
      'Data: press Save a copy. Restore from a copy brings a saved file back.',
      'Sync and privacy: send the journal to your other devices, or lock it with a passcode.',
    ],
    helps: [
      'A saved copy is the only way to get your journal back if this browser is cleared.',
      'You can turn Cycle and the abstinence journal on or off here.',
    ],
    // The trailing eight came from the retired `account` entry. Kept rather
    // than dropped: they are what someone types when they cannot find sign-in,
    // and the page they used to resolve to no longer exists (COD-297).
    keywords: ['export', 'import', 'backup', 'save a copy', 'restore', 'theme', 'dark mode', 'units', 'privacy', 'passcode', 'demo data', 'reminders', 'login', 'sign in', 'sign out', 'account', 'google', 'passphrase', 'devices', 'profile',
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
  helps: string[]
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
      how: entry.how,
      helps: entry.helps,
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
      c.title, c.navLabel, c.subtitle ?? '', c.what, c.why, c.how.join(' '), c.helps.join(' '), c.groupLabel,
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
