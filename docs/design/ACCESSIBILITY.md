# Accessibility (a11y)

Target: **WCAG 2.1 AA**. This document records the current state and the gaps.

## Principles applied

- **Semantic HTML** — `nav`, `main`, `header`, `section`, `ul/li`, `table`,
  real `button` and form controls (not click-`div`s).
- **Keyboard operable** — every action is a focusable native control; visible
  focus rings via `focus-visible:ring-2 ring-mauve`.
- **Labels** — icon-only buttons carry `aria-label` (status cycle, delete,
  remove sticker, menu, prev/next). Inputs have associated `<label>` or
  `aria-label`.
- **Active state** — the current nav item sets `aria-current="page"` and is
  shown with both color and an accent rail (not color alone).
- **Reduced motion** — the page-turn animation is disabled under
  `@media (prefers-reduced-motion: reduce)`.
- **Theming** — Catppuccin Mocha (dark) and Latte (light); both chosen for
  readable contrast on text/subtext tokens.

## Contrast

| Pair | Theme | Notes |
|---|---|---|
| `text` on `base` / `mantle` | Mocha & Latte | AA for body text |
| `subtext0/1` on surfaces | both | AA for secondary text |
| `overlay0` hints | both | Used only for non-essential hints, kept ≥ 4.5:1 where it carries meaning |

Color is never the *only* signal: tasks use glyphs (`· ✕ > <`), events a ring,
important an `!`, dropped a strikethrough.

## Known gaps / backlog

| Gap | Severity | Plan |
|---|---|---|
| Recharts SVG charts lack text alternatives | Medium | Add an `aria-label` summary + a data table toggle for the mood/sleep chart |
| Sticker/emoji buttons announce raw emoji | Low | Add descriptive `aria-label` per emoji |
| Color-picker for habits relies on swatch color | Low | Add a name/label to each swatch |
| Empty states are no longer scanned | Low | The gate now seeds demo data, so it grades the *populated* app. Empty and populated are different UI; a second pass would cover both |
| `yellow` and `pink` unsolved in the light themes | Medium | latte `yellow` is **1.83:1** as text. Not a live failure — every call site was moved off it — but a trap for the next `cat('yellow')`. **COD-32**, a design call: the solver's answer collapses two steps of a three-step scale |

### Closed

| Gap | Closed by |
|---|---|
| No skip-to-content link | `AppShell` renders a visually-hidden `Skip to content` link as the first focusable element, targeting `<main id="main">` |
| Focus trap in modals | Radix (`ui/dialog`, `ui/alert-dialog`) traps and restores focus for dialogs built on it; every hand-rolled overlay (command palette, card enlarge modal, Stats enlarge, habit editor, habit detail, exercise detail, SOS overlay, onboarding tour) uses `useFocusTrap` — Tab cycles inside, focus returns to the opener on close |
| Month calendar cells announced as bare numbers | Each `Monthly` day cell carries an `aria-label` with the date, item count, mood and habit progress, plus `aria-current="date"` on today |
| Saves gave no announcement | Off-screen saves (weekly reflection, gym routine) fire a `notify.success` toast, which sonner announces politely |
| Six folds drew a state they never announced | The typographic disclosures (`▸ ▾ ▴`) in Coaching, Home Workout, Pull-ups and Trackers now carry `aria-expanded` — they had none, and matched neither the caret-icon nor the `aria-expanded` grep, so two sweeps missed them |
| Recurring-rule form controls unnamed (**critical**) | Neither `<select>` in Plan's rule form had an accessible name. Fixed with `aria-label` on all three controls — visible labels would break the row's "Take vitamins · task · daily" sentence |
| Activity grids conveyed data by colour alone | `DayGrid` was a `<div role="img">` with one summary label and per-cell `title` — `title` is not a reliable accessible name and is skipped entirely on touch. It is now a `<table>` with weekday row headers, week-start column headers and a visually-hidden per-cell label carrying the actual value. Headers are `sr-only`: the visual is a heatmap, not a spreadsheet. Fixes Stats and Trackers too, which share the primitive |
| `crust` foreground on neutral chips (**two sites**) | A colour picked as the light-on-dark half of a saturated fill was set unconditionally, so the neutral state of the chip was dark-on-dark: Coaching's week numbers and Recovery's milestone ladder — in both cases the numbers you are counting towards. Each now pairs a foreground with its own background. ~~Every other `cat('crust')` in the app already branches correctly (`complete ? crust : overlay0`), which is why only these two failed.~~ **That last sentence was wrong, and wrong in an instructive way — see below** |
| Automated axe-core checks | The `a11y` job runs `scripts/a11y-axe.mjs` on every PR — 5 themes on desktop, 2 on phone, plus Today's four surfaces (three times of day and the habit grid) and the companion views — **194 rows** a run |
| **The gate was grading an empty app** (**16 violations**) | `scripts/a11y-axe.mjs` seeded `{ settings }` and nothing else, so every card behind a `{rows.length > 0 && …}` guard — most of this app's analytics — was absent from the DOM and could not fail. It now loads `?demo=1` and **asserts the seed landed**. Arming it turned one green run into **16 serious `color-contrast` violations** across Challenges, Plan, Trackers, Stats and Strength, in four of five themes. All fixed; see the three colour rules below |

**Rule for new overlays:** if it is a `fixed inset-0` div rather than a Radix
dialog, it must call `useFocusTrap` (`src/lib/useFocusTrap.ts`). The hook
deliberately traps Tab only — no `focusin` guard — because these overlays open
Radix confirm dialogs that portal outside the trapped node.

**Rule for new folds:** the caret is a real `<button>` with `aria-expanded`, and
it stays the control even though the whole header is clickable — the header
click is a pointer convenience, never a `role="button"` div standing in for it.
Full pattern and inventory: `docs/design/COLLAPSE-PATTERN.md`.

> ⚠️ **The gate cannot see inside a closed fold.** `npm run a11y` scans the
> rendered page, so anything behind a collapsed section is simply not checked.
> Unhiding Plan's Setup surfaced a **critical** `select-name` violation that had
> been shipping for months. When you add or change a fold, re-run the gate with
> it **open**, and read a clean report as "clean for what was expanded".
>
> Use **`node scripts/verify-folds.mjs <view>`** — it loads `?demo=1`, opens
> every disclosure in three passes (opening an outer fold *mounts* inner ones
> that were not in the DOM), and re-runs axe at 1440 and 390. It reports how
> many are still shut, because single-select disclosures cannot all be open at
> once: read its result as "clean for what could be opened".

## The four ways this gate has lied

Each was found the same way — by making the gate look somewhere it had not been
looking — and each one produced real, shipped violations. They are listed
together because the shape repeats: **a clean report is a claim about what was
scanned, never about the app.** The fourth is the one that breaks that sentence,
because it is not a clean report at all.

| # | It could not see… | What it hid |
|---|---|---|
| 1 | **inside a closed fold** | a **critical** `select-name` in Plan's Setup, for months |
| 2 | **a page not on its `VIEWS` list** | Recovery, excluded on the belief it was behind an opt-in — `nofapEnabled` defaults to **true**, and adding it immediately failed on contrast |
| 3 | **a card that had no data to render** | **16** serious `color-contrast` violations, because the gate seeded an empty journal and most analytics is behind a `{rows.length > 0 && …}` guard |
| 4 | **its own navigation, once it had scrolled** | everything. It aborted at the second view having scanned **zero**, and exited 1 — so three sessions of red said nothing about whether anything was checked |

The seed is now **asserted**, not assumed: if demo data fails to load, the gate
exits 1 and says so. A gate that silently reverts to an empty journal prints the
same reassuring zero it printed for its whole existence.

### The fourth one, COD-202 — a red that carried no information

`BottomNav` and the top bar's section fold share `useHideOnScroll`, so the
phone's **only** navigation slides away on scroll-down. The gate scrolls
constantly — `openFolds()` on every page, `scrollIntoViewIfNeeded` on every tab
row — so by the time it looked for the next section, it measured the bar at
**y 845 in an 844px viewport**. Present, labelled, one pixel below the fold, and
by the only predicate that separates the real bar from the parked off-canvas
drawer, *off screen*. `goOrDie` called that a retired destination and killed the
run.

It read as intermittent because it depended on how far the previous surface had
been scrolled; adding Habits — the tallest — to `SURFACES` made it reliable,
which is why a long-fragile gate looked newly dead.

Two things fixed it, and the second is the one to copy into the next gate:

- `onScreen` scrolls back to the top before concluding a destination is gone,
  which is what a user does without thinking. It runs only where nothing was
  found, and **before** the `scrollIntoViewIfNeeded` recovery below it — that
  one scrolls *down* to a tab and would re-hide the bar it just revealed.
- **`goOrDie` now prints what it did find**: url, viewport, theme, every
  navigable control, near-matches and their boxes. Two hypotheses had already
  been tested and disproven against a message that said only "could not reach
  it"; the dump named the cause on the next run's first line.

The lesson is not about scrolling. **A gate's red must say what it saw.** The
other three lies here were silent greens, which is the famous failure; this one
was a loud red that was equally uninformative, and it cost more time than any of
them. Same reasoning applies to a crash that swallows the summary table —
**COD-208**, open: the exception escapes and the per-view rows never print, so a
reader cannot tell whether it checked nothing or everything.

**Rule for `role="img"`.** It *replaces* the subtree's semantics, so it belongs
on a canvas or an SVG plot and nowhere else. This app has now shipped it twice
on markup that already was the structure it described: on a `<ul>`, orphaning
every `<li>` (axe: `listitem`), and on the correlation matrix's scroll container,
overriding a real `<table>` whose `scope` headers could already say "Sleep,
Stress, r 0.41" cell by cell. In both cases the label was a good summary and the
mistake was making it the *only* thing announced — a `<caption>` or an adjacent
`sr-only` paragraph supplements the structure instead of replacing it. A second
trap rides with it: a `role="img"` wrapper is often also an `overflow-x-auto`
scroller, and a scroll container with no tab stop cannot be panned by keyboard
(axe: `scrollable-region-focusable`, serious).

## Colour rules, each learned from a shipped failure

**`cat('crust')` is not a foreground.** It is the light-on-*saturated* half of a
pair and is near-white in the light themes, so `crust` on a fill is correct in
Mocha and wrong in Latte and Dawn. **Use `onAccent(fill)`** — it picks the better
neutral per theme and pushes it to 4.6. That helper already existed, with two
adopters against **21** hand-written `cat('crust')` call sites; finishing the
migration fixed 7 of the 16. `PlateStack` carried the assumption in a comment —
`/* Catppuccin Mocha crust */` — i.e. right for one theme in five, out loud.

**Its partner mistake is `cat('overlay0')` as text on the neutral branch of the
same ternary** — **2.57:1** at 10px, four instances. Use `subtext0`. The two
together are why `complete ? crust : overlay0`, recorded in the table above as
the *correct* pattern, was in fact both bugs at once. When a ternary picks a
foreground per state, **both branches are a decision**.

**The accent-on-wash idiom is calibrated at `'22'`.** The accents clear 4.5 as
text on a **13%** wash of themselves. A `'33'` wash lifts the background toward
the text and puts it back under — latte's Plan pill measured **4.25**. One hex
digit, failing silently.

**And a wash has no solved foreground — `brand` is the only pair.** The rule
above says what the *ratio* needs; this says which two tokens may be paired at
all. `index.css` defines `--color-brand-wash` and `--color-brand-text`, picked
together per theme, **and nothing else of that shape** — so `text-teal on
bg-teal/15` is the idiom applied without the calibration that makes it work.
Measured on `ChipPick`'s selected chips, composited over the first opaque
ancestor:

| theme | green | yellow | peach | red |
|---|---|---|---|---|
| latte | 4.25 | **3.64** | 4.33 | 4.40 |
| dawn | 4.54 | **3.81** | 4.59 | 4.70 |
| mocha | 14.12 | 16.52 | 11.86 | 9.06 |

Seven of ten light-theme readings under 4.5, and `teal` and `peach` had shipped
that way at every call site they had. Neither gate can see it: `check-contrast`
reads token *values*, and a token over a wash of itself is not a token; axe
needs a resolvable background, and a translucent fill over a translucent card
is not one. **Move the foreground, never bleach the accent** — the text becomes
`fg-1` and the colour stays in the border and the fill. Worst of twenty
readings afterwards: **6.42**.

A colour *ramp* at rest (a row ordered by severity — easy → max) belongs in the
**border**, which is a graphic at 3:1 rather than text at 4.5. And the honest
comparison is not the floor, it is the border the app already ships:
`border-line-strong` on a chip measures **1.02–1.64** across the five themes,
against the ramp's 1.97–3.81 — so the ramp *improves* the boundary it is feared
to weaken. Measure both before arguing either.

**Resolve a computed colour through a canvas, never a regex.** Tailwind v4
emits `oklab(0.48592 -0.108732 0.067276 / 0.5)` for `border-green/50`, and
`colour.match(/[\d.]+/g)` reads those three numbers as if they were `rgb()` and
the alpha slot as noise. Two complete contrast tables were wrong that way
before anything caught it, and **the tell was four identical ratios for four
different tones**. `ctx.fillStyle = colour; ctx.fillRect(0,0,1,1)` over a known
ground makes the browser parse whatever syntax it is and hands back four bytes.
Same family as measuring a mid-fade blend or an inline style after a theme
switch: an arithmetically perfect number describing a pairing that exists
nowhere in the app.

**The palette is a gate now: `npm run contrast`** (`scripts/check-contrast.mjs`,
in CI). It replaced `solve-contrast.mjs`, which was advisory, carried its own
stale copy of the tokens, and had only ever covered the two light themes. The
gate checks two things statically:

1. **`src/index.css` and `src/lib/colors.ts` agree.** Every theme is written
   down twice — custom properties for Tailwind and CSS, a literal map for
   `cat()` and the chart libraries — and they had drifted in four places.
   vscode's `red` was the worst: `text-red` painted `#f14c4c` while
   `cat('red')` painted `#f57979`, on the same screen, decided only by whether
   the call site used a class or an inline style.
2. **Every accent clears 4.5:1 as text** on the card, the page and the raised
   surface. Not 3.0-for-fills: the palette cannot know how it will be used, and
   the next `style={{ color: cat(x) }}` is one commit away.

**Why static, when there is an armed axe gate.** Because axe grades what
rendered. Latte's `yellow` was **2.02:1** — failing even the 3.0 non-text floor
— through every green a11y run this project has printed, because the only place
it renders is one branch of Plan's `count >= 4 ? red : count >= 2 ? peach :
yellow` and the demo seed only ever produces counts of 2, 3 and 4. **A branch
the seed never takes cannot fail.** Latte and dawn were also missing
`rosewater` and `flamingo` entirely, inheriting Catppuccin's near-white pastels
at **1.14:1** and **1.31:1**, while Trackers seeds a habit in each.

## How to test

- **Keyboard:** Tab through the whole app; every control reachable and operable;
  focus always visible.
- **Screen reader:** VoiceOver/NVDA — nav items announce label + current page;
  buttons announce their `aria-label`.
- **Zoom:** 200% browser zoom must not clip content (layout is responsive).
- **Reduced motion:** enable OS "reduce motion" → no view animation.

## Owner

a11y is owned by the maintainer; this file is the running checklist. PRs that add
UI must keep these guarantees (see `docs/prompts/01-add-feature.md`).

**Rule for heatmaps and day grids:** they are `<table>`s with row and column
headers, and every cell carries its value in text. Colour is never the only
channel. Cells are deliberately **not** tab stops — a 12-week grid is 84 cells,
and making each focusable puts 84 stops between the grid and the next control,
which is a focus trap by another name. Screen readers reach them through table
navigation, which is what the headers are for.

**Rule for the gate's view list:** `scripts/a11y-axe.mjs` visits a fixed list,
and a gate that does not open a page cannot vouch for it. Add new surfaces to
`VIEWS`. Recovery was left out once on the reasoning that it sits behind an
opt-in setting — `nofapEnabled` defaults to **true**, so it had been reachable
all along, and adding it immediately surfaced a serious contrast failure. Argue
from the rendered page, not from the shape of the code.

