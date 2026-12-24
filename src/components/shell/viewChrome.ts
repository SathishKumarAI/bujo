export type ViewId =
  | 'today' | 'today-checkin' | 'today-tasks' | 'today-notes' | 'today-trends' | 'monthly' | 'trackers' | 'fitness' | 'nutrition' | 'gym' | 'program' | 'pullups' | 'pickleball' | 'homeworkout' | 'challenges' | 'focus'
  | 'plan' | 'collections' | 'reading' | 'goals' | 'insights' | 'insights-mood' | 'insights-habits' | 'insights-body' | 'insights-tasks' | 'insights-records' | 'cycle' | 'recovery' | 'coaching' | 'mindset' | 'history' | 'guides' | 'help' | 'settings' | 'kitchen-sink'

export interface ViewChrome {
  title: string
  subtitle?: string
  /** Which cursor the top bar's date-nav drives, if any. */
  dateNav?: 'day' | 'month'
  /** Contextual help blurb shown from the top-bar "?" (from the Feature Guide). */
  help?: string
}

export const VIEW_CHROME: Record<ViewId, ViewChrome> = {
  today: { title: 'Today', subtitle: 'Your daily log', dateNav: 'day', help: 'Your daily log. Add tasks/events/notes with the bullet grammar (t/e/n · * important · ^ memory · #tag), rate mood/stress/sleep, and write a gratitude line and a daily memory. The top cards summarise what you covered yesterday and any make-up work left over.' },
  /* Today's tabs (`sections.ts`). One component, `tab` prop (`App.tsx`); the
     day stepper lives in `TodayHeader`, so no `dateNav` here either. */
  'today-checkin': { title: 'Today', subtitle: 'How are you today' },
  'today-tasks': { title: 'Today', subtitle: 'The day’s log and plan' },
  'today-notes': { title: 'Today', subtitle: 'One line and the fast' },
  'today-trends': { title: 'Today', subtitle: 'Habit history, wellbeing and the month grid' },
  monthly: { title: 'Month', subtitle: 'Events show as dots', dateNav: 'month', help: 'A calendar of the month. Events appear as dots; a ribbon shows each day’s habit completion and mood tints the cell. Tap any day to open it. Below: this month’s location, goals, and photo.' },
  trackers: { title: 'Trackers', subtitle: 'Tap a cell to mark the day', dateNav: 'month', help: 'A habit dot-grid · tap a cell to mark a day (count habits increment toward a target). Drag the grip to reorder, open a habit for its streak/consistency detail. Below are charts: completion heatmap, streak board, weekday consistency, monthly trend.' },
  fitness: { title: 'Cardio', subtitle: 'Log a session, see the week', help: 'Record today’s session and see whether the week is on track. The mode toggle filters everything: cardio asks for duration and distance, sport asks for how long you played, and the sentence, the facts and the record all follow it. Anything with a logger of its own is logged there instead — Strength, Pull-ups, Home workout and Pickleball are their own Body tabs. The record is one bar: Volume (eight weeks, cadence, the calendar), Sessions, Bests and Mix.' },
  nutrition: { title: 'Nutrition', subtitle: 'Calories, macros & the day’s ratio', help: 'Log what you ate — pick from a food library (American + Indian staples) or set calories and macros directly. The macro bar shows the day’s protein/carb/fat ratio against a target ratio, which totals alone cannot tell you.' },
  gym: { title: 'Strength', subtitle: 'Log a session, then read the week', help: 'Log a lifting session set by set — exercise, weight, reps, RPE, set type — with previous-set and 1RM hints, a rest timer that knows each exercise\u2019s rest, and a plate calculator that follows your top set. The logger can be put away, and the record is one bar: Week (volume, sets per muscle), Sessions (every session, correctable), Strength (records and standards), Balance (push/pull/legs, recovery, stalls), Body (weight and photos), Load (your routines and the coach\u2019s 29) and Lookup (the muscle map and wger\u2019s library). The 12-week hypertrophy block has its own tab \u2014 see Program.' },
  program: { title: 'Program', subtitle: '3 phases × 4 weeks · 6 days/week', help: 'A twelve-week push/pull/legs programme to build muscle, run in three four-week phases. Pick the phase and the day, check exercises off as you go (partial days are fine), and type what you actually managed against each target — the tracker keeps both. "Load into session" hands the day\'s lifts to Strength\'s logger so you do not retype them. Progress is shared with the day count on Goals.' },
  pullups: { title: 'Pull-ups', subtitle: 'Log a session, and the manual behind it', help: 'A Body tab. Your max sets your training set, ladder and pyramid; the recorder turns "three ladders to four" into the sets it stores, as a normal workout the rest of the app can read. Below: history, a twenty-six-week rep calendar, and the training manual — form, principles, the ability ladder, fourteen workout formats, nine progressions with demos, and equipment.' },
  pickleball: { title: 'Pickleball', subtitle: 'Games, win-rate & play-safe tips', help: 'Log pickleball sessions (singles/doubles, games won/lost, duration, RPE). See your record · sessions, games, win %, day streak · plus a win-rate trend, win/loss split, games-per-week, and physio/trainer injury-prevention notes.' },
  homeworkout: { title: 'Home workout', subtitle: 'Bodyweight exercises · demos · log', help: 'A no-equipment home workout hub. Browse a curated bodyweight library · each exercise has a target muscle, how-to cues, a professional YouTube demo, and a YouTube search fallback. Build a session, log reps/sets/time, and save it as a Home workout that feeds your Fitness totals and history.' },
  challenges: { title: 'Challenges', subtitle: '75 Hard, 90-day & custom challenges', help: 'Fixed-length disciplines (75 Hard/Soft, 90-day, custom). Check in against each day’s rules; a progress ring and week calendar track you. Strict mode resets to Day 1 on a miss.' },
  focus: { title: 'Focus', subtitle: 'Coding time · flow · stress', help: 'A developer work tracker. Log coding sessions (time, project, flow, stress, interruptions, languages) and see weekly hours, a streak, a minutes chart, cumulative hours, language bars, and a focus↔stress insight.' },
  plan: { title: 'Week', subtitle: 'Recurring tasks & routines', help: 'The migration workhorse: clear overdue open tasks (sort by date/priority, star the important ones, move or drop them). Define recurring daily/weekly tasks, and import .ics calendar events onto your Monthly.' },
  collections: { title: 'Collections', subtitle: 'Future log & lists', help: 'Free-form pages and lists: the Future Log (everything dated ahead), Friends/contacts (manual + opt-in GitHub enrich), Birthdays, and custom collection pages using the same bullets.' },
  reading: { title: 'Reading', subtitle: 'Want · reading · finished', help: 'Your reading log as three shelves · want-to-read, currently-reading (with a page-progress bar), and finished (with a 1–5 star rating). Set a yearly book goal; pages read and books finished this year roll up into Insights and Goals.' },
  goals: { title: 'Goals', subtitle: 'Every active target in one place', help: 'A cross-view rollup of every active target · habit weekly goals, fitness minutes, challenges, training-program days, and your streak · as progress bars. Tap a row to jump to its home view.' },
  insights: { title: 'Insights', subtitle: 'What your data says this week', help: 'What your data means, in plain words. Overview leads with three findings, then journal entries each week, this week and one thing to do next. The other tabs hold the charts by subject: Mood and sleep, Habits, Training, Tasks and Records. Start weekly review walks you through migrate, review and reflect.' },
  /* Insights' six categories are tabs (round two redesign), one view id each so
     a tab is a `?view=` address like every other tab. One component renders
     all six (`views/Insights.tsx`, `tab` prop, wired in `App.tsx`). */
  'insights-mood': { title: 'Insights', subtitle: 'How you have felt, and what moves it' },
  'insights-habits': { title: 'Insights', subtitle: 'Whether the streak is holding' },
  'insights-body': { title: 'Insights', subtitle: 'How much you trained, and on what' },
  'insights-tasks': { title: 'Insights', subtitle: 'Where your tasks end up' },
  'insights-records': { title: 'Insights', subtitle: 'Lifetime totals, pace and badges' },
  /* NO `dateNav`. Cycle carries its own month stepper inside zone 1's block,
     beside the cycle day it changes — reported as "it shows a calendar like
     October on the top bar; move it down or give it some space into the day-1
     box". Two steppers for one cursor would be the page saying the same thing
     twice, so the header's is the one that goes. Every other month view keeps
     it. */
  cycle: { title: 'Cycle', subtitle: 'Temperature & phase', help: 'An opt-in, private basal-temperature and cycle chart with free-form flags. Honours your °F/°C unit. Nothing is shared or predicted · just a calm record.' },
  recovery: { title: 'Recovery', subtitle: 'Streak, urges & resilience', help: 'An opt-in abstinence streak: current streak, personal best, milestones, an urge-surfing counter, and a judgement-free relapse log. Stays entirely on your device.' },
  mindset: { title: 'Mindset', subtitle: 'Train your thinking style', help: 'A toolkit for your mental game and thinking style, app-wide (not just sport). Browse principles across focus, resilience, growth, composure, confidence, discipline and connection; pick a few to actively work on and jot how you’ll apply each. Build the habit of thinking well.' },
  coaching: { title: 'Coaching', subtitle: 'Pickleball academy · beginner to pro', help: 'A full pickleball coaching curriculum, not just tracking: a 12-week beginner→4.0 program with a day-by-day practice schedule, a skill ladder (2.0→4.5+), a drill library by skill, and a mental-game track to build the right mindset. Start the program to track your week.' },
  /* Round two redesign 8.6: one history for every sport, one shelf for every
     guide. Body pages reached from the training row (`TrainRow`), the phone's
     Body strip and "Help with this page", not header tabs (`sections.ts`). */
  history: { title: 'Training history', subtitle: 'Every sport in one list', help: 'Every training session you logged, from every page, newest first: strength, cardio, pull-ups, home workouts and pickleball. Pick a kind and a window. Open a row to correct it with the same editor its own page uses.' },
  guides: { title: 'Guides', subtitle: 'Everything to read, in one place', help: 'Every guide and library in the app on one shelf: the pull-up manual, the home workout movements, the pickleball academy, the exercise lookup, the cycle manual, recovery techniques and the mindset library. Search them, and open one where it lives.' },
  help: { title: 'Help', subtitle: 'Guide & bullet legend', help: 'The in-app guide to every feature, written in plain language · a lighter companion to the full Feature Guide in the docs.' },
  'kitchen-sink': { title: 'Kitchen sink', subtitle: 'Every primitive, variant and state', help: 'A design-system review page: the type scale, foreground tiers, surfaces, every button variant and size, inputs, data displays and container tiers, all on one screen. Not linked from the nav — reach it with ?view=kitchen-sink.' },
  settings: { title: 'Settings', subtitle: 'Changes save as you make them', help: 'One place for everything about this journal rather than about a page. Account · sign in with Google, your local name, what the app tracks about you, units. Sync & privacy · the end-to-end encrypted passphrase, the passcode lock, and what is never uploaded. Appearance · theme, paper, handwriting, accent. Data · the storage meter, every export, and erase. The separate Account page was retired into the first tab — see docs/engineering/AUTH.md.' },
}
