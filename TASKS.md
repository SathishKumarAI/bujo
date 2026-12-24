# Cadence — pending tasks & bugs

**Generated:** 2026-08-02 · branch `feat/ui-polish` · commit `dbcdbf3`

> **Redesign steps 1–9 are shipped** — tokens, type scale, accent-inflation pass, motion pass and the bullet-glyph signature. See `docs/redesign/10-redesign-build.md`.
>
> ⚠️ **Correction:** the earlier "24 views × 5 themes" verification was invalid — it drove navigation with `popstate`, which this router ignores, so it re-measured Today every time. Re-run by clicking nav buttons and asserting 18 distinct `h1`s. Corrected results are in the build record.
>
> **Superseded:** steps 1–4 — see `docs/redesign/10-redesign-build.md`. eslint is at **0 errors** (was 17), the type scale is live across 113 files, fonts are self-hosted, and `?view=kitchen-sink` shows every primitive. Steps 5–10 (per-cluster restyle, motion, accent-inflation pass) remain.
>
> **Newest thing here → [§H, the redesign brief in `docs/new/`](#h-redesign-brief--docsnewfiles-new-untracked).** It's the biggest item on this page and it collides with shipped work in four places. Decide H1–H4 and H10 before anything else in it starts.

**How to use this file:** mark each item you want done. Leave the rest alone.

- `[ ]` = untouched, I ignore it
- `[>]` = **do this** (I pick these up)
- `[~]` = do it, but ask me first
- `[x]` = done / already handled
- `[-]` = won't do, drop it

Add a note after any line (`— why / how you want it`) and I'll follow it.

---

## Verification baseline (as of this scan)

Everything below is confirmed by running it, not inferred.

| Check | Command | Result |
|---|---|---|
| Typecheck | `npx tsc -b` | ✅ exit 0 |
| Tests | `npx vitest run` | ✅ 41 files, 678 tests passed |
| Build | `npm run build` | ✅ 537ms, PWA precache 60 entries |
| Lint | `npx eslint .` | ✅ **0 errors**, 2 warnings (was 17 errors) |
| Dev server | `npm run dev` | ✅ http://localhost:5173 |
| All 24 views × 5 themes | in-browser sweep | ✅ 0 blank, 0 overflow, **0 runtime errors** |
| View smoke script | `npm run smoke` | ❌ crashes (missing dep) |

> ⚠️ `npx tsc --noEmit` typechecks **nothing** in this repo (solution-style tsconfig, always exits 0). Always use `npx tsc -b`.

---

## A. Blockers / decisions only you can make

- [ ] **A1 · Open the PR stack.** 3 PRs open, all stacked, all already ancestors of `HEAD`:
  - #77 `feat/ui-feedback-keyboard` — toast + keyboard layer
  - #78 `feat/ui-resilience` — error boundary, skeletons, empty states, offline banner
  - #79 `feat/ui-polish` — one button system + motion tokens + CollapsibleSection
  Since they stack, merging #79 alone carries all 9 commits. Decide: merge all three in order, or squash into one PR to `main`.
- [ ] **A2 · `package-lock.json` is modified.** `node_modules/.bin/` was empty — the tree was copied from Linux and the symlinks died, so `vite` wasn't runnable. `npm install` fixed it but rewrote the lockfile with Windows-resolved deps. Commit it, or `git checkout package-lock.json` and treat this machine as install-only?
- [ ] **A3 · `scripts/ship.sh` shows as modified but has no content change** — file mode 755→644, a Windows-checkout artifact. Fix: `git config core.fileMode false`, then `git checkout scripts/ship.sh`.
- [ ] **A4 · `STATUS.md` is still the blank template.** Workspace rule (`CLAUDE.md`) says fill it when you stop. Want me to write it from the current state?

---

## B. Bugs — verified, with evidence

- [ ] **B1 · Supabase project no longer exists → all account/cloud-sync features are dead.**
  `VITE_SUPABASE_URL` in `.env` points at `ueahhgqxshfvkjgcwtnh.supabase.co`. DNS returns **NXDOMAIN** while `supabase.co` itself resolves (`76.76.21.21`) — so the project was deleted or its ref changed, this is not a local network problem. The app fires `/auth/v1/settings` twice on boot (`src/lib/supabase.ts:24`), both fail `ERR_NAME_NOT_RESOLVED`, and the failure is silent: no user-facing message, sign-in just never appears.
  Fix options: (a) point at a live project, (b) unset the vars so the null-client path kicks in cleanly, (c) surface "cloud unavailable" in the UI instead of failing silently.
- [ ] **B2 · Duplicate boot probe.** That same `/auth/v1/settings` request fires **twice** per load. Likely a double-invoked effect (StrictMode) with no in-flight guard. Cheap fix, and it halves the failure noise.
- [ ] **B6 · Legacy activity deep links drop the activity.** `?view=pullups` lands on
  Fitness in **Cardio / Run**, not **Strength / Pull-ups**. Same for `?view=homeworkout`
  and `?view=pickleball`. `readDeepLink()` is correct — `VIEW_ALIASES` returns
  `{view:'fitness', activity:'pullups'}` (`src/lib/deepLink.ts:32`). The loss is a
  timing one: `Fitness` is a `lazy()` chunk (`src/App.tsx:36`) and reads
  `readDeepLink().activity` at render (`src/views/Fitness.tsx:58`), but `writeDeepLink`
  has already rewritten the URL to `?view=fitness` — with no `activity` param to carry
  the alias — before the chunk mounts. The documented form
  `?view=fitness&activity=pullups` works. **Predates the main merge** (same `lazy()`
  line on `f5af2cd`), so it is a live bug in PR #100, not merge fallout.
  Fix: resolve the alias once at App level and pass it down, or have `writeDeepLink`
  preserve the resolved `activity` when it rewrites.
- [ ] **B3 · `npm run smoke` and `npm run shots` crash locally.** Both scripts `require('playwright')`, which is not in `package.json` (CI installs it with `npm i -D --no-save`, so CI is fine). Locally you get a raw `MODULE_NOT_FOUND` stack. Fix: catch the require and print "run `npm i -D --no-save playwright` first", or add it as an optional devDependency.
- [~] **B4 · Bundle.** The icon pass first added 413 kB (93 gzip), then took back
  more than it spent: Phosphor is rebuilt locally at the two weights this app
  renders (`npm run icons`), so the icon chunk is **134 kB / 25.8 kB gzip** and
  total assets are **1339 kB / 381 kB gzip**, down from 1611 / 445. The app
  chunk is still 658 kB (193 gzip) and over the 500 kB warning — recharts (429
  kB) is the next lever.
- [x] **B5 · Reading view renders no `<h1>`/`<h2>` in `<main>`** — **DONE** (PR #87). The cause
  was not in `Reading.tsx`: `CollapsibleSection` styles its title as a heading and then renders
  it in a `<span>`. Reading is simply the view where all three sections are collapsible, so it
  hit zero. Fixed in the shared component (heading wraps button, WAI-ARIA accordion pattern);
  Trackers, Focus, Fitness, Gym and Recovery gained headings too. Reading's own shelf headers
  were `<h3>` under no `<h2>` and are now `<h2>`. Reading: 0 → 7 headings in `<main>`.

---

## C. Lint debt — ✅ CLEARED (17 errors → 0)

Done 2026-08-02. Full breakdown in `docs/redesign/10-redesign-build.md`.

- [x] **C1 · `set-state-in-effect` (4)** — real fixes, not suppressions: `ExerciseDB` and
  `ReminderBanner` now derive the cleared state instead of writing it from an effect body;
  `CommandPalette` resets during render via the documented prop-change pattern; `countUp`
  returns a derived value under reduced motion.
- [x] **C2 · `only-export-components` (7)** — `muscles.ts` and `countUp.ts` extracted to `lib/`;
  `Ring`/`CountUp` moved to `components/ui/ring.tsx`. The remaining four are documented
  exceptions: two context hooks beside their providers (matching the existing convention in
  `device.tsx`/`Page.tsx`), and two vendored shadcn files whose export shape `shadcn add`
  regenerates.
- [x] **C3 · `no-explicit-any` (5)** — wger response typed. Typing it immediately surfaced a real
  latent bug: `json.next` is `undefined` on the last page, which the `any` had been hiding.
- [x] **C4 · `react-hooks/refs` (1)** — `speech.ts` ref-write moved out of render into an effect.
- [ ] **C5 · `exhaustive-deps` (2 warnings)** — `src/App.tsx:136` and `:188`, missing `replaceAll`.
  Left alone: both are boot-path effects where adding the dep changes behaviour. Verify intent first.

---

## D. Dead code / cleanup

- [ ] **D1 · Delete `archive/components/`.** The three duplicate `CollapsibleSection` copies, already commented out and outside the TS program. Left in place last session because deletion is deny-listed — needs your go-ahead.
- [ ] **D2 · Prune ~20 merged `feat/*` branches on origin.** Carried across three worklog entries, never done.

---

## E. Feature backlog — open tickets

From `docs/TICKETS.md`. These are the only items still marked 🔜/◑ after the last audit.

- [ ] **E1 · R2-7 / BUJO-91 — unified `Goal` data model.** One type spanning habits, challenges, fitness and focus, with a cross-view roll-up. The Goals *view* shipped (A-02); the *model* didn't. Genuine design work, not a mechanical change.
- [ ] **E2 · R2-10 / P-9 — accounts + E2E-encrypted cloud sync.** Needs a backend, so it's out of the current local-first scope. R2-1's at-rest crypto is the client half. Blocked on a scope decision from you, not on code.
- [ ] **E3 · BUJO-176 — same-unit tracker combined totals/compare.** Logged as "if that was the intent" — needs you to confirm what you actually wanted.
- [~] **E4 · AUD-5 — deferred a11y, mostly done.** Monthly day cells now carry a full
  `aria-label` (date, items, mood, habit progress) + `aria-current="date"`; the weekly
  reflection and gym-routine saves fire toasts. Heatmap and the Focus charts already had
  `role="img"` labels, so the remaining piece — "Focus → `ChartCard`" — is a cosmetic
  refactor, deliberately not done.
- [x] **E5 · BUJO-94 tail — axe-core CI job — DONE.** `scripts/a11y-axe.mjs` +
  an `a11y` job in `ci.yml`, against a production preview. Serious/critical fail
  the build; moderate is reported (mostly chart-internal contrast, which wants
  the data-viz palette decision). Currently 0 of both across eight views.
- [ ] **E6 · PRODUCT_GAPS #2 — sync-conflict prompt on silent cloud load.** `updatedAt` stamping exists; the newer/older prompt only fires on first-run folder pick, not on silent reload. Touches the App boot path.
- [ ] **E7 · PRODUCT_GAPS #7 — Playwright e2e.** Related to B3; CI currently has no e2e gate.
- [ ] **E8 · ~561 unbuilt items in `docs/product/FEATURE-BACKLOG-500.md`** (582 rows total). Pick a batch if you want more feature volume — otherwise this stays parked.

### Held indefinitely (need infra or a dependency decision)
- [ ] Real backend: account deletion, multi-device server sync
- [ ] Tauri-native plugins: tray, notifications, autostart, native filesystem
- [ ] Apple Health / Obsidian importers
- [ ] Home-screen widgets / Wear OS (native shell), social challenges (backend)

---

## F. UI/UX backlog leftovers

From `docs/design/UIUX-CRAFT-BACKLOG.md`. The feedback/keyboard/resilience/button work is done (PRs #77–#79); these survived.

- [ ] **F1 · Hand-rolled buttons still bypassing the button system** — visible drift, since each re-invents padding/radius/hover:
  `Collections.tsx:91,118` · `Insights.tsx:399` · `Onboarding.tsx:57,59` (first-run, highest visibility) · `CaptureBar.tsx:190` · `SmartInput.tsx:118` · `trackers/HabitDetail.tsx:108,109` · `RestTimer.tsx:66,69` · `TodayPlanCard.tsx:66` · `ExercisePicker.tsx:65` · `ExploreBanner.tsx:34` · `ReminderBanner.tsx:54` · `CoachCard.tsx:34`
  **Partly closed by PR #87**, but not the way this line assumed. The named sites in
  `Collections` and `Insights` were not buttons wanting the button system — they were four
  hand-copied clones of `QuietSection` (Collections ×2, Plan, Insights' local `Section`),
  now all replaced by the shared component. The rest of the raw buttons in those views are
  list rows, tag chips and star ratings: card-shaped targets that `Button` would fight, so
  they were deliberately left. The remaining files on this line are untouched.
- [x] **F2 · Skip-to-content link** — already shipped; `AppShell.tsx:75` renders it and it
  appears in the a11y tree as `link "Skip to content" → #main`. Line was stale.
- [ ] **F3 · Focus trap in dialogs** + restore focus on close (quick-add, palette, SOS overlay).
- [ ] **F4 · Palette fuzzy matching** — today it's a plain substring filter (`CommandPalette.tsx:97`); no recent/frequent ranking.
- [ ] **F5 · Vim-style jumps** — `g t` Today, `g s` Stats, `j`/`k` between entries, `x` toggle status.
- [x] **F6 · Persist last tab/range/section** — `useStickyState` (localStorage under
  `bujo.ui.*`, deliberately *not* the journal store: it syncs and it has an undo stack).
  Applied to FitnessHub tabs, Trackers day/week/month, and Insights' six sections via an
  opt-in `stickyKey` on `CollapsibleSection`. 5 tests.
- [x] **F7 · Deep links** — `?view=&day=` now round-trips: written on every navigation,
  read on boot, day seeds the cursor. `replaceState` not `pushState`, because this router
  ignores `popstate` and a Back button that silently does nothing is worse than none.
  **Not done:** entry-level anchors (`&entry=<id>` + scroll/highlight) — day granularity
  only.
- [x] **F8 · Collapse long entry text** — entries over 180 chars clamp to two lines with
  `show more` / `show less`. Character threshold, not rendered height, so the control does
  not appear and vanish as the column resizes.
- [x] **F9 · One `Pill`** — rewritten around `tone` (`wash` / `muted` / `solid`) and
  scale-named `size` (`micro` / `caption` / `label`); 18 hand-rolled sites in 12 files
  migrated. Two reconciliations toward the majority: `33` washes dropped to `22`, and the
  `surface0` count pills moved to `surface1`. **Note:** every pill now reads its colour
  from one file, so §I1 (accent-as-text failing AA in latte) becomes a one-file fix.
- [ ] **F10 · Decide `SyncIndicator`'s fate** — fold into the toast system, or keep it deliberately as a status pill. Right now both exist by accident.

---

## G. External — only you can do these

Nothing here is code; each is a click in someone else's dashboard.

- [ ] **G1 ·** Fix or retire the Supabase project (see B1). Sign-in stays hidden until a provider is live.
- [ ] **G2 ·** Enable Google provider in Supabase — the sign-in button auto-reappears when it's on.
- [x] **G3 ·** ~~Enable GitHub Pages~~ — **resolved by disabling instead** (2026-08-02).
  The `Deploy to GitHub Pages` workflow ran on every push to `main` and failed
  every time, because Pages was never enabled on the repo. Production already
  ships to Vercel via `scripts/ship.sh` (see `docs/engineering/PIPELINE.md`), so Pages was a
  second, unused deploy path putting a permanent red X on `main`.
  Set to `disabled_manually` via `gh workflow disable`; the workflow file is
  untouched. To bring it back: enable Pages in repo settings, then
  `gh workflow enable "Deploy to GitHub Pages"`.
- [ ] **G4 ·** Delete the smoke-test account `bujo-smoketest-260616@example.com`.
- [ ] **G5 ·** Self-host stack: set `PGRST_JWT_SECRET` + certs, `docker compose up -d`, then paste the API URL + JWT into Settings → Self-host.
- [ ] **G6 ·** Tauri build prerequisites (Linux box): webkit2gtk/libsoup via sudo script, then `npx @tauri-apps/cli icon` before `npm run tauri:build`.

---

## H. Redesign brief — `docs/new/files/` (new, untracked)

Five files, 1031 lines, not in git (untracked, **not** gitignored):

| File | What it is |
|---|---|
| `bujo-redesign-prompt.md` | 212-line brief: diagnosis, tokens, type system, 10 numbered tasks, definition-of-done, a 7-step sequenced workflow |
| `tokens.css` | The token layer, ready to drop in — plus base element styles and `.num` / `.col` / `.rule` helpers |
| `ui.css` | 268 lines of component CSS: `.btn` (3 variants), `.card`, `.section-head`, `.field`, `.seg`, `.stepper`, `.glyph`, `.entry`, `.tag`, `.ring`, `@keyframes roll`/`tick` |
| `ui.jsx` | The primitives: `Button`, `Card`, `SectionHeader`, `Field`, `Rolling`, `SegmentScale`, `Stepper`, `LogEntry`, `FastRing` |
| `KitchenSink.jsx` | The `/kitchen-sink` review route the brief's step 2 asks for |

The diagnosis is sound and the reference implementation is real, working code — not a mood board. But it was written against a screenshot, so it doesn't know what this codebase already is. **These are the collisions. Decide them before any code is written**, because most of them are one-way doors.

- [x] **H1 · DONE: remapped, not replaced.** The brief is plain CSS with a `tokens.css` import; the app is **Tailwind v4 + shadcn**, styled through Catppuccin CSS vars. The definition-of-done check `grep -rE "#[0-9a-fA-F]{3,6}" src/` already passes trivially today (colors are Tailwind class names, not hex) — so that check would *pass* while proving nothing. Pick one: (a) remap the token values into the existing Tailwind/Catppuccin var layer and keep utility classes, (b) adopt the brief's plain-CSS classes as a parallel system, or (c) full rewrite off Tailwind. **(a) is the only one I'd recommend** — (b) leaves two systems alive, which is precisely the failure mode the brief itself warns about.
- [x] **H2 · DONE: `--fg-3` computed per theme, all ≥ 4.5:1.** Computed against the brief's own surfaces:

  | Value | On `--ink-0` `#0B0B0F` | On `--ink-1` `#131218` (cards) |
  |---|---|---|
  | `#6B6878` (the prompt) | 3.63:1 ❌ | **3.44:1** ❌ |
  | `#7A7788` (tokens.css) | 4.51:1 ~ | **4.28:1** ❌ |

  Note the two files already disagree — `tokens.css` has silently bumped the value, which suggests this was noticed but not finished. The brief flags it too ("check `--text-3` specifically — it's borderline"). It isn't borderline on cards, it fails. Last session moved 555 text uses off `overlay0`/`overlay1` for this identical reason; adopting `--text-3` as-is for body text walks straight back into it. Fix: lift to ≥ `#8A8798` before adoption, or restrict `--text-3` to non-text decoration only.
- [x] **H3 · DONE: self-hosted via @fontsource; CSP tightened.** `tokens.css` line 1 is an `@import` from `fonts.googleapis.com`. CSP is **enforced** (BUJO-156, verified at 0 violations) and the app is an offline-first PWA. That import means a CSP amendment, a render-blocking third-party request, a privacy leak on every load, and no fonts offline. Self-host the three families instead (`@fontsource/*` or vendored woff2) — same typography, none of the cost.
- [x] **H4 · DONE: all five survive; mocha is canonical.** The app ships mocha / latte / neon / vscode / dawn, with a Settings swatch picker and **theme-aware charts** (`THEME_PALETTES` + `cat()` in `lib/colors`, AUD-6). The brief specifies exactly one dark palette and "one accent. One." Is this a 6th theme, a replacement for mocha, or does it delete the theme system? This decides how much of `lib/colors` survives.
- [ ] **H5 · "Visual pass only" — but three tasks aren't.** The brief says "do not change data models, storage, or business logic … every existing feature must still work identically", then asks for: sliders → 10-segment tap scale (§4, an input-model change), "reduce card count" (§1, an IA change), and top-bar reduction to 3 controls (§2, moving 7 features into the palette). Those are fine changes — they just aren't visual, and two of them **overwrite BUJO-231**, the three-tier card-layout pass shipped across all 23 views. Confirm you want that undone.
- [ ] **H6 · Scope is bigger than the brief thinks.** §10 lists 12 pages. The app has **18 nav views plus Settings**. Missing from the brief: Monthly, Goals, Insights, Stats, Collections, Reading, Settings. Settings alone is 5 tabs and 61 kB. Realistic scope is ~1.5× what's written.
- [ ] **H7 · Already shipped — don't rebuild.** The brief asks for six things that landed in PRs #77–#79 last session: global `:focus-visible` ring, the `prefers-reduced-motion` block (§9's "non-negotiable" snippet is already in `index.css`), one Button system with variants, ⌘K command palette, `aria-label` on every icon-only button, motion duration/easing tokens. Reconcile against what exists rather than writing them twice — the brief's ring spec and the shipped one differ, so pick a winner.
- [x] **H8 · DONE: kitchen sink written in TSX.** Reference files are `.jsx` + plain `.css`; the repo is TypeScript with `tsc -b` in CI. `ui.jsx` and `KitchenSink.jsx` need porting to `.tsx` with real prop types before they compile.
- [ ] **H9 · `framer-motion` is not a dependency.** §9 allows it for springs. Adding it is ~34 kB gzip on a bundle already 45 kB over budget (B4). The spring easing is already in `tokens.css` as `--spring` — CSS may be enough. Decide before installing.
- [x] **H10 · Step 0 audit — DONE → `docs/redesign/09-redesign-audit.md`.** Every view measured, every token layer located, migration costed by cluster. Headline: **the brief's premise that primitives don't exist is wrong** — 6 of the 7 it plans to extract already exist and are adopted in 23/25 views. Real scope is narrower (tokens, type, weight, 188 raw buttons in 8 hot files) but the page count is **25, not 12**. Remaining steps 1–7 stay blocked on H1–H4 below.
- [x] **H12 · RESOLVED: the scale is in rem, FONT-1 lives.** The brief's scale is `32/22/17/15/13/11` in px. FONT-1 ships a global S/M/L/XL text-size setting that works by scaling the rem root (with `.fig-fixed` counter-scaling so charts stay put). **Fixed px in `tokens.css` breaks it.** Either the type scale goes through rem, or the font-size setting dies. Also: none of the 6 target values map cleanly onto Tailwind's scale (each is 1–2px off), so every one needs a theme extension. **Blocks step 1.**
- [x] **H14 · Dawn can't carry three text tiers — DECIDED: collapse.** Computed across all five themes: the third tier works comfortably in the three dark themes (`overlay2`, 5.6–6.1:1) and narrowly in latte (`#6b7075`, 4.74:1). Dawn's cream surfaces leave a band barely one step wide — the best warm candidate `#7a6e5d` lands at **4.52:1, two hundredths above the floor**, so any future surface tweak breaks it silently. **Shipped as a collapse to the secondary tier: dawn renders two text tiers, not three.** Override if you'd rather take the fragile value.
- [x] **H15 · DECIDED: added a 7th step, `micro` (10px).** The audit's 814 count only caught *named* classes. Including bracketed sizes the real total is **955 sites**, of which **`text-[10px]` ×88, `text-[11px]` ×45 and `text-[9px]` ×8** are smaller than `caption` (11px), the smallest step in the agreed scale. They cluster in dense data surfaces — Trackers 17, Reading 6, Insights 6, Coaching 6, MatchupCards 6. Mapping them up to `caption` makes 141 pieces of text **larger** in exactly the layouts tuned to be tight. Options: (a) add a 7th step below caption (`micro`, 10px) for data-dense surfaces, (b) let them round up to `caption` and accept the density change, (c) leave bracketed values in place for chart/grid internals and exempt them from the DoD. **(a) is my recommendation** — it's one more token and it keeps the rule honest, versus (c) which puts 141 sites permanently outside the system.
- [x] **H16 · DECIDED: role-based mapping — the two dominant tiers grow 1px.** 735 of the 814 named sites are just these two. The app's de-facto body size is `text-sm` (14px, 337 uses) with `text-xs` (12px, 398 uses) beneath it — so **the app currently runs a full step smaller than the brief's scale**, and `body` (15px) would go essentially unused under the audit's literal mapping. Two readings: **(i) preserve density** — `xs→caption`, `sm→label`, everything shrinks ~1px and `body` stays unused; **(ii) implement the brief's intent** — `xs→label`, `sm→body`, nearly every string grows 1–2px and the app gets the comfortable 15px reading size the scale was designed around, at the cost of re-tuning dense layouts. (ii) is what the brief asks for; (i) is what the current app is. Your call — it changes how every screen looks.
- [ ] **H13 · Audit's recommended plan changes** (detail in §8 of the audit doc): move the shell from step 7 to step 2 (it sets width/nav/top-bar for every page, so doing it last re-touches everything); rewrite the hex definition-of-done check to exclude the token files (it currently flags the token layer itself, 255 of 392 matches); mock the 820px column on one view before committing to a 40% narrowing app-wide; budget the accent-inflation pass separately since no tool can measure it.
- [ ] **H11 · Commit `docs/new/`?** (still open) Currently untracked and not ignored, so it'll follow you into any commit that stages broadly. Track it as the design source of record, or move it out of the repo.

---

## Suggested order, if you want one

1. **A2, A3** — clean the working tree first, so nothing else is confused by it.
2. **A1** — get the 9 UI commits merged before they rot. Do this **before** any redesign work; the redesign touches the same files and merging afterwards would be a conflict marathon.
3. **B1, B2** — the only bug a real user would actually hit.
4. **H1–H4, H10** — settle the redesign's one-way doors. Nothing else in H can start until the stack, the contrast values, the fonts, and the theme question have answers.
5. **H10 step 0** — the audit table. No code, and it sizes the real job.
6. **C1–C5** — lint debt in one mechanical pass; all 17 gone. Good filler while H is being decided.
7. **D1, B3, B5** — small cleanups.
8. Then the redesign proper, or pick from **E** / **F** by what you want the product to do.

---

## J. Icon & button system — Stage 0 done, Stage 1 needs a go-ahead

Full spec + the Stage 0 audit: **`docs/design/ICON-BUTTON-SYSTEM.md`**. Three decisions
are settled and not up for relitigation: Phosphor icons with weight (not colour)
as the active signal, one **tonal** loud button per screen (no solid accent fill
anywhere), and shadcn controls with the variants rewritten.

**Verification rule for every stage: all five themes — mocha, latte, neon,
vscode, dawn.** Not mocha plus a spot check. Three themes redefine the accent
(dawn's is an *amber*), two invert surface polarity, and dawn renders two text
tiers where the rest render three. A wash that reads on near-black can vanish on
cream. Anything checked in mocha alone is unchecked.

- [x] **J0 · Stage 0 audit — DONE.** Headlines, all of which change the plan:
  - **24 routes**, not ~25. 21 nav rows (2 settings-gated), `gym` is an alias.
  - **The theme bridge already exists and runs the other way**: `index.css`
    defines shadcn's vars *from* Catppuccin, and `tokens.css` defines the
    purpose layer *from* those. Adding the spec's `shadcn-bridge.css` would give
    the same variables two definitions. Recommend extending the existing layer.
  - **The Stage 1 hazard does not apply** — themes are already on
    `:root[data-theme=…]` on `documentElement`, so a `:root` bridge resolves.
  - **`--text-3` already clears 4.5:1 in all five** (4.74–6.55:1). That stage is
    done; dawn is the known exception that renders two tiers, not three (§H14).
  - **Tailwind v4, no config file, zero `.jsx`** — install with TypeScript, and
    the "content globs" question does not apply.
  - **Cost is bigger than the spec assumes:** lucide is imported in **85 files**
    at **16 distinct px sizes** (none rem, so none track the font-scale
    control); the `Button` cva has **8 sizes** against a target of 3; there are
    **10 distinct radii** against a target of 3; and **37 solid-accent buttons**
    (8 explicit `variant="default"` + 29 bare `<Button>`) are what decision 2
    deletes.
- [x] **J1 · Stage 1 — DONE. Tokens extended, not bridged twice.** All four open
  questions answered "go with the recommendation". Added `toggle-group`,
  `toggle`, `command` (+ `cmdk`); added the wash (oklab 14% / 20% hover), the
  danger wash, three radii (8/14/pill) and three control heights (28/36/44, in
  rem). Verified in **all five themes** on the rendered kitchen sink.
  - **The finding:** a tonal primary puts the accent *as text* on the accent *as
    a wash* — which failed AA in latte (4.39:1) and dawn (4.07:1), and the
    destructive equivalent failed in latte, vscode and dawn (3.80–4.28:1). §I1
    arrived early. Fixed at the token: `--color-brand-text` and
    `--color-danger-text` are per-theme, so nothing downstream has to remember.
    Everything now measures **5.05–7.00:1**.
  - Wash visibility ΔE 10.4–16.4 across the five, so no theme needed a local
    percentage override.
  - `shadcn add` cannot resolve this repo's `@` alias (solution-style root
    tsconfig, no `paths`) and writes to a literal `@/` folder. Files copied by
    hand; `@/` is gitignored + eslint-ignored as a reference copy.
- [x] **J2 · Stage 2 — DONE. lucide → Phosphor, behind one wrapper.** 85 files,
  397 JSX icons converted by codemod (`scripts/codemod/`, kept because it
  documents the 144-glyph mapping better than a diff), plus 19 dynamic-glyph
  sites by hand. `components/icons.ts` is the only importer of Phosphor;
  `components/Icon.tsx` owns size (three steps, **rem**) and state (**duotone
  when active, regular at rest** — never a colour change).
  - Verified in **all five themes**: active glyph = 2 paths with an opacity
    layer, resting = 1 path, at 1.125rem, in each theme's `--color-brand-text`.
  - Rating stars and the important marker dropped `fill` for `active`, so state
    reads as weight like everywhere else. `VideoLink`'s px `size` prop became a
    scale step.
  - The five vendored shadcn primitives point at the registry too, so the app
    ships one icon library. Caveat: `shadcn add` reintroduces lucide imports in
    anything it regenerates.
  - **Cost, flagged not hidden:** the icon set is 413 kB raw / 93 kB gzip in its
    own chunk. Phosphor ships six weights per glyph and two are used, so ~2/3 is
    unshakeable with this package layout. Decide in J6 whether to trim the
    vocabulary or generate a two-weight local build. Relates to **B4**.
- [x] **J7 · Weight & alignment contract — `docs/design/LAYOUT-WEIGHT-ALIGNMENT.md`.**
  Every card and component gets a weight (1 primary / 2 working / 3 quiet) and
  an explicit side: **left is identity, right is state and actions**. Applied
  already: `EntryRow`'s `!` moved out of the left gutter into one right-hand
  cluster with `×` (the log gets that indent back on every row), and **Today is
  now three weighted columns** — full-width command band, log at two of three
  tracks, tap-to-log and quiet cards in the third.
- [x] **J8 · Stickers ("Decorate the day") removed — including saved data.**
  Confirmed destructive: the Today card, the Monthly day-cell strip, the store
  actions, the demo seeding, the type field and `StickerBar.tsx` are gone, and
  `migrate()` strips `stickers` from any journal it loads. Stickers placed
  before this upgrade survive only in backups taken before it.
- [x] **J3 · Stage 3 — DONE (except the ToggleGroup rebuild).** Four variants
  (`primary` tonal / `secondary` / `ghost` / `danger`), three heights in rem
  (28/36/44), one radius token, no shadows. All 240 call sites migrated:
  `default`→`primary` (31 solid fills gone), `outline`→`secondary`,
  `link`→`ghost`, `destructive`→`danger`. Default variant is now `secondary`,
  so a bare `<Button>` can no longer become an accidental primary.
  - Selection state (Trackers type / time-of-day) demoted from the solid
    variant to wash-on-`secondary` — selection is not the screen's action.
  - `src/lib/onePrimary.ts` warns in dev when a view mounts two primaries,
    counting *mounted* components rather than grepping source.
  - **Bug found and fixed by measuring, not reviewing:** tailwind-merge cannot
    distinguish custom `text-label` (size) from `text-brand-text` (colour), so
    a small primary rendered in the foreground colour. Sizes now use
    `text-[length:…]`.
  - **`Segmented` is now Radix `ToggleGroup`** (same API, ~30 call sites
    unmoved). Roving focus is off because with it on every item computed
    `tabIndex: -1` — the control could not be tabbed into at all. Deselect is
    refused; the selected colour is inline, bound to `--brand-text`, because the
    vendored `toggleVariants` ships a competing `data-[state=on]:text-*`.
    Its filled grey track became a hairline: the wash had been stacking on a
    lighter base and vscode measured **4.63:1**, 0.13 above the floor. Now
    7.00 mocha · 5.94 neon · 5.86 vscode · 5.49 dawn · 5.35 latte.
  - **`Stepper` is deliberately not on `ToggleGroup`** — a toggle group picks
    one of a set; a stepper nudges a number, with hold-to-repeat and a typing
    escape hatch. Its ± controls do go through `Button`.
  - Radius overrides are gone (the codemod removed 17 on buttons).
- [x] **J4 · Stage 4 — DONE.** `/kitchen-sink` now carries its own five-theme
  switcher and S/M/L/XL text-size control, both driving the real settings (a
  faked switch would hide the §I2 palette desync). Swept **5 themes × 3 scales
  = 15 combinations**: 0 page overflow, 0 clipped buttons, 0 card overflow, and
  heights scaling 25/32/40 → 28/36/44 → 35/45/55, which is the rem sizing
  proving itself.
- [x] **J5 · Stage 5 — DONE except per-view container tiers.** Today (weighted three columns, §J7) and the
  copy rules are done; the per-view container-tier and hex-literal work is not.
  - **Empty states** are invitations now, not status reports: eleven bare "No X
    yet" strings name the action instead ("Log a workout to see which splits you
    actually train").
  - **Error copy** says what happened *and* what is still true — and Drive's
    eight blocking `alert()` calls became toasts, which also stops a modal
    freezing the in-browser review loop.
  - **Codemod damage repaired (twice).** The lucide→Phosphor rename hit *prose*:
    five strings shipped as "MagnifyingGlass your Drive…" and "PersonSimpleRun
    layout", then three more surfaced later — "Repeat last" was rendering as
    "ArrowsClockwise last" in Fitness and Pickleball. The second batch hid from
    my own grep because it skipped lines containing `as={`, which is exactly
    where a glyph sits beside its label. Both the hazard and the rule are now in
    the design-system gate.
  - **Emoji-as-chrome retired** (you caught this): time-of-day slots, training
    splits, avoid markers, streak flames and WMO weather codes all map to glyphs
    via `components/glyphs.ts`. Habit/collection emoji, achievement badges,
    `EmojiScale` and celebration copy stay — there the emoji is content.
  - **Hex classified, not counted:** 5 real bugs fixed (three chart tooltips
    pinned to Mocha stayed near-black on latte/dawn; two crust literals). The
    rest is data — theme-swatch previews, the Google brand mark — and is exempt
    in the gate, with the reason written down.
  - **Still open:** per-view container tiers.
- [x] **J6 · Stage 6 — DONE, and now enforced.** `scripts/check-design-system.mjs`
  fails CI on: lucide imports, direct Phosphor imports, glyph names rendering as
  labels, px icon sizes, retired button variants, off-token radii, emoji in the
  fixed vocabularies, and hardcoded colours. Writing it found six `rounded-xl`
  stragglers the radius codemod had skipped. `scripts/a11y-axe.mjs` runs axe over
  eight views (0 serious, 0 moderate) and refuses to trust a view that did not
  render. Earlier notes: 0 lucide refs, 0 Phosphor imports
  outside the registry, 0 px icon sizes, 0 px font sizes, 0 solid-accent
  buttons, exactly 3 control heights, and the ten radii collapsed to three
  (`card` ×144, `pill` ×143, `control` ×137) by codemod.
  **Not cleared, with reasons in the doc:** 34 side-specific/geometry radius
  stragglers; ~170 hex literals that are mostly *data* (theme swatch previews,
  chart palettes, habit colour pickers) and need carving out before the check
  can be a gate; ~174 deliberately-raw `<button>`; `Segmented`/`Stepper` not yet
  on `ToggleGroup`.

---

## I. Contrast & theme — parked 2026-08-02 (do not start without a decision)

Measured, not started. Two separate things, don't conflate them:

- [ ] **I1 · Semantic accent colours fail AA as text.** In latte, measured over
  757 real text nodes: green `#1e8e3e` at 3.99:1, orange `#e8710a` at 3.09:1,
  blue `#1a73e8` at 4.27:1, and any accent-on-its-own-wash pill at ~1:1
  (e.g. `#f29900` on `rgba(242,153,0,0.13)`). These are status colours used as
  *text*, which is the part that has to clear 4.5:1 — the same class of bug the
  earlier session fixed for the muted greys. Needs a per-theme tuned set of
  "accent, but legible as text" values, like `--fg-3` got.
- [ ] **I2 · `cat()` does not follow a direct `data-theme` change.** Setting the
  attribute on `<html>` repaints CSS surfaces but leaves the JS palette on its
  previous theme, so inline `style={{ color: cat(...) }}` renders *latte
  foregrounds on mocha surfaces*. Via Settings the store calls
  `setActiveTheme`, so the normal path is fine — but any other way of changing
  the attribute silently desyncs. Worth a guard (subscribe to the attribute)
  rather than relying on every caller remembering.

Note: this also means **any earlier "N low-contrast nodes" figure in this file
or the build record was measured through a desynced palette** and overstates the
problem. I1 above is the re-measured, trustworthy version.

---

## K. The fold — ✅ DONE (branch `feat/collapsible-header-ux`, 2026-08-03)

Full record: `docs/design/COLLAPSE-PATTERN.md`. Decisions: D-42, D-43, D-44.

- [x] **K1 · The whole header folds a card, not just the caret.** An 18px chevron
  is a miss-prone touch target and a header that answers in one corner reads as
  broken. The caret stays a real `<button>` with `aria-expanded` — it is still
  the accessible control; the header click is a pointer convenience. Interactive
  content in a card's `right` slot stops propagation, or "Mark all" would collapse
  the card mid-click. Cards that already own an `onClick` keep the caret-only
  target.
- [x] **K2 · One caret rotated, bodies fade in.** `.caret-turn` / `.collapse-in`
  in `src/index.css`, built on the existing motion tokens — no new durations or
  curves. Close is deliberately instant: the body unmounts while closed and the
  collapsed-by-default cards carry real weight. Both opt out under
  `prefers-reduced-motion`.
- [x] **K3 · Four section primitives became two.** Deleted
  `components/pickleball/Section.tsx` (copy three) and Settings' `Disclosure`
  (copy four); moved their 9 call sites, plus 5 more open-coded inline sections
  (Challenges archived, Collections People + Auto-pages, Monthly analytics, Plan
  Setup), onto `CollapsibleSection`/`QuietSection`. A fifth private copy went in
  F1. Both primitives gained optional controlled `open`/`onOpenChange`.
- [x] **K4 · Two cards had dead titles.** `PenaltyCard` and Gym's "Today's
  session" hand-rolled a caret into `right` instead of using `Card collapsible`,
  which is exactly why clicking their titles did nothing. Both on the shared fold
  now, in controlled mode.
- [x] **K5 · Six typographic folds found on the second pass.** Coaching week +
  technique rows, Home Workout history, Pull-up formats, Trackers add-habit +
  category rows drew `▸ ▾ ▴` in the mono face, so they matched neither the
  caret-icon grep nor the `aria-expanded` grep. They rotate now and each gained
  the `aria-expanded` it never had. **Lesson: an audit keyed on how something is
  drawn misses anything drawn another way.**
- [x] **K6 · Plan stopped reserving a column for a card that usually isn't there.**
  "Chronically deferred" is conditional, so the unconditional two-column masonry
  left ~800px empty for most journals. Grid now, second column only when that card
  exists, Migration takes a third column of tasks at `xl` when full width.
- [x] **K7 · Plan's Setup no longer folds, and suggests.** Two short cards people
  open the page to reach do not need a fold. Its Recurring card offers eight
  one-tap rule suggestions (added on tap, already-added ones greyed) instead of an
  empty text box.
- [x] **K8 · Demo data has a migration history.** The generator never migrated
  anything, so "Chronically deferred" — the card carrying the whole point of
  migration — was invisible in the demo. Three threads at 4/3/2 hops, so the badge
  shows all three of its colours.
- [x] **K9 · A critical a11y violation that had been shipping.** Unhiding Setup
  revealed neither `<select>` in the rule form had an accessible name. Fixed with
  `aria-label` on all three controls. **`npm run a11y` cannot scan inside a closed
  fold** — see the warning in `docs/design/ACCESSIBILITY.md`.

**Deliberate gap:** Trackers' category rows get the rotating caret but no body
animation — their body is a run of `<tr>`s, which cannot be wrapped in an
animating element without breaking the table grid.

---

## L. Fitness IA restructure — what's left after the pass (branch `feat/activity-registry`, 2026-08-03)

The restructure brief was worked through end to end. Everything below is what
was **deliberately not done**, plus what the pass turned up on the way. Nothing
here is a half-finished edit — the branch verifies green and the tree is clean.

> **Updated 2026-08-03 · `origin/main` is now merged into this branch**
> (`1aedf67`, local only, not pushed). ~110 conflict hunks across 38 files,
> resolved as *main wins page-level layout, this branch wins the content
> inside, shared primitives take both*. See `STATUS.md` for the per-file
> record. Two things this opened, both blocking a clean PR:
>
> - **L0a · PR #100's diff is 131 files.** Its base `feat/collapsible-header-ux`
>   is still 76 behind main, so the PR reads as if this branch authored all of
>   main. Merge main into #99 first, or retarget #100 to `main`. **Do this
>   before pushing.**
> - **L0b · #96 will force a second resolution.** `feat/today-ux` is still open
>   and touches `ui.tsx`, `App.tsx`, `Today.tsx` — the three costliest files
>   here. Expect to re-resolve them when it lands.
> - **`npm run a11y` has not been re-run since the merge**, which changed folds
>   and card headers. Re-run it with the new folds **open**.
> - **`FitnessHub.tsx` and `pickleball/Section.tsx` were restored from main**
>   after this branch deleted them. Nothing imports either — dead code until
>   wired up, or delete them again.

**Shipped, for context (do not redo):** Sport as a third mode with Pickleball
under it · content-left / form-right column swap, sticky, breakpoint at 960px
container · History above Analytics, Analytics expanded · every stepper replaced
with numeric inputs + a segmented 1–10 RPE · Effort and "How did it feel?"
promoted to fields, calories alone behind "More details" · `Body / Fitness`
breadcrumb · `?` and 💡 merged · ⌘K into the overflow · top bar down to four
visible controls · sidebar hairlines + Settings/theme/account pinned to the
bottom.

### Decisions parked — these need you, not me

- [ ] **L1 · The 1200px / 32px numbers.** The brief asked for `max-width: 1200px`
  and 32px horizontal padding. The page is on the existing `--container-wide`
  tier (**1180px**) with 24px padding from `#main`'s `sm:p-6`. Both are global
  tokens, so moving them restyles all 25 views for a 20px difference. Deliberately
  left alone. — *decide: move the tokens, or close this as won't-do*
- [ ] **L2 · The five-tab row (`Train · Programs · Progress · Recovery ·
  Coaching`).** Declined this pass, on your call. Commit `41f7469` had just
  deleted the Fitness tab row on the grounds that it mixed a container, an
  exercise, a routine, a sport and two support areas at one level; Coaching and
  Recovery are sidebar entries, Programs/Progress are companion links, and
  Pickleball is now an activity. Re-opening this means re-mixing those levels, or
  moving the Pullups and HomeWorkout surfaces into panels. — *reopen only with a
  decision on where those two surfaces live*
- [ ] **L3 · The five-item sidebar (`Day · Plan · Body · Mind · Insights`).**
  The brief's list does not match the real rail (15+ items in 6 groups). The
  *intent* — dividers, and preferences pinned to the bottom — shipped. Cutting to
  five destinations is a nav change well outside the Fitness page and would need
  a home for Trackers, Challenges, Focus, Collections, Reading, Monthly, Goals
  and Stats. — *decide before anyone starts it*
- [ ] **L4 · Book mode is the "outer card" the brief complained about.** The
  rounded frame wrapping the page is `.book` / `.book-inner`, a user setting
  (overflow menu → "Toggle book frame"), not page chrome. The contract pages are
  designed against a flat background. — *decide: leave it as opt-in, or have the
  page-contract views opt out of the frame*

### Found on the way — small, unowned

- [ ] **L5 · `StatBar` truncates the "Next up" fact.** On Cardio with the target
  met it renders `Target met — anything you li…` at 1440px. The fact strings are
  written in `views/Fitness.tsx` (`NEXT`), the truncation is `truncate` in
  `components/page/StatBar.tsx`. Either shorten the copy or let that one fact
  wrap.
- [ ] **L6 · `npm run a11y` cannot see the new "More details" disclosure.** It is
  collapsed by default, so the Calories field inside it was never scanned — the
  same blind spot that shipped a critical `select-name` violation in K9. Re-run
  the gate with it open before trusting the clean report. (Low risk: it is one
  labelled input.)
- [x] **L7 · The `sport` activity was relabelled `Sport` → `Other sport`** so it
  reads sensibly next to Pickleball inside the Sport mode. `normalizeActivity`
  still maps the legacy `'Sport'` string, and tests cover it, but no one has
  looked at a real journal that contains those rows.
  **Closed by COD-329, by removing the premise:** Pickleball is not offered by
  the Fitness form any more (`OWN_PAGE` — it has its own page, and logging it
  here wrote into a different collection), so "Other" distinguished it from
  nothing. The label is `Sport` again and "Sport · Tennis" reads better than
  "Other sport · Tennis" on every history card. The legacy mapping is
  untouched.

### Process traps this pass hit

- **`.claude/worktrees/today-ux` was serving 5191** while this branch was being
  worked in the main tree — the documented dev-server trap, live, and it is why
  the brief describes a Fitness page three commits out of date. That worktree's
  branch has no `src/components/page/` at all. 5191 has since been restarted from
  this worktree; the today-ux server is down if you still want it.
- **Two sessions edited this tree at the same time.** Builds caught half-written
  files twice (`NumField.tsx` mid-extract, `ModeCopy` mid-field-add) and reported
  errors that vanished on re-run. If a gate fails on something that looks
  impossible, re-run it before debugging it.
