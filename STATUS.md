# STATUS

## Self-host local login (branch `feat/selfhost-local-login`, not merged)

**Stopped:** 2026-12-24. The Docker stack has a local email and password login
(`supabase/gotrue`, one user, no Google). Setup per OS: `docs/hosting/self-host-local-login.md`.
Record: `docs/sessions/2026-12-24-cadence-tasks-and-cycle.md`.

**Next action:** the owner allows the image pulls, then runs the live test:
`node scripts/selfhost-secrets.mjs`, mkcert, `docker compose up -d --build`,
`node scripts/selfhost-create-user.mjs`, sign in under Settings. Run live on 2026-12-24: sign-in, sync, the row rules and the 429 all pass (`docs/hosting/self-host-local-login.md`, "Measured").
Untested by design: `read_only` on `auth` and `api-proxy`, the nginx config syntax,
the SQL in `docker/02-security.sql` and `docker/03-auth.sh`, the gotrue migrations on this database.

**Also true now:** #709 is merged. The app runs on Cloudflare at
<https://bujo.sathishkumar786-ml.workers.dev> (static only; `npm run deploy:cf`;
`docs/hosting/cloudflare.md`). `/api/*` does not run there, and Supabase sign-in there needs the
owner to add the URL to the redirect allow-list. #437 was closed as superseded; main holds every other branch.

**Traps:**
- gotrue needs a role named `postgres`; `docker/03-auth.sh` creates an empty one.
- Two sync paths write the self-host `journals` table (`lib/serverSync.ts` and the account path).
- `docker/*.sql` and `03-auth.sh` run only on an empty volume. An old stack needs the manual steps in the doc.
- The Tauri CSP still names `https://localhost:8443`, not `https://127.0.0.1:8443`.
- No change-password or reset step exists yet.

## Before the self-host login

**Stopped:** 2026-12-24. Every task in the Cadence task list (Tasks 1 to 14) and
every part of the Cycle brief (Parts 1 to 5) is merged, #670 to #702, and device
encryption (DATA-1, DATA-2, DATA-6) is #703. After it: #704 (chart labels),
#705 (other tabs after a passcode change), #706 (Cycle "Later" items 4 to 6) and
#707, the Cycle brief audit (every line measured, five fixes; `docs/pages/cycle.md`).
COD-722: `eslint .` is clean, no warnings.
Record: `docs/sessions/2026-12-24-cadence-tasks-and-cycle.md`.

**Next action:** none queued. Read the owner decisions below first.

**Owner decisions open:**
- Cycle: a medical review of the copy; Q13 in `docs/QUESTIONS.md` (which
  "Cycle details" panels to keep); 200% zoom needs a scroll to the bleeding
  answers (COD-721); "six cycles" read as six full cycles plus the running one.
- Phones: the Cycle calendar; Today step 3 ("press the arrows").
- Task 13: approve draft lines in `docs/exercise-drafts.md`.
- Run `supabase/migrations/2026-12-23-update-policy-pins-id.sql`; set the
  self-host `POSTGRES_PASSWORD` and `AUTHENTICATOR_PASSWORD`; Q6.

**Traps:**
- Photos and tokens open only with the data key in `bujo:dk`. Lose that key and
  sealed photos are gone. Never clear it outside Remove passcode or Erase.
- The main checkout has untracked copies of the handoff docs (`docs/handoff/`
  and the old top-level briefs). They block `git pull` there; the owner removes them.

## Before 2026-12-24

**Stopped:** 2026-12-23. The redesign is complete through the owner's
sub-screen review (handoff v2, `docs/handoff/SUB-SCREEN-BRIEF.md`, every step done)
and a color, type and motion audit (`docs/redesign/design-audit.md`).
Versions: **v1.0.0** is the app before the redesign, **v2.0.0** the redesign
(#608 to #624). Merged since v2.0.0, all CI green: #625 to #644. Record:
`docs/sessions/2026-12-22-round-two-redesign.md`.

Since then, all merged: #646 (dark themes: a selected tile is the deep
section color with white text, not the light button tint), #647 (COD-707:
spacing on the 4px grid, motion on the tokens, design rule 8), #648 (Today
header one row at 85px, History panel 480px, fg-3 at 4.5 in all 8 themes,
one name per urge, the phone walk opens History's sheets), #649 (Today as
Day, Tasks, Notes and Trends tabs; each fits one desktop screen).

Then #651 (a phone's Today is Habits, Check-in, Log and Notes, one screen
each) and the backup ask moved into Today's header as a Next up suggestion
("Not now" snoozes it a week), so it adds no height; the classic layout keeps
its row.

Then #654 and #655 (live health import: Oura, Garmin and Google Health on
one base; no keys yet, owner adds them in Vercel; Google waits on Q6), and
the handoff v3 Insights review (`docs/handoff/cadence-redesign_v3.zip`, section
"Insights pages"): Records, Habits, Training and Tasks each open on At a
glance tiles, one section color, words for care, no future month in Browse
by month, habit mood split into habits you do and limits you keep. Today's
Trends tab got the same rules: At a glance tiles in place of the stat bar,
the mood, stress and sleep chart in one color (averages only), and the
category radar as a ranked list where a limit counts days kept under.

Then the Day ink prompt (`docs/handoff/CADENCE-PROMPT.md`, 2026-12-23): the Cadence
theme is white with one ink per weekday (`styles/cadence-day-ink.css`,
`lib/dayInk.ts`, `<html data-day>`: the viewed day on Today, the clock
elsewhere). Item 1 done: a limit earns its stamp once its day is over and
kept, and the counter counts it then (stamps equal the count). Items 2 to 8
are next, one at a time.

Cadence update, Task 7 (branch `feat/forgive-a-missed-day`): a missed day's
tile on Today shows "Skip this day", then "Undo skip". A skipped day is not
due: it is out of "N of M done", the streak, and both consistency figures,
and it draws no stamp (`habitSkippedOn`, `lib/stats.ts`). A done day wins
over a skip. Never miss twice is on for new habits, with a one-time offer
for old ones (`GraceOffer.tsx`). Make-up work is off for new journals only.

**Open:**
- Insights Habits: the old all-logging activity heatmap is gone (the new
  grid counts habits only, per the brief). Training minutes now count
  pickleball too. Both are agent decisions the owner has not seen.
- Today's Trends month grid still draws each habit in its own color; it is
  the place you mark days, so it was left as is.
- `?view=day&tab=tasks` (old alias) does not open Tasks; onboarding's
  "Capture in Today" opens Day.
- Today's tabs were measured on the demo journal only: a running fast, a
  long Next up title or a long log will be taller.

Traps from this session:
- Several agents and gates at once slow vitest 2x: whole-page tests timed
  out while passing alone. Run browser gates once on the combined tree
  (owner's choice), not per branch; the workout tests now allow 20s.
- A global `:where(...):focus-visible` rule is unlayered, so it beats any
  Tailwind focus utility: change the rule, not the call site.
- Agents in `.claude/worktrees/` run about half the suite: vitest excludes
  that path. Run the full gates from the main checkout before merging.
- Gate desktop chrome on CSS `md`, never `useDevice()`: a touch tablet at
  768 to 1023px is "mobile" there while `PhoneTopBar` is `md:hidden`.
- `PageHeaderSlot` portals only from 48rem up; below it draws inline.
- 127.0.0.1:5199 held orphaned listeners (PID 0) after a stop; this
  session's dev server ran on 5299.
- Merging a stack: record each branch's tip BEFORE rebasing it; the next
  branch's old base is that tip, not the moved one.

**Stopped:** 2026-12-22, phase 1 of the cadence redesign handoff
(`docs/handoff/cadence-redesign.zip`, untracked, 12 MB; its `START-HERE.md` is the
brief). Change 2, wrong messages: #605, merged. Change 1, Undo message and
backup card: #606. Change 3, Search or add: #607, stacked on #606.
**Next:** merge #606, retarget #607 to `main`, merge it. Then phase 2, the
full redesign, only when the owner says so (the handoff says to wait).
Traps from this session:
- `npm run verify` fails locally on ESLint while the untracked
  `bujo-wt-port/` copy exists (a second tsconfig root). Ignore it with
  `--ignore-pattern "bujo-wt-port/**"` or move the folder; it is not in git.
- `a11y` and `clipped` cannot run here: Playwright's Chromium is not
  installed (`npx playwright install chromium`, a large download). CI runs
  both on every PR.
- Chrome would not shrink below 1552px for a 390px check; a same-origin
  iframe at 390x844 gives the app a real phone viewport.
Filed: COD-692 (`dayCompletion` counts a logged avoid habit as done),
COD-695 (no change-to-file README in `src/components`, `src/lib`,
`src/views`, `src`).

Before it, 2026-12-13, after #602 (rail 192px) and #603 (Clay and Clay
Dark, the Claude-app look; Clay is the default for new journals). Gates on
the final commit: verify 2533 tests, design, contrast 7 themes, clipped
clean, a11y 0 serious (full run plus a Clay and Clay Dark rescan after the
Clay Dark contrast fix). **Next:** deploy when the owner says so (production
is the #586 build). Parked: the page title font, Coaching sticky labels,
recipe editing, the phone in the new style. Start here:
`docs/sessions/2026-12-13-utility-clay-research.md`.

Earlier, 2026-12-13, after COD-666 (`feat/recipes`): recipes built
from library foods, saved as a custom food of one portion. Every gap from
the 2026-12-13 web research with evidence behind it is now built. Before
it, COD-665: a Training
load card on Fitness (this week against your four-week normal, minutes x
effort). Before it, COD-664: habits
can repeat every N days (`habit.everyDays`), and every due-day decision in
the app goes through `isScheduledOn` (eight inline copies removed). Before
it, COD-663: `habitStreak` now counts scheduled days
(a Mon/Wed/Fri habit done all three read 1, now 3) and habits gain an opt-in
"Never miss twice" (`habit.grace`, toggle in HabitEditor). Next, from two web-research
reports (2026-12-13): nothing left with evidence. Not taken, reasons in
`docs/WORKLOG.md`: micronutrients, a readiness score, anything needing a
server.

Before that, COD-662 (`feat/log-receipts`): the stateful
button on Strength's Finish session and Home workout's Log workout; every
record-saving primary that stays on screen after the save now shows its
receipt (the editors and the weekly review close on save, which is theirs;
Nutrition adds per row, Cycle saves per field, Recovery's Held and Gave in
are a styled pair).
Before it, COD-661 (`feat/history-timelines`): the
timeline on the Gym and Home workout histories too, with the month
grouping in `lib/timeline.ts` and `src/components/ui/README.md` as the
change-to-file table for the new blocks. Owner's standing ask: use the new
blocks on every page that fits and keep the code modular. Census of 20
desktop pages (`scripts/.tmp/census.mjs`, not committed) counted five act
zones with many paragraphs (Help 11, Coaching 10, Home workout 7, Pull-ups
6, Focus 6); read, they are field hints and card subtitles under real
forms, not blurbs around one control, so the Insights toolbar has no more
adopters. The new blocks are on every page they fit. Nothing queued. Before it, COD-659: the
timeline (`ui/timeline.tsx`, scroll fill lazy in `timeline-impl.tsx`) on
the Fitness session history.
Before it, COD-658: the Stateful Log button on ActivityForm, Pull-ups,
Pickleball and Focus. Q12 is closed (see `docs/QUESTIONS.md`). **Next:**
nothing queued from the owner. Production is still the #586 build; deploy
needs the owner's word.
`npm i` wipes the no-save playwright; reinstall `playwright@1.64.1
@axe-core/playwright@4.14.0` (CI's pins, which match a Chromium already on
this machine) before any gate.

Earlier today, five increments merged of the owner's "all the UI, UX,
frontend and backend, optimised and mobile friendly" ask, run "all in order":

- COD-651 (#589): utility shell on desktop. Book cover and page-turn gone,
  `settings.bookMode` deleted, desktop radii 8/6, bands 16px, rail rows
  32px with the key hint on hover. Phone byte-identical.
- COD-657 (`feat/insights-utility`): Insights in the utility style. Zone 2
  one toolbar row (110px to 39px), Momentum tiles lead the Overview full
  width. Desktop only; the phone keeps its cards.
- COD-656 (#592): the desktop habit tick draws its check in
  and pops once (`ui/tick.tsx`, CSS only). Q12 step 1.
- COD-655 (#591): body 14px, heading 16px from `md`
  up. Found and fixed on the way: Today's three columns collapsed the
  Habits column to 8px at 1024 (`lg:` was a viewport query under a 208px
  rail); the grid is a container query now, two columns from 48rem, three
  from 70rem.
- COD-653 (`perf/lazy-vendors`): cold Today load 1667 KB to 1032 KB of JS,
  first content 4.4 s to 2.7 s (throttled 1.6 Mbps, 4x CPU). React core had
  been packed into the recharts chunk; the Supabase SDK now loads only with a
  session hint. See the CLAUDE.md trap.

Production is still at #586.

**Backend measured (step 3):** production `/api/sync` cold 1.05 s, warm 0.17
to 0.27 s; `/api/feedback` 0.2 s warm. Two functions, one Blob call each.
Nothing to cut. **Next:** Q12 step 2 (Aceternity: Stateful Button on the
Log actions, Placeholders-and-Vanish on the capture bar, Multi Step Loader
on the backup import; adds `motion`, lazy). Then the component pass the owner asked for mid-session:
Aceternity UI (`npx shadcn@latest add @aceternity/<name>`, needs the `motion`
package) and uiverse.io (copy HTML and CSS, no package), "wherever needed".
`docs/QUESTIONS.md` Q12 holds the shortlist and the one question: `motion`
is a new dependency on the eager path, right after a PR that cut that path.

Trap: **`vite preview` on 4310 was started by an earlier session.** Rebuild
`dist` before a scan, never during one. A second preview of `main` for a
before/after diff goes on 4311 with `--outDir` in the scratchpad.

## 2026-11-15: pending items closed (#578–#582)

| PR | what | measured |
|---|---|---|
| #578 | Mindset: a card a day (365, `lib/mindsetDaily/`), library 46 → 100 (Leadership, Self-development) | quotes attributed only where documented; 53 cross-file repeats replaced; desktop 1.4 → 1.6 screens |
| #579 | COD-631: `api/sync.test.ts` was deployed as a function; now `_sync.test.ts`; `process` typed | `vercel build`: 3 TS errors → 0; functions feedback + sync |
| #580 | phone copy: "50+" → "50 or more", " + " → "and" | plain tests 17 |
| #581 | timer on a short screen: Save 645–689 → 607–651 in 664px | iPhone 13 Pro, rest phase |
| #582 | COD-575: a11y opens 3 sheets per phone page, armed on zero | 101 → 135 scans, 34 sheets, 0 serious |

Trap: **a deploy reinstalls `node_modules` under a running dev server**,
and Vite then answers `504 (Outdated Optimize Dep)` and the page is blank.
Restart the dev server after `ship.sh`; it is not the change.

## 2026-11-14: Today one date, Insights two columns (#572–#576)

Today: one date (top bar), no repeated habit count, no week rings or status
strip on desktop, status line in the desktop top bar, 56px habit cards.
Insights: two columns beside the rail (Mood & sleep 5.27 → 3.17 screens),
stat bar and repeated figures gone. Mindset library opens on one shelf.

## 2026-11-14: workout days without the tab bar, Log at the end; timer push (#565)

Owner: Log and Tick all floated over the exercises; the bottom bar is not
needed on a workout. Program, Pull-ups, Home workout: no tab bar
(`AppShell` NO_TAB_BAR), Log after the last card (`.log-dock-end`), a
running rest still floats at the foot. The way out is the title's All
pages grid. `a11y-axe.mjs` `go()` reaches a section through that grid when
its tab is absent (101 of 101 scans, as before). #565: a ring round Start
and a line that changes ("Past halfway", "Last 3 s. Push!").

## 2026-11-14: one exercise card, hand setting (COD-630), timers (#563)

| what | where |
|---|---|
| one card on Program, Pull-ups, Home workout | `workout/ExerciseCard.tsx`: counter, name on one line (was 6 names wrapping), remove small at the edge; one row: plan (opens Edit), Watch, Timer. Every card 77px (was 68 to 106) |
| behind Edit | Program: − / + every set, last time, Try N; Pull-ups: what you did (the assessment max too); Home: the plan |
| Hand | Settings, Workouts, Hand: right (default) puts the counter left; left mirrors card and log dock (`:root[data-hand]`, `styles/phone-exercise.css`) |
| how-to note | `ui/pageHint.tsx`, points, "Got it" hides it for good: workout pages (one key) and Today's habit cards |
| timers | #563 (agent): pause, rest +15 / −15 s, undo, redo round, edit plan mid-session |

Desktop: the three workout pages and Today identical to main (Pull-ups'
total-reps tile jitters between two runs of main itself). Settings gains a
Workouts group on both, on purpose (one drawing, `AsPhone`).

## 2026-11-14: Coaching on a phone (COD-590, last page)

| section | phone |
|---|---|
| Program | the 12 weeks are a course, so a phone calls them steps: "Step 6 of 12", one select ("Step 3, Positioning", ", done", ", now"), "Mark step 3 done"; no progress bar |
| Shots | one row per shot (`coaching/ManualPhone.tsx`), the how-to in a `Sheet`; 14 folds to 0 |
| Drills | one row per skill, its drills in a `Sheet`; 8 folds to 0 |
| Ladder, Warm-up, Injuries, Mental, Formats | words not symbols (`usePlain`, `ui/dot.tsx` drops the "·" bullet under `FlatCards`) |

Desktop `#main` byte-identical to main over all 8 sections plus a pinned
shot and drill group. The "45 to 60 min session" row had no
`aria-haspopup`; it has now.

**Next:** deploy. COD-575 (scan phone-page sheets in the a11y gate) is
still open. Not done: "+" in drill text ("50+", "accuracy + decisions")
is left as is; `plain()` does not touch it.

## 2026-11-14: no week or month on a phone (#561)

Owner: "stop all monthly and weekly things for mobile version", desktop
keeps them.

| page | phone |
|---|---|
| Monthly | not offered (`desktopOnly` tab); `?view=monthly` on a phone goes to Plan |
| Plan | the "Week" tab is "Tasks" (`phoneLabel`); it was already one day |
| Trackers (Today's habit cards) | no week squares; "8 of 8", "19 of 15 min", "4 of 2 max"; plan chips drop the ✓ (said to a screen reader) |
| Focus | inside `FlatCards`; a session's editor opens in a `Sheet`, delete is a trash icon; presets "25 min"; words not dots |

**Next:** COD-590 Coaching, the last page: 22 folds (14 shots, 8 drill
groups), a 12-week roadmap, symbols on every panel. Its weeks are a
curriculum, not a calendar: on a phone, one "Step N of 12" picker with
that step's card, like Program's "Day N of M" (#546), and no week list. COD-575 (scan phone-page sheets in the
a11y gate) is still open.

## 2026-11-14: COD-590 Nutrition, Challenges, Cycle

| page | what |
|---|---|
| Nutrition | a logged food opens a `Sheet` (servings, edit, remove), not the row; "154 of 120 g", "2 servings", "1 logged" |
| Challenges | a ticked rule's "what was it" note opens a `Sheet`; "Tick all, 3 of 5", "of 75 days, 75 Hard, strict" |
| Cycle | page inside `FlatCards`: `Abbr` and `InfoTip` draw no popover, `FertileWindow` no diagram, `LutealCard` rows not bars; `symptoms` and `grid` heatmaps `chart: true` (Patterns shows as disabled, 0); no month grid in Your log; no "Hide the log"; Mood row opens its sheet with `aria-haspopup` |

Kept on purpose: em dashes and a few "21–35" ranges inside Cycle's guide
and manual prose (sentences, like Insights). Rail rows with 0 cards stay
disabled, not hidden (`SectionRail`'s own rule).

**Next:** COD-590 Trackers, Monthly, Coaching, Focus. Owner, 2026-11-14:
"stop all monthly and weekly things for mobile version", desktop keeps
them. So on a phone: no Monthly month view, no Trackers month layout, no
Coaching weeks, no Focus week or month; a day picker instead. COD-575
(scan phone-page sheets in the a11y gate) is still open.

**How a page goes:** wrap its phone drawing in `FlatCards.Provider`; read
its lines through `usePlain()`; a row editor moves into a `Sheet`; probe
every panel at 390 for `[aria-expanded]`, charts and symbol lines; diff
desktop `#main` against a main build at 1440 (Recharts path decimals jitter
between two runs of main, and Nutrition's weekly kcal moves too, so
normalise or run each side twice).

## 2026-11-14: COD-590 Recovery and Insights, gates green again

| # | what |
|---|---|
| #557 | Recovery phone: `FlatCards` (no caret, no ⓘ, subtitle drawn), row editors in a `Sheet`, 7 chart panels `chart: true`, symbols as words |
| #558 | Insights phone: inside `FlatCards`; `usePlain()`; `plain()` handles ×, a/b, ↑↓, ±; `Stat`/`StatTile` speak words; rail select reads `Overview (4)` |
| #559 | a11y was red on main since #551: Program "– lb" name mismatch and Nutrition food rows clipped. Both fixed, 249/249 scans clean |

**Next:** COD-590 Nutrition, Challenges, Cycle (3 folds each), then Coaching
and Focus (chip rails). Trackers and Monthly wait on the owner's answer:
does "no month" cover the Monthly page and Trackers' month layout on a
phone? Insights' four `phone: true` charts stay (owner, 2026-10-31).

**How a page goes:** wrap its phone drawing in `FlatCards.Provider`; read
its lines through `usePlain()`; a row editor moves into a `Sheet`; probe
every panel at 390 for `[aria-expanded]`, charts and symbol lines; diff
desktop `#main` against a main build at 1440 (Recharts path decimals jitter
between two runs of main, so normalise them).

## 2026-11-13: cards, no subparts, no symbols, no week

| # | what |
|---|---|
| #539 | COD-585: Pull-ups phone, one card per exercise; manual rail became sheet rows |
| #540 | COD-586: trainer's 25 sessions as a program (`lib/trainerPlan.ts`), Hypertrophy / Trainer picker |
| #541 | COD-588: Program phone, one card per lift, a pill per set, Edit sets in a sheet |
| #542 | COD-592: Pull-ups plan on one page: numbers, the four methods as plain steps (`methodSteps`), form |
| #543 | COD-593: Home workout, routines and exercises as cards; `lib/plain.ts` turns symbols into words |
| #544 | COD-594: Today, nothing opens in place on a phone |
| #545 | COD-595: `HoldTimer` (giant stopwatch, saves seconds) on timed cards; timed Program rows now count as done |
| #546 | COD-596: no week/month on phone workout pages: one "Day N of M" picker |
| #547 | COD-600: top bar day chips became one "Today" pill (native date wheel) |
| #549 | COD-601: workout cards one row each (set counter, name + plan + Watch, weight / timer / input); `.set-pill` gone |
| #550 | COD-602: `IntervalTimer`: Tabata 20/10 x 8 runs itself, "15,30,15 s" holds wait between; beeps (iPhone cannot vibrate) |
| #551 | COD-603: `RestClock` in the dock after a set (up, or 3:00 down after a ladder); EMOM minute clock |
| #552 | COD-608 (commit says 604): tune work/rest/rounds before Start; Round done, Skip rest, Back; every program day lands in History |
| #553 | COD-614: Today's habits as two-column cards on the phone (tap anywhere, check pop, reduced-motion respected) |

**Next:** COD-590, the remaining phone pages as cards: Recovery (8 folds),
Insights (6), Trackers (4), Nutrition, Challenges, Cycle, Monthly (3 each);
Coaching and Focus still carry a chip rail. Check each page's desktop too.
Owner's open question: "month" beyond the workout pages (Monthly page,
Trackers' month layout)?

## Where it stands

| # | what |
|---|---|
| #476–#491 | phone pass on every logging page (Program/Pickleball shape) |
| #498, #512 | COD-537: the day strip lives IN the top bar — **3 days**, centred; tap the chosen day for any date |
| #504 | COD-547: touch press/reveal motion (`styles/touch-motion.css`), phone headings 20/700; **`cn()` was dropping size tokens** |
| #507–#510 | phone: Pickleball Competition rows, COD-500 Today plan → habits, Focus, Recovery review |
| #513, #517, #518 | the strip picks the log day on Nutrition, Focus, Program, Pull-ups, Home workout, Pickleball, Fitness, Strength (desktop: 7-day row) |
| #514 | COD-556: competition events and DUPR ratings are editable; a clashing rating asks |
| #515 | Help on a phone: one select, sections open in place (3.3 → 1 screen) |
| #516, #519 | Settings on a phone: iOS rows; tabs one segmented row; Account tab as rows (desktop byte-identical) |
| #520 | COD-564: Help drew Home workout twice |
| #521 | COD-560/561: desktop competition × confirms; DUPR ticks rounded |
| #523 | COD-567: Sync & Data tabs as phone rows (agent) |
| #524 | COD-568: desktop Settings = the phone rows (`AsPhone`), vertical tabs, `columns: 2 22rem` — deployed |
| #525 | COD-572: `Cell` text and Focus project segments wrap; clipped-text 9 → 0; `.vercel` ignored by eslint/vitest |
| #526 | COD-569: Import JSON asks "Replace N records with the file's M?" |
| #527 | COD-570: one `downloadBackup` — Apple Health's backup now has photos; Import offers "Export a backup first" |
| #529–#531 | COD-571: desktop Settings cards deleted (−1,478 lines); "not secret from the server" back on the account row; group titles 13px on desktop and in sheets |
| #532 | COD-481: Coaching chapter heading h3 → h2 |
| #533 | Settings README/docstrings follow the one drawing; `Row`/`Toggle` and dead barrel exports gone |
| #534 | COD-574: drop an Apple Health export onto its row (print link deliberately not restored) |
| #535 | COD-573: `npm run a11y` opens and scans every Settings sheet (`Cell opensSheet` → `aria-haspopup`), fails on zero |
| #536 | COD-479: watch-how links on Strength, Fitness, Nutrition, Focus — every page in the table now; desktop Strength rest-button name fixed |

## The next action

1. **Deploy** #525–#536 (owner: `bash scripts/ship.sh --deploy-only`; this
   session's permission check blocks it).
2. COD-575: phone-page sheets (Pickleball, Gym, Nutrition…) still unscanned
   by axe — add `aria-haspopup="dialog"` there and run `scanSheets`.
3. Owner decisions: Supabase project (COD-434, NXDOMAIN), sync encryption
   (COD-436).
4. Pages that deliberately have NO day strip: Today, Monthly, Trackers,
   Cycle, Plan (own calendars), Challenges desktop, Goals, Recovery, Program
   desktop, edit forms. Do not "complete" them.

## Live traps

- **Never chain `gh pr merge` after a gate** — read each exit code first
  (#507 merged a broken build; fixed in #511).
- **Parallel agents appending to one CSS file conflict on merge**: keep both
  sides, check brace balance; per-page files (`phone-settings.css`,
  `phone-help.css`) avoid it.
- **A new `--text-*` token goes into `lib/cn.ts`** too (COD-547).
- **Probe screenshots: absolute paths**, in the scratchpad.
- **Desktop-unchanged proof on tabs**: strip generated ids (radix
  `aria-controls`, `id`) before hashing `#main`, or every run differs.
- **`vercel build` reinstalls node_modules** and wipes the `--no-save`
  playwright/axe — reinstall after a deploy.
- **`.cell` is unlayered**: use `cell cell-stack` for a column.
- **Date-dependent tests**: pin the clock (`vi.setSystemTime`) — Cycle's went
  red on the 1st of a month.

## Environment

Preview: `npx vite preview --port 43xx --strictPort` (pick a free one; the
user's own is 4180). Dev: `127.0.0.1:5199`. Gates before every push:
`npm run verify`, `npm run design`, `npm run contrast`; a11y with
`BUJO_URL=… BUJO_THEMES=mocha BUJO_PHONE_THEMES=mocha,latte node scripts/a11y-axe.mjs`.
Old agent worktrees remain in `.claude/worktrees/` (recovery-review-phone,
recovery-one-tap held by previews on 4191/4195). `agent-a2055eaee3f51a294`
is a leftover folder held by a `vite preview --port 4340` (PID 52420) that
this session was not permitted to stop.
