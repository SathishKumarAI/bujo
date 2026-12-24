# Feature reference

Every feature, where it lives, and how it works. Keep this in sync when adding
features (see `docs/prompts/01-add-feature.md`).

## Bullet legend

| Glyph | Meaning |
|---|---|
| `·` | Task (open) |
| `✕` | Task complete |
| `>` | Task migrated to next month |
| `<` | Task scheduled into the future log |
| `○` | Event |
| `–` | Note |
| `▲` | Memory |
| `!` | Important |
| `~` | Dropped (struck through) |

Click a task's glyph to cycle `open → done → migrated → dropped`.

## Quick-capture grammar

`t` task · `e` event · `n` note · `*`/`!` important · `^` memory · `#tag`.
Signifiers stack: `* t book the campsite #travel`.

## Views

| View | File | Purpose |
|---|---|---|
| Today | `views/Today.tsx` | Daily log, mood/stress/sleep, fast-break, gratitude, daily memory + photo, on-this-day. |
| Monthly | `views/Monthly.tsx` | Calendar with event dots, location, goals, photo of the month. |
| Trackers | `views/Trackers.tsx` | Habit dot-grid (drag-reorder, rename/remove, 30-day %), today focus strip, presets, emoji + weekly-goal, detail drawer (streak/30-90%/best weekday/skip-day), mood·stress·sleep chart + category radar, and a **visualizations row**: 13-week completion heatmap, streak leaderboard, weekday consistency, monthly trend. |
| Fitness | `views/Fitness.tsx` | Cardio/general workout log + edit + repeat-last (form **and** history on the right rail), weekly active-minutes goal ring, 8-week trend, active-day streak, **compact 6-tile at-a-glance metrics** (totals + bests, no scroll), auto-pace, and a **nutrition diary** with an American+Indian **food picker** that auto-sums macros (`lib/foods.ts`) plus a sample-day fill. |
| Strength | `views/Gym.tsx` | Three zones (COD-329). **Act:** the set logger — searchable picker, structured `setRows`, previous-session + live-1RM hints, warm-up ramp, **per-exercise rest** (`lib/rest.ts`, remembered in `settings.restByExercise`, changed by the timer's `+30s`) and a **session time estimate**; a **plate calculator** that follows your top set; the whole column can be put away. **Review:** one bar of seven rows — Week (volume, muscle balance against the 10–20 band), Sessions (**the history the page never had**, grouped set lines, editable, loadable), Strength (PRs, big-three standards, effort trend), Balance (push/pull/legs, recovery, frequency, stalls), Body (weight trend + progress photos), Load (saved routines + the coach's 29), Lookup (muscle map with form-cue and injury-watch guidance, wger DB). The 12-week hypertrophy tracker has its own tab. Units honour the kg/lb toggle. |
| Pull-ups | `views/Pullups.tsx` | Reached from Fitness (Pull-ups is an activity on the select), not a nav entry. Dedicated pull-up reference: the **"Starting From Zero" program tracker** (day-by-day check-off, load-into-session), an **ability/training-set calculator** (max → set, ladder & pyramid), the **ability ladder**, a **workout-format library** (Ladders, Pyramids, EMOMs, Elevators…), and **progression exercises** with why/how form cues. Data in `lib/programs.ts`. |
| Challenges | `views/Challenges.tsx` | Fixed-length discipline challenges — 75 Hard/Soft, 90-day, 30-day, custom; daily rule check-in, progress ring + week-grouped calendar, current streak, strict reset (miss → Day 1), whole-number progress. |
| Focus | `views/Focus.tsx` | Developer work tracker — log coding sessions (time/project/focus/stress/interruptions/tags), weekly hours + streak, 14-day minutes chart, language bars, focus↔stress insight. |
| Stats | `views/Stats.tsx` | Activity heatmap, weekly radar, sleep↔mood scatter, workout bars, task donut, mood calendar, tag cloud. |
| Plan | `views/Plan.tsx` | Overdue-task migration flow, chronically-deferred roll-up, recurring rules (with one-tap suggestions), .ics calendar import. |
| Collections | `views/Collections.tsx` | Future log, birthdays, **Friends/contacts** (manual cards + opt-in GitHub public-profile enrich), and custom free-form collection pages. |
| Goals | `views/Goals.tsx` | **Cross-view roll-up** of every active target — per-habit weekly goals, fitness active-minutes, challenges, training-program days, abstinence streak — as whole-number progress bars; tap a row to jump to its home view. |
| Insights | `views/Insights.tsx` | Streaks, completion %, correlation insights, year-in-review, index, search. |
| Cycle | `views/Cycle.tsx` | *(opt-in)* Neutral temperature/cycle chart + flags. |
| Streak/NoFap | `views/NoFap.tsx` | *(opt-in)* Abstinence streak, milestones, relapse log. |
| Help | `views/Help.tsx` | In-app guide to every feature. |
| Settings | `views/Settings.tsx` | Theme, profile/gender, units, export/import. |

## App shell

- **Auto-hide sidebar**: retired. The sidebar itself was replaced by a top bar
  in v2.0.0 (see "Round two redesign" at the end).
- **Recommendations** live as a **lightbulb + count badge** in the top bar (no
  wasted vertical space); the dropdown lists suggestions with one-tap nav.
- **Sticky top bar** — current view title + subtitle, a contextual date-nav
  (Today/Monthly/Trackers/Cycle), a global **Quick add**, the **⌘K** trigger,
  and an overflow menu (theme · zoom · undo/redo · paper · handwriting · book).
  Replaces the old floating undo/redo + zoom clusters.
- **Unified layout** — every view opts into the `Page` grid (`main` + a wrapping
  `aside`) or a shared max-width, so there are no dead voids and lines stay
  readable. Controls follow one rule: `Switch` for on/off, `Segmented` for enums.
- See `docs/redesign/*.mdx` for the full redesign rationale.

## Smart capture (v3)

- **Completion** — the quick-add field suggests `#tags`, recent entries, and the
  bullet grammar as you type (↑/↓ move · Tab accept · ↵ add). A **live preview**
  shows what will be created (e.g. `* e dentist #health` → an *event*, *important*,
  tagged *health*).
- **Duplicate detection** — a small circular badge appears at the field's
  top-right when you're about to log something you already have (same-day entries,
  or an existing habit); its popover offers *Go to · Add anyway*.
- **Recommendations** — dismissible "smart default" chips above the page suggest
  backups, reminders, weekly goals, or turning a streak into a challenge.

## Motivation & capture

- **Training penalties** (`lib/penalties.ts`, `PenaltyCard`) — skip a habit streak,
  an overdue task, or a challenge day and Today surfaces an **anime-style penalty**
  scaled to the slip (light → legendary, from a 300-drill catalogue). Re-roll or
  dismiss for the day.
- **Voice input** (`lib/speech.ts`, `MicButton`) — dictate entry text via the Web
  Speech API; a mic button on quick-add appends each phrase. No-ops where unsupported.
- **Accent colour** — Settings → Journal feel; overrides `--primary` app-wide.
- **Progress photos** — physique tracking with a first-vs-latest compare (Gym).
- **Mobile** — a thumb-friendly **bottom tab bar** + quick-add FAB on phones
  (`shell/BottomNav.tsx`); the app shell already stacks responsively.
- **Motion** — staggered card entrance + subtle 3D hover-lift / press-dip, all
  gated behind `prefers-reduced-motion` (`.page-enter`, `index.css`).
- **Friends enrichment** — opt-in only: type a GitHub username to pull that
  person's **public** profile via the official API (`lib/enrich.ts`). No scraping,
  no people-search, no third-party calls.

## Power tools

- **Search or add**: `⌘K`, `Ctrl-K` or `n` opens one box. Type a sentence and
  it shows what it will save and where ("ran 5k in 28 minutes", "mood 7",
  "had poha", "call mom Friday"); nothing saves until Save or Enter. A word
  like "push" finds the program day and past sessions instead. Every command
  is still there: go to a view, theme, paper, handwriting, export, demo,
  Quick add with templates, Ask Relay.
- **Undo message**: a check, a new entry, a moved task or a delete shows a
  message with Undo for 10 seconds; Undo restores exactly what was there.
- **Demo data** — Settings → Load demo data, or visit with `?demo=1`, seeds ~30
  days of correlated sample entries, habits, moods, workouts and memories.

## Power tools (continued)

- **Command palette** (`⌘K`), **text size** (Settings, Appearance; the corner menu's zoom moved there), **hover-zoom**,
  **demo data** + `?demo=1` / `?view=` deep links.
- **Pipeline nav**: retired; five sections in a top bar since v2.0.0.
- **Global units**: kg/lb, km/mi, °F/°C, week start (Sun/Mon) — Settings.
- **Carry-forward** yesterday's tasks (Today); **per-habit streaks** (Trackers);
  **urge-surfing** counter (Streak).

## Data & privacy

- **Passcode lock + client-side encryption** (Settings → Data & Cloud) — encrypts
  the journal at rest with AES-GCM (PBKDF2 from your passcode, Web Crypto). A lock
  screen gates the app; the passcode never leaves the device (no recovery — keep a
  JSON export). Off by default.
- Stored only in `localStorage` (`bujo:data`, or `bujo:enc` when encrypted). No
  network, no accounts (core).
- Export JSON (full backup) or Markdown (portable). Import restores a backup.
- **Optional Google Drive sync** (Settings → Cloud sync): store the journal in
  Drive's appDataFolder + reference Drive images/docs. Opt-in, needs your own
  Google OAuth Client ID — see `GOOGLE_DRIVE.md`.
- Uploaded images are downscaled to ≤1024px JPEG before storage.
- Cycle and NoFap tools are off by default; enable in Settings (auto-suggested
  by the profile/gender field).

## Compacting & mobile (appended)

- **Collapsible cards** — the shared `Card` supports `collapsible`/`defaultCollapsed`
  plus optional controlled `open`/`onOpenChange`. Default-collapsed: Training penalty,
  Gym "Today's session" (phones), Stickers, On-this-day, Exercise database; the
  Completion heatmap is collapsible. Keeps the primary action above the fold on phones.
  **The whole header folds it**, not just the caret — the caret stays a real button
  with `aria-expanded`. One caret rotates rather than two glyphs swapping, and bodies
  fade in on open. 42 cards and 30 sections, all through two primitives. Full pattern:
  `docs/design/COLLAPSE-PATTERN.md`.
- **Today's plan** (`TodayPlanCard`) — one daily command-centre on Today: habits
  left · workout status · tasks due · pull-up day, plus a 7-day coverage strip;
  summary-and-link (no duplicate UIs). Replaced the separate coverage card.
- **Penalty difficulty** — Settings → Journal feel sets Beginner (default) /
  Intermediate / Hard; drills scale to a doable level.
- **5-tab bottom nav** (phones) — Today · Plan · Fitness · Nutrition · Trackers,
  no FAB (quick-add lives in the top bar). Top bar hides keyboard-only ⌘K + the
  theme toggle on phones to avoid overflow. iOS-style slide-in nav drawer.
- **Entry-first on phones** — `Page asideFirst` puts the log forms (Fitness,
  Focus) above the charts; charts sink to the bottom on mobile.
- **Plan migration** — top 5 overdue by default with Show all / Show less. The page
  is a content grid whose second column only exists when "Chronically deferred" does;
  **Setup** is an always-open full-width footer, and its Recurring card offers eight
  one-tap rule suggestions instead of an empty text box.
- **Contextual help** — a `?` per view shows that page's blurb (from the view
  registry) with a link to the full guide.

## Tooling (appended)

- **graphify** (`@sentropic/graphify`, per-project devDependency + `.claude`
  skill/hooks) — turns the codebase into a queryable knowledge graph ("memory"
  for AI assistants). Generated `.graphify/` state is gitignored.

## Pickleball & more (appended)

- **Pickleball** (`views/Pickleball.tsx`, `lib/pickleball.ts`) — log sessions
  (singles/doubles, games won/lost, duration, RPE, partner). Record: sessions,
  games, win %, day streak; win-rate trend, win/loss donut, games-per-week; a
  collapsible **physio/trainer play-safe** card (ankle/shoulder/elbow/Achilles
  injury prevention). Stored in `JournalData.pickleball`.
- **Today's habits** (`TodayHabits`) — tick today's scheduled check-habits from
  Today as chips, no need to open Trackers (same store; collapsible).
- **System theme** — Theme menu adds *System*, following the OS light/dark
  preference live (mocha ↔ latte).

## Data model note

Everything is **one source of truth**: the single `JournalData` object in
localStorage (`bujo:data`, or encrypted `bujo:enc`). Every feature — including
Pickleball, Friends, progress photos — is a field on that object, so cloud sync
(own folder / Drive / gist) and JSON export carry all of it automatically; there
is no second database to keep in step.

## Autonomous sprint additions (appended)

- **Pickleball visualizations** — beyond win-rate/W-L/games-per-week: **win % by
  format** (singles vs doubles), **cumulative games** line, a **13-week play
  heatmap**, and a **weekly games goal** (meter on Pickleball + a row in the Goals
  roll-up). Pickleball also feeds Fitness active-minutes, the active-day streak,
  daily coverage, Today's-plan, and the Stats workout-split donut.
- **Streak-at-risk nudge** — Today's-plan warns *before* a ≥3-day habit streak
  breaks (scheduled today, not yet done) and links to Trackers.
- **Today's habits** quick-check — tick today's habits from Today, with a
  **Mark all** one-tap.
- **System theme** — follows the OS light/dark preference live.
- **Personal records** (Insights) — longest streak, best mood day, longest
  workout, best pickleball session, busiest day.

## Reading + account/login (appended 2026-06-18)

- **Reading log** (`reading` view) — three shelves (want / reading / finished)
  with a page-progress bar, 1–5 star ratings, a yearly book goal, and a stats
  strip (reading now, finished this year, pages read, avg rating). Books-read
  also appears in the **Goals** roll-up. Full detail:
  `docs/features/reading-and-login-gate.md`.
- **Real login page** (`account` view) — the top-bar account menu now opens a
  dedicated, branded sign in / sign up screen (Google + email, show/hide
  password, forgot-password, guest), not the buried Settings form.
- **Auth gate** — while signed out on the login page (Supabase configured), the
  app goes full-screen with no sidebar/top bar, so other pages aren't reachable
  until you sign in, start a guest session, or choose "continue on this device".
- **Email validation** (`src/lib/validate.ts`) — format check + "Did you mean
  gmail.com?" typo suggestions before every auth submit (server still confirms
  deliverability via the email link).

## Reading depth + Stats layout (appended 2026-06-18)

- **Reading — read later & learnings:** save online links to read later (a
  checkable list), a per-book review, a book link, and a dated **"what I learned"**
  log you can add to each day you read.
- **Stats — compact & enlargeable:** the mood calendar is compact and sits
  **side by side** with year-in-pixels; tap **⛶** on either to open a large
  click-to-enlarge modal.
- **Pickleball (competitive):** leagues & tournaments tracker (8 formats),
  richer per-game logging (opponent/location/level/points/scoring), and a
  research-backed **75-day 3.5→4.0 plan**. See
  `docs/features/pickleball-competitive.md`.
- **Coach** (Today): proactive "do this next" prompts derived from your data —
  check-in, behind-pace habit, movement goal, pickleball plan. See
  `docs/features/coach-and-card-system.md`.
- **Tracker routine-timeline lens**: a third tracker layout (⏰) grouping habits
  by **time of day** (morning → evening → anytime) as a "run your day" timeline
  with cues, streaks, and a "now" marker. Toggle in the tracker's layout switch
  (grid / activity / routine); set a habit's time of day in its detail panel.
- **First run** (replaced the four-step tour, 2026-12-23): one question, "What
  do you want to keep track of?", then Today with a starter habit to mark.
  The journal stays on this device; Today offers a folder after a week.
- **Fitness charts to the bottom**: calorie trend (cardio) and body-weight /
  training-volume / effort-trend (strength) now `defer` below the logging tools
  and are ⛶-enlargeable.
- **Per-habit daily notes** on the routine lens: tap the 📝 on any habit row to
  jot a note for today (stored in `habitNotes`).
- **Stats layout toggle**: switch the mood-calendar / year-in-pixels pair between
  side-by-side and full-width stacked (persisted) — resize the dashboard to taste.

## Coaching academy (appended 2026-06-20)

- **Coaching tab** (`coaching` view) — a pickleball curriculum, not just tracking:
  a **12-week beginner→4.0 program** (start it to track your week, tap weeks done),
  **today's session** from a weekly split + a 45–60 min template, a **skill ladder**
  (DUPR 2.0→4.5+ with the skills to master in order), a **drill library** grouped
  by skill, and a **mental-game** track (16 mindset principles). Content researched
  from USAP/DUPR/coaching sources → `docs/research/pickleball-coaching-curriculum.md`.
  Data in `src/lib/pickleballAcademy.ts`.

## Cards, charts & Recovery (appended 2026-06-18)

- **Card ⓘ help**: every titled card has an always-visible ⓘ popover ("what is
  this?"); views keep their top-bar `?` help. New optional `Card help` prop.
- **Enlarge like the mood tracker**: every visualization card's ⛶ opens a
  **screen-centred** large modal (portalled to `<body>` to escape transformed
  ancestors) with a scale-up entrance; the ⛶ reveals/brightens on card hover, and
  mood/year cells pop on hover. Charts fill 64vh. One place: `CARD` tokens +
  `ChartCard` in `src/components/ui.tsx`.
- **Recovery tab** (renamed from *Streak*): progress-ring hero, lifetime
  total-clean days, recovery-benefits ladder, trigger patterns, a dated **urge
  log** with addiction quick-pick presets + custom, a **per-addiction bar chart**,
  and a slip-but-continue reframe. See `docs/features/streak-redesign.md`.

## 500-feature backlog (appended 2026-06-22)

A ranked 572-feature backlog lives in [`FEATURE-BACKLOG-500.md`](./FEATURE-BACKLOG-500.md) — auto-generated by a 10-agent fan-out, deduped and scored. The top 10 buildable picks are being implemented; see the worklog.

## Backlog build + typing tracker + perf/UX (appended 2026-06-23)

**~147 new analytics & tracking features** were built from `FEATURE-BACKLOG-500.md`
across the health/journal domains — habit consistency/grades/heatmaps, gym
strength analytics (e1RM, muscle balance, recovery, stalled lifts), pickleball
form/matchup/venue stats, recovery time-reclaimed/portfolio/commitment, reading &
focus analytics, insights (mood impact, weekday splits), per-domain CSV/ICS
exports, and interactive items (count +/- steppers, floor/stretch targets,
custom-goal pace, money-saved counter). Most are read-only over existing data;
detail lives in each view under collapsible **Insights / Deep-analytics** sections.

**Typing practice** (Focus view): log sessions (minutes · WPM · accuracy · source),
a **1-hour weekday goal**, practice streak (weekday-scheduled), best/avg WPM, a WPM
trend chart, and quick links to Monkeytype / keybr / TypingClub / 10FastFingers /
TypeRacer. A "Typing practice" habit preset (60-min timer) is also available in
Trackers.

**Perf & UX:** all non-landing views are lazy-loaded (initial bundle 947KB→642KB);
the four largest views had their analytics cards extracted into components and
grouped under accessible collapsible sections so daily-use controls stay on top.
A `npm run smoke` test boots every view in headless Chrome to catch render breaks.

See `docs/design/UX-CARD-LAYOUT.csv` for the per-card arrangement recommendation.

## Utility shell, Clay, and research-led features (appended 2026-12-13)

- **Clay and Clay Dark** (Settings → Appearance): warm ivory or warm charcoal,
  a borderless sidebar, one clay accent, soft corners. Clay is the default for
  a new journal. The open-book frame and page-turn are retired.
- **Desktop density**: 14px body, 32px sidebar rows, key hints on hover only,
  a 192px sidebar. The phone keeps its sizes.
- **Insights toolbar**: search and "Start review" in one row; momentum tiles first.
- **History timelines** on Fitness, Strength and Home workout: one sticky month
  label per group, a spine that fills as you read.
- **Log receipts**: the Log and Finish buttons show a spinner, then a check;
  nothing when nothing was saved.
- **Drawn habit tick** on desktop rows.
- **Habits every N days**, and **"never miss twice"**: one missed scheduled day
  keeps the streak, two in a row end it (opt-in per habit). Streaks now count
  scheduled days only.
- **Training load** (Fitness → Volume): this week's minutes × effort against
  your four-week normal, with a floor of three scored sessions.
- **Recipes** (Nutrition → Build a recipe from foods): ingredients from the
  library, portions, a preview of one portion; logged and kept as your own food.

## Round two redesign, v2.0.0 (appended 2026-12-22)

v1.0.0 is the app before this; the session record is
`docs/sessions/2026-12-22-round-two-redesign.md`.

- **Cadence theme**: the default for new journals. One color per section
  (Today blue, Plan brown, Body green, Mind purple, Insights and Settings
  grey-green), Figtree, 20px cards with no border, nothing under 13px. Section
  colors work in all eight themes.
- **Navigation**: a top bar (Cadence, five sections, Search or add, Settings)
  replaces the sidebar. Every page starts with a colored header: title, status
  line, the one next action, and the tabs. Phones keep the bottom bar.
- **Body**: tabs Train, Nutrition, Recovery, Cycle. A row of training buttons
  (Hypertrophy, Trainer, Strength, Pull-ups, Home workout, Cardio, Pickleball)
  remembers the last one; Coaching opens from Pickleball. Challenges moved to
  Plan.
- **Controls**: one solid main button per screen in the section color, soft
  second buttons, chips, switches, minus and plus buttons, 44px targets. Delete
  lives inside the opened item, with Undo.
- **Pages**: Today (habit tiles, Next up, check off left and check in right),
  Plan (Week, Month, Goals, Challenges), every training page, Nutrition,
  Recovery, Cycle, the Mind pages, Insights in six tabs, Settings.
- **New flows**: workout mode (one set at a time, rest started for you), sort
  old tasks one at a time, a three-step weekly review, one History page for
  every sport, one Guides page.
- **Settings**: Rest after 11 reps (30 seconds to 3 minutes, default 2).
- **Cycle** (after v2.0.0, #625): log any day as Period, Spotting or No period
  from a calendar beside the editor; estimates drawn and named; a forgotten day
  no longer splits one period into two.

