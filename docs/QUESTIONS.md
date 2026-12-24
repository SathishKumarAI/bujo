# Open questions — answer inline, then start a new session

**This file carries three runs.** Everything from Q1 down is **2026-08-24**, the
fitness-consolidation run, and `docs/NEXT-SESSION.md` is right that it is
history rather than a queue. The two sections below it, 2026-10-17 and
2026-10-15, are live and waiting on an answer.

---

## 2026-10-17 · What does "it still needs to be saved for every month" mean?

Asked during the Cycle pass (COD-337), and only half-answerable from the code,
so the other half is here rather than guessed at in a diff.

**What was checked.** Nothing is lost. The log is keyed by ISO date and every
month renders its own rows — verified in a browser by paging back twice:
September shows September's temperatures and flags, August shows August's.
There is no data loss to fix.

**What was shipped on the strength of it.** Two things that were plainly
wrong and are now right:

1. The act card says which month it is writing to, with a "Back to today"
   when that is not this one. The month cursor lives in the app header, far
   from the card, so a reader who paged back was editing August with nothing
   on the card saying so.
2. The temperature chart follows the month you are browsing instead of always
   plotting the running cycle. Paging back used to leave the editor in August
   and the whole review in October.

**What was tried and abandoned.** Remembering the selected day per month, so
paging away and back returns you to the day you were reading rather than to
the 1st. It is three lines and the React Compiler refuses the whole component
over it (twelve "existing memoization could not be preserved" errors) because
`selected` stops being state and becomes a read off a state object. It is
doable with a render-time sync of the kind `RuleNote` already uses, at the
cost of real complexity in the page's busiest render path.

**The question.** Was any of this the report? Three readings fit the words:

- *the page should follow the month I am looking at* — shipped;
- *it should remember where I was in each month* — abandoned, see above;
- *there should be a per-month summary* — a monthly roll-up card (days
  logged, period days, average temperature, symptoms seen) which does not
  exist on any reading of the current page.

The third is the most work and the most plausibly useful. It is not built,
because building a card nobody asked for is how a page gets long.

---

## 2026-10-15 · Is Coaching pickleball, or is it a shape?

Asked during the Coaching pass, and deliberately **not** answered in code —
it changes what gets built next, not what was just built.

Everything in `lib/pickleballAcademy.ts` and `lib/pickleballSafety.ts` is
pickleball-specific *content* sitting in a structure that is not: a dated
twelve-week program with a tick and a note per week, a weekly focus template, a
technique guide of `what / when / how / cues / mistakes`, a drill library keyed
by the symptom it fixes, a five-rung skill ladder, a mental-game list of
`when / do`, and an injury guide of `where / mechanism / now / prevent /
redFlags`. **None of those shapes mentions a paddle.** Badminton, tennis,
squash, table tennis and padel would all fill them in without a schema change;
so, at a stretch, would climbing or lifting.

Three ways to go, and they cost very differently:

- **(a) Leave it pickleball.** Zero work. The page stays sharp and the words
  stay specific, which is most of why the new content is any good — "reaching
  wide for a cross-court dink" is better than "reaching wide".
- **(b) Generalise the shapes, keep one sport's content.** Rename the modules
  to `coachingProgram` / `courtSafety`, give each dataset a `sport` key, and
  add a second sport later by adding data rather than code. Perhaps a day, and
  it is mostly renaming.
- **(c) Multi-sport now.** A sport picker, a per-sport program, and the
  settings to remember which. Real work, and it slows the page down for
  somebody who only plays one sport — which is almost everybody.

**Recommend (a) until there is a second sport you actually play.** The
structure is already general; it costs nothing to leave it and discovering the
second sport's shape by writing its content is cheaper than guessing it now.
The thing to avoid in the meantime is *new* code that hard-codes "pickleball"
where it could take a name — the data modules are already clean on that, the
view is not (`views/Coaching.tsx` says pickleball in its copy, which is
correct today and is the edit (b) would make).

**A:**

---

**Written:** 2026-08-24 · **For:** the fitness-consolidation / UI-polish run
(`docs/redesign/15-fitness-consolidation.md`)

How to use this: write your answer on the `**A:**` line under each question.
Anything you leave blank, I take the **recommended** option and say so. Nothing
here blocks Phase A — I can start on the defaults. These are the calls where
guessing wrong costs a rewrite rather than an edit.

---

## Q1 · PR #96 — close it, or rescue it?

Today UX, **+2620 / −767**, conflicted since 2026-08-03. It overlaps Phase E
(Today on the page contract) almost completely. Rescuing it means resolving a
three-week-old conflict against 12 merged PRs; closing it means whatever was
good in it gets rebuilt from the contract instead.

**Recommend:** close it, and mine its commit messages for anything worth
re-doing as tickets. 3.4k lines of stale diff is not an asset.

**A:**

---

## Q2 · PR #107 — worklog doc, merge or drop?

`docs(worklog): the stack landing, the three-session bug, and one refusal`.
Docs only, `CLEAN`. Costs nothing to merge.

**Recommend:** merge it.

**A:**

---

## Q3 · What does "spin up the application" mean?

Two different asks and I do not want to guess:

- **(a) Run it locally** so you can look at it — dev server on :5173. Already
  running as of this session.
- **(b) Put it on the internet** at a URL you can open from your phone.

If (b): note that **there is no deploy today, on purpose.** PR #127 retired the
GitHub Pages workflow because it ran 8 times and failed 8 times — Pages was
never enabled, and Pages *cannot* serve this app anyway: `api/sync.ts` and
`api/feedback.ts` are serverless functions, and Pages cannot set the CSP/HSTS
headers the app sets. `vercel.json` and `api/` were kept for exactly this.

**Recommend:** (b) via **Vercel** — it is already configured, it serves the two
API routes, and it keeps the security headers. Roughly one session, mostly
waiting on you to click through the Vercel auth.

**A:**

---

## Q4 · shadcn — how far?

You said "let's use shadcn". **It is already installed**: `components.json`
plus 17 primitives in `src/components/ui/` (button, dialog, command, popover,
tabs, tooltip, scroll-area, switch, toggle-group, sonner…).

So the real question is how far to push it:

- **(a) Status quo+** — keep using shadcn for anything *new*, leave the
  hand-rolled `src/components/ui.tsx` (`Card`, `Empty`, …) alone.
- **(b) Migrate the hand-rolled primitives** — replace `ui.tsx`'s Card/Empty/etc
  with shadcn equivalents restyled onto bujo tokens. Touches nearly every view.
- **(c) Add the specific missing ones** — `card`, `badge`, `table`,
  `chart`, `select` — and use them only in the pages being rebuilt anyway
  (Trackers, Insights, Stats, Today).

**Recommend:** (c). It gets the professional consistency without a repo-wide
migration, and each new primitive arrives attached to a page that needed it.
(b) is the kind of sweep that silently changes content — the global CLAUDE.md's
emergency-banner story is exactly this failure.

**A:**

---

## Q5 · "Professional" — which direction, exactly?

These two are in tension and I need to know which wins:

- **(a) bujo's own identity** — Fraunces display numerals, the five themes, the
  Modernist bands that 12 PRs just landed. Professional = *disciplined*: two
  cards a page, one accent, tabular numerals, constant padding.
- **(b) The ShadcnStore dashboard look** you sent — near-black chrome, chroma-0
  neutrals, Inter, dense KPI rows.

`docs/redesign/14-dashboard-inspiration.md` argues (a), and that going to (b)
would make the app **more** generic, not less: its restraint is what reads as
polished, not its typeface — and bujo already has a documented contrast pass and
five hand-built themes.

**Recommend:** (a) with (b)'s **§10 grid discipline** grafted on —
content-weighted columns, one shared gap token, cells filling their height,
constant padding. That is the part that actually reads as "no wasted space".

**A:**

---

## Q6 · Body would become ten tabs. Split it?

Moving Trackers into Body makes it: Fitness · Tracking · Strength · Program ·
Pickleball · Coaching · Nutrition · Challenges · Recovery* · Cycle* (*gated).

`STATUS.md` already recorded **eight tabs as the ceiling**, and the page
contract calls a tab row mixing surfaces with the items inside them the most
common IA failure.

Options:

- **(a) Accept ten** and revisit later.
- **(b) Split Body into two rail sections** — *Train* (Fitness, Strength,
  Program, Pickleball, Coaching) and *Body* (Tracking, Nutrition, Recovery,
  Cycle). Six rail rows instead of five.
- **(c) Nest** — Body keeps 4–5 tabs, and Strength/Program/Pickleball become
  *activities you pick inside Fitness* rather than tabs. This is what
  `sections.ts` already argues for Pull-ups and Home workout.

**Recommend:** (b). (c) is how Pickleball got buried once already — the file's
own docstring says redirecting it into Fitness "did not move the page, it
deleted it", reported by you as "options are not available".

**A:**

---

## Q7 · Is an outbound network call to Open Food Facts acceptable?

Phase C sends your food search text to `world.openfoodfacts.org`. This app is
local-first and its whole pitch is that your journal does not leave the device.
A food search leaks *what you are eating* to a third party.

- **(a) Yes** — it is a public food database, low sensitivity, big usability win.
- **(b) Yes, but off by default** — a Settings toggle, off until switched on.
- **(c) No** — grow `foods.ts` by hand or bundle a static offline dataset.

**Recommend:** (b). Same shape as the existing sync opt-ins, and it keeps the
"works with no network" promise literally true.

**A:**

---

## Q8 · Do you want the exercise images?

free-exercise-db ships ~870 exercises **with photos**. The data is a few hundred
KB; the images are ~350 MB in the repo, or hot-linked from GitHub (which is a
network call and a dependency on someone else's raw.githubusercontent quota).

**Recommend:** take the **data only**, no images. The app has a muscle map
already, which is more useful than a stock photo of a stranger.

**A:**

---

## Q9 · Screenshots — demo data or your real journal?

`npm run screenshots` exists and `main` has auto-refreshing screenshot commits.
Demo data is **persisted, not regenerated** — so shooting the real journal means
your actual entries end up in `docs/screenshots/` and in git history.

**Recommend:** demo data, re-seeded via Settings → Data → Load demo data.

**A:**

---

## Q10 · How long is a "session"?

You asked for one page per phase with a handoff doc between. Phase A is ~10
lines and 20 minutes. Phase B (Trackers, 1013 lines) is a full session on its
own.

- **(a) One phase per session**, however small — stop and hand off.
- **(b) Fill a session** — chain small phases until there is a real chunk of
  work, then hand off.

**Recommend:** (b) for A+B together, (a) for everything after — C, D and E are
each big enough to fill a session alone.

**A:**

---

## Q11 · Utility shell, what comes after increment 1? (2026-12-12)

You asked for "all the UI, UX, frontend and backend, optimised and mobile
friendly". Increment 1 (COD-651) retired the book cover, took desktop radii
to 8/6, bands to 16px and rail rows to 32px. The phone pages were already
done one by one (COD-450 to COD-590), so "mobile friendly" is mostly shipped.
Left open, each a separate PR:

- **(a) Body text 15 to 14px on desktop.** Denser, closer to Linear. Every
  card gets shorter; some measured comments go stale.
- **(b) Rail 208px to 192px.** Only worth it with (a), or labels wrap.
- **(c) Load time.** Measure first: `index` is 808 KB (234 KB gzip), `three`
  737 KB, `recharts` 446 KB. Lazy-load three.js (one view uses it) is the
  likely first cut. No change before a Lighthouse run on 4310 says which.
- **(d) Backend.** Two Vercel functions and Supabase sync. Nothing measured
  slow. Only touch `api/sync` if a timing says so.

**Recommend:** (c) next, then (a) if the denser shell still reads loose.

**A:** "all in order" (2026-12-12). (c) shipped as COD-653.

---

## Q12 · Aceternity and uiverse components, where? (2026-12-12)

You asked for https://ui.aceternity.com/components and https://uiverse.io/elements
"wherever needed". Both are copy-in sources, not packages: Aceternity installs
through `npx shadcn@latest add @aceternity/<name>` and its components need the
`motion` package (about 35 KB gzip on the eager path, right after COD-653
cut that path); uiverse is plain HTML and CSS, no dependency.

Judgment, not a menu: most of Aceternity is landing-page effects (beams,
meteors, globes, hero parallax) and does not belong in a tool read all day.
The shortlist that does, one PR each, in this order:

1. uiverse first, zero cost: a drawn toggle switch for Settings, a drawn
   checkbox for the habit tick, one loader for sync and import. CSS only,
   tokens for every colour.
2. Aceternity `Stateful Button` on every primary Log action (shows the save
   landed), `Animated Tooltip` on the rail, `Multi Step Loader` on the
   backup import, `Placeholders And Vanish Input` on Today's capture bar.
   This is the PR that adds `motion`; it is lazy-loaded with the first user
   of it, not in `index`.
3. Aceternity `Timeline` for Coaching steps and workout history, `Bento
   Grid` for the Insights landing. Layout, so last.

Not taking: Sidebar (`SideRail` carries three sessions of measured reasons),
Floating Dock (the bottom bar is a decided phone pattern), any background
effect.

**Recommend:** 1 then 2. Say if you want the effects anyway.

**A:** "complete all not done tasks" (2026-12-12). Step 1 shipped as
COD-656 (the desktop habit tick; the switch and the loaders were already
drawn: `ToggleCell` is an iOS switch, loading is a skeleton). Step 2 shipped
as COD-658: the Stateful Button on every Log action, `motion` lazy.
Not taken, with the reason: Animated Tooltip (a Radix tooltip already
exists), Multi Step Loader (the backup import takes under 100 ms; a loader
would be theatre), Placeholders-and-Vanish (the capture bar already cycles
its hints; the canvas particle effect is 200 lines for a flourish on the
eager path), Bento (the Insights redesign, COD-657, put the answer row
first instead). Timeline: asked for by name on 2026-12-13 and built as
COD-659 on the Fitness session history, where a history is read down by
month; not on Coaching, whose spine's fill already means "done".

## Q13 · Cycle: what to do with "Cycle details"? (2026-12-24)

The brief says to remove "Learn more" and the "Cycle details" fold once
everything useful in them has a place above, and to ask before deleting the
rest. These have no place above yet. Each is still in the fold:

| Panel | What it holds | Shown for |
|---|---|---|
| Where you are | the phase ring for today | every track |
| This phase | what tends to help in each phase | every track |
| Cycle length | a bar per finished cycle, against 21 to 35 days | every track |
| Desire, mood, energy and cravings | the four, averaged by phase | every track |
| Drive through the cycle | drive, averaged by phase | every track |
| Mood and energy by phase | mood and energy, averaged by phase | every track |
| Ovulation and the fertile window | the window explained | Getting pregnant |
| Your luteal length | days from ovulation to the next period, per cycle | Getting pregnant |
| What lands on which day | every cycle folded onto one axis, by period or by ovulation | every track |
| Everything you logged | the full log, one row a day, and its flag key | every track |
| Your data | backup, restore and delete for this page | every track |
| The phases, the food guide | reference text | every track |
| The manual | nine sections of how-to, with sources | every track |

"Learn more" (`InfoTip`) has no caller on the page now; the manual it pointed
at is the last row above. The phase panels also use the word "Ovulation
window" as a phase name on My period.

**Recommend:** keep "Everything you logged" and "Your data" (the only way to
read an old day by list, and the only backup for this page), and move them
under Compare. Keep the manual and its sources. Delete the rest: Compare and
Coming up now answer "what happens on which day".

**A:**
