# Design audit: color, type and motion (2026-12-22)

The round two redesign is built, and its tokens had drifted in three places:
the section colors did not share a lightness, the motion had 11 durations and
6 curves, and the type scale had steps the brief does not name. This pass
measured the running app, then changed tokens and shared styles only. No page
file changed.

Rationale for each change is here so it can be folded into `DESIGN.md`.

## How it was measured

| Item | Value |
|---|---|
| App | `npx vite` on 127.0.0.1:5351, `?demo=1` journal |
| Pages | Today, Plan, Strength (`gym`), Program, Nutrition, Mindset, Recovery, Insights, Settings |
| Widths | 1440x900, and 390x844 with touch (a Playwright viewport, not an iframe: `useDevice()` reads the width, so the phone layout is the same) |
| Themes | cadence, clay, mocha, latte for the page walk; all eight for the token ramp |
| Theme switch | `settings.theme` written into `localStorage['bujo:data']`, then a reload |
| Probes | scratchpad `design-audit/audit.mjs` (text on ground, type, spacing, motion), `ramp.mjs` (neutral ramp per theme), `verify.mjs` (focus ring, sheet, reduced motion, figures) |

A text pair is the element's own text node: its colour with every ancestor's
opacity applied, composited over the first opaque ancestor ground through a
1x1 canvas (Tailwind v4 emits `oklab()`; a regex over it reads garbage).
72 page loads before, 72 after.

## Top findings

| # | Finding | Measured | Fixed here |
|---|---|---|---|
| 1 | Clay's filled button text under AA | crust `#ece9df` on `#a8502c`: **4.49:1** on Program "Log workout" and Nutrition "Add food" (phone) | yes, 5.46 |
| 2 | Every section chart bar under the 3:1 a graphic needs | `mid` on the light card **2.48 to 2.83**, on the page **2.25 to 2.56** | yes, 3.2 to 3.6 |
| 3 | Section deep colors at five different lightnesses | oklch L **0.293 to 0.433**; header-tab contrast spread 5.01 to 7.83 | yes |
| 4 | Two bottom-sheet animations, the wrong one wins | two `@keyframes sheet-up`; every sheet rose 12px at 180ms, not from the edge | yes |
| 5 | 11 durations and 6 easing curves in use | 0.1 to 0.6s; Tailwind's own curve on 728 transitions | yes, 5 and 3 |
| 6 | Cadence's fg-2 and fg-3 are one tier | L 0.476 and 0.512, 6.58 and 5.65:1 on the card | yes |
| 7 | Cadence hairline equals the hover ground | both `#e4e9e7`: a divider vanishes in a hovered row | yes |
| 8 | `sky` is `blue` in latte and cadence | both `#165fc1`, dE 0: habit colours 8 and 9 identical | yes |
| 9 | Cadence focus ring is violet on hand-rolled controls | global rule read `--color-mauve`, shadcn parts read `--ring` (section deep) | yes |
| 10 | Tailwind transitions ignore reduced motion | 19 per-rule reduced blocks; none covers `transition`, `transition-colors` | yes, global net |
| 11 | Type steps off the brief | cadence titles 22 (header 24), numbers 32, answer 40 | yes, 24 / 30 / 36 |
| 12 | Spacing off the 4px grid | 7 of 17 values, **521 of 1604 uses (32%)**: 6px ×176, 2px ×173, 3px ×72, 10px ×18 | COD-707, below |
| 13 | SideRail links focus in `currentColor` | 5 of 25 tab stops on Today drew `#495651`, not the ring | no: shell file |

Disabled controls (`opacity-40`/`-50`) measured 1.78 to 2.75:1 on every theme
("Save check-in", "Move to today", "Undo"). WCAG exempts a disabled control,
so this is noted, not changed.

## Color

### Section colors, harmonised in OKLCH

Every chromatic `deep` now sits at L 0.41, every `soft` at L 0.95, every
`mid` at L 0.62. Hue is kept; chroma is as high as each hue allows at that
lightness (green and orange run out of sRGB first). Insights stays neutral,
its deep at L 0.35, so it reads as heavy as the four colours beside it.

| Section | deep before / after | soft before / after | mid before / after |
|---|---|---|---|
| Today | `#1f3a8a` L .379 / `#2a448d` L .41 | `#e8edfb` / `#e8effe` | `#8fa3dd` L .722 / `#6d85bd` L .62 |
| Plan | `#7c3d00` L .433 / `#723905` | `#fbeedd` / `#fdeade` | `#c9996a` L .717 / `#ae7853` |
| Body | `#0b5a48` L .419 / `#075846` | `#e0f1ec` / `#e2f3ed` | `#6fae9b` L .702 / `#539581` |
| Mind | `#4a2a8a` L .384 / `#4f368b` | `#eee8fb` / `#efecfe` | `#a993d8` L .708 / `#887bba` |
| Insights | `#20302b` L .293 / `#2f3e39` L .35 | `#e7ecea` / `#eaf0ee` | `#8a9e97` L .681 / `#768c84` |

`npm run contrast`, worst text pair per theme (header, button, text on soft,
text on card, header tab on hover):

| | Today | Plan | Body | Mind | Insights |
|---|---|---|---|---|---|
| before, every theme | 6.00 | 5.08 | 5.01 | 6.12 | 7.83 |
| after, light themes | 5.43 | 5.42 | 5.15 | 5.54 | 6.48 |
| after, dark themes | 5.36 | 5.34 | 5.06 | 5.48 | 6.48 |

The worst pair rose (5.01 to 5.06) and the four chromatic sections now sit
within 0.42 of each other instead of 1.11. `mid` as a bar: 3.2 to 3.6 on the
light themes, 3.4 to 5.1 on the dark ones. Both palette copies changed
(`sections.css`, `lib/colors.ts` `SECTION_COLORS`), and the cadence swatch in
`lib/themes.ts`.

### Neutral ramp per theme

oklch L, from `ramp.mjs` (computed values in the running app):

| Theme | page | card | inset | hover | fg-1 | fg-2 | fg-3 | fg-3 on inset | fg-3 on hover |
|---|---|---|---|---|---|---|---|---|---|
| cadence | .965 | 1.000 | .965 | .930 | .233 | .476 to **.44** | .512 | 5.11 | 4.61 |
| clay | .982 | 1.000 | .948 | .925 | .268 | .483 | .483 | 5.56 | 5.18 |
| latte | .982 | 1.000 | .963 | .936 | .248 | .498 | .543 | **4.49** | **4.15** |
| dawn | .966 | .994 | .938 | .901 | .323 | .507 | .507 | 4.87 | **4.35** |
| mocha | .220 | .275 | .358 | .418 | .879 | .751 | .687 | **3.88** | **3.03** |
| neon | .152 | .211 | .311 | .384 | .932 | .714 | .636 | **3.79** | **2.85** |
| vscode | .239 | .293 | .371 | .431 | .870 | .773 | .696 | **3.82** | **2.97** |
| claydark | .268 | .320 | .406 | .470 | .942 | .814 | .715 | **3.57** | **2.71** |

The ramps step in the right direction everywhere. Two changes, both cadence:

| Token | Before | After | Why |
|---|---|---|---|
| `subtext0` = `overlay0` = fg-2 | `#53605b` L .476, 6.58:1 | `#495651` L .44, 7.68:1 | fg-2 was 0.036 from fg-3, two tiers that read as one. Now the Toss rhythm: 16.7 / 7.7 / 5.7 on the card. fg-3 cannot go lighter: it is 4.61 on hover already |
| `--border-hairline` | `#e4e9e7` (= hover) | `#dde3e0` L .91, 1.30:1 | a divider equal to the hover ground disappears under the pointer |

Not changed, a gap: fg-3 is under 4.5 on the inset ground in latte and all
four dark themes. `tokens.css` promises fg-3 on page and card, and on those it
holds. No fg-3 text on an inset ground was found on the nine pages, so this
is latent. Fixing it means lifting fg-3 into fg-2 (dark themes) or darkening
the inset, which costs the control fill its 1.42 lift.

### Accents and fills

| Change | Before | After | Why |
|---|---|---|---|
| clay `--primary-foreground` | crust `#ece9df`, 4.49 | `#ffffff`, 5.46 | finding 1 |
| latte, cadence `sky` | `#165fc1`, the same as `blue` | `#006d91` (H 230), 4.62 worst ground | finding 8. Consecutive `HABIT_COLORS` sky/blue dE 0 to 9.3; teal/sky 7.8. Urge-tag scale 5.7 to 9.4 |
| focus ring | `var(--color-mauve)` | `var(--color-ring)` | identical in seven themes (`--ring` aliases mauve). In cadence it is the section deep, 10.3:1 on the card. Measured: 16 of 21 non-banner tab stops on Today draw `#2a448d` |
| selection | 30% primary wash | unchanged | in cadence it already follows the section |

Chart series order: `HABIT_COLORS` runs the hue wheel in order, so a new
habit gets its neighbour's hue (cadence dE: red/peach 8.2, green/teal 7.5).
The list is also the picker's swatch order, where a wheel is right. Left as is;
an assignment order that skips around the wheel belongs in the habit form.

### New gates in `scripts/check-contrast.mjs`

| Gate | Floor | Armed |
|---|---|---|
| Section 4: `mid` against the card and the page, every theme | 3 | the old mids measure 2.25 to 2.83, so the old palette fails it |
| Section 5: `--primary-foreground` on `--primary`, every theme but cadence | 4.5 | failed on clay (4.49) before the fix |

## Typography

Measured on cadence, 1440, nine pages, 525 text nodes:

| | Before | After |
|---|---|---|
| sizes in use | 13 ×160, 15 ×308, 19 ×12, 22 ×40, 32 ×5 | 13, 15, 19, **24**, **30** (same counts) |
| answer step | 40 / 1.02 | 36 / 1.1 |
| display (numbers) | 32 / 1.15 | 30 / 1.15 |
| title | 22 / 1.25 | 24 / 1.25, the header title's size |
| distinct size/weight/leading/tracking combos | 32 | 32 |
| weights | 400 ×256, 500 ×132, 600 ×100, 700 ×37 | unchanged |

The cadence scale is now 13 / 15 / 19 / 24 / 30 / 36, a step of about 1.25
above body, which is the brief's. Other themes keep 40 / 32 / 22 and their
desktop density tier (body 14, heading 16).

Tracking per step, in `tokens.css` `@theme`, every theme:

| Step | Tracking | Measured after (cadence) |
|---|---|---|
| answer | -0.025em | |
| display | -0.02em | |
| title | -0.015em | 24px titles at -0.36px; 9 with a call-site `tracking-tight` keep -0.6px |
| heading | -0.01em | |
| body and below | the face's own | |

Before, one 22px title was `normal` and the next -0.55px, decided call site by
call site. A `tracking-*` class still wins over the token.

Tabular figures: `.text-answer` and `.text-display` now set
`tabular-nums` in `@layer base`, `.num` or not. Measured in Figtree at 30px:
"1111" is 47.2px proportional and 72.4px tabular, "0000" 74.5 and 72.4, so a
count that ticks does not move its neighbours.

Not changed, in page classes: 13px text draws at four line heights (18.85,
20.15, 16.25, 17.55px) because call sites add `leading-*`; and four weights are
in use where the `b, strong` comment in `index.css` still claimed two. That
comment now says what renders.

## Spacing

17 distinct padding, margin and gap values on the nine pages, 7 off the 4px
grid: 6px ×176, 2px ×173, 3px ×72, 10px ×18, 14px ×6 (cadence, 1440). They
come from `gap-1.5`, `py-0.5` and arbitrary values in page and feature files,
which this pass does not own. Tailwind's `--spacing` is one multiplier, so a
token cannot snap them; the fix is a sweep of `gap-1.5` to `gap-2` and
`py-0.5` to `py-1` per page, measured for clipping. No vertical rhythm tokens
were added: a token nothing reads is scaffolding.

## Motion

| | Before | After |
|---|---|---|
| durations in use | 11: 0.1, 0.13, 0.15, 0.16, 0.18, 0.2, 0.22, 0.28, 0.4, 0.5, 0.6s | 5: **0.12, 0.2**, and 0.15 / 0.5 / 0.6s from page-file classes |
| curves in use | 6, Tailwind's `(0.4, 0, 0.2, 1)` on 728 and `ease` on 420 | 3 |
| page enter | 400ms, stagger 45ms to 270ms (670ms to settle) | 200ms, stagger 30ms to 120ms (320ms) |
| bottom sheet | `sheet-up 0.18s`, 12px fade (two keyframe rules) | `sheet-up 0.2s`, from the edge (one rule) |
| reduced motion, Today phone | 19 per-rule blocks, Tailwind transitions uncovered | all 43 transitioned elements at 0.01ms |

The tokens (`index.css`, motion block):

| Token | Value | For |
|---|---|---|
| `--dur-instant` | 60ms | the press going down |
| `--dur-quick` | 120ms | hover, colour, press release, every Tailwind `transition` |
| `--dur-ui` | 200ms | disclosure, sheet, toast, tab, caret, modal, page enter |
| `--dur-slow` | 320ms | decoration nobody waits on: bar grow, celebration |
| `--ease-standard` | `cubic-bezier(0.2, 0.8, 0.2, 1)` | state changes (already on 832 transitions) |
| `--ease-emphasis` | `cubic-bezier(0.22, 1, 0.36, 1)` | arrivals |
| `--ease-overshoot` | `cubic-bezier(0.3, 1.4, 0.5, 1)` | a confirmation only |

`--ease-rise`, `--dur-press`, `--dur-fast` and `--dur-base` stay as aliases,
so no call site moved. Tailwind's `--default-transition-duration` and
`--default-transition-timing-function` read the tokens, which is what moved the
728 transitions on Tailwind's curve at once. Sonner's toast moves at 200ms instead of 400ms, which
also matches its 200ms unmount.

Where each shared transition reads from:

| Transition | File | Tokens |
|---|---|---|
| press, row tint, reveal, choice settle | `styles/touch-motion.css` | instant, quick, ui, standard, overshoot |
| button | `ui/button.tsx` | quick (was an arbitrary 130ms) |
| sheet, segment, cta, cells | `styles/phone.css` | ui + emphasis, quick + standard |
| page enter, card hover, press-3d, celebration | `index.css` | ui, quick, slow |
| disclosure (`collapse-in`, `caret-turn`) | `index.css` | quick, ui (through the aliases) |
| toast | `index.css` `:root [data-sonner-toast]` | ui, quick, emphasis |

Micro-interactions, each one confirming an action:

| Where | What | Why |
|---|---|---|
| `Checkbox`, `CheckRow` box | sinks to 90% under the finger | the press registers before the state flips |
| `CheckRow` mark | scales 50% to 100% on `--ease-overshoot`, 200ms | the tick lands; scale only, so no mid-fade colour |
| `StatefulButton` busy ring | 0.18s to 0.12s | it is feedback |

Left as they are, on purpose: the busy spinner (0.7s linear, a progress
indicator), the just-captured ring (6s, a pointer that must fade), the
week ring (1.5s, once), confetti (0.9s). The page-file
literals (`duration-500` width bars, the 0.6s and 0.3s rings, `duration-150`)
moved onto the tokens in COD-707, below.

## Gates

| Gate | Result |
|---|---|
| `npx tsc -b` | exit 0 |
| `npx vitest run --dir src` | exit 0, 220 files, 2668 tests |
| `eslint` (worktree ignores) | exit 0, 1 existing warning in `App.tsx` |
| `npm run design` | exit 0, 624 files |
| `npm run contrast` | exit 0, with the two new checks |
| `npx vite build` | exit 0 |
| a11y, clipped, smoke | not run, by request: run once on the combined result |

## What to check on the combined run

- `npm run clipped` at 1440, 1024 and 390 in cadence: `text-title` grew
  22px to 24px on about 40 elements per nine pages.
- `npm run a11y`: the new `mid` values, the clay white-on-fill, the darker
  cadence fg-2.
- The SideRail focus ring (finding 13) is open.

## Spacing and motion sweep (COD-707)

Page and component files only. Same nine pages, 1440 and 390, demo journal,
default theme.

Rule, per utility: a half step on a horizontal-only property (`px`, `ml`,
`gap-x`, `space-x`) rounds DOWN, so no row gets wider and nothing new wraps;
on a vertical or two-axis property (`py`, `mt`, `gap`, `p`) it rounds UP, so
no control gets shorter; `-0.5` always goes to `-1`. 572 tokens in 182 files.

| | Before | After |
|---|---|---|
| off-grid spacing uses | **990 of 3098 (32.0%)** | **392 of 3098 (12.7%)** |
| what is left | | `-1px` x168 (Tailwind `sr-only`), 3px x96 (`.seg`, tabs, SectionNav), phone CSS 6/10/14px |
| transition durations on the nine pages | 0.15, 0.5, 0.6, 0.3s from page classes | **0.12s x663, 0.2s x16, 0.32s x2** |
| sideways scroll, clipped text | 0 on 18 page loads | 0 on 18 page loads |
| `#main` height, largest change | | Plan +32px (both widths), Recovery phone +32px, others within 17px |

Duration mapping: 100 and 150ms to `--dur-quick`, 200ms to `--dur-ui`, 300,
500 and 600ms (bar grows, rings) to `--dur-slow`; the ring curve to
`--ease-emphasis`.

Kept on purpose, each listed in `scripts/check-design-system.mjs` rule 8 with
its reason: heatmap and chart cell gaps (`gap-0.5`, `gap-px`, `gap-[2px]`,
`gap-[3px]`), the 3px segmented insets, SectionNav's `pt-[3px]` against its
3px border, the card header button's `-my-2.5` (a 44px box cancelled to the
24px line), the focus timer's 1s linear tick and the two breathing paces.
`src/views/History.tsx` was not swept (another branch owned it).

Not swept: the shared phone CSS (`styles/phone*.css`, iOS geometry such as
0.875rem insets) and the dead `src/App.css`. Rule 8 reads `.ts`/`.tsx` only.
