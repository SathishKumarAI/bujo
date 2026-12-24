# DESIGN.md — Layered Depth

The visual world. Supersedes the "Modernist" pass (radius 0, hairline rules, no
fills), which is now anti-reference: it is kept in the git history and nowhere
else. Product truth lives in `PRODUCT.md` and outranks everything here.

## The idea in one sentence

**Things you can operate are made of material; things you read are not.**

A control has a surface — a fill, a soft edge, a shadow that says it sits above
the page. Text, rules and data do not. The old system had it backwards: it drew
a box around everything and gave substance to nothing, which is why an input and
a table cell and a button were the same object on screen.

## The four rules

The Modernist pass had four rules and they were applied honestly; these replace
them one for one.

| Was | Is |
|---|---|
| Radius 0 everywhere | **Three radii, all non-zero**, by what the thing is |
| 2px / 1px rules close a section | **Elevation** closes a section; a rule is the exception |
| Outline defines every control | **Fill** defines every control; outline is the quiet variant |
| Accent for state only | **Accent for state only** — unchanged, it was right |

### 1. Elevation is a ladder, and it goes up

Four surfaces, and only four. On a dark theme each rung is *lighter* than the one
below it; on a light theme each rung is lighter too — toward white, which is
already how latte and dawn behave and why they never looked broken.

```
ink-0   page ground        the thing everything sits on
ink-1   card               lifted off the page, reads first
ink-2   inset / control    a field you type into, a button at rest
ink-3   hover / active     the rung you touch
```

The rung a surface occupies is decided by what it *is*, never by what looks
nice next to it. A card inside a card is two rungs and therefore a mistake — one
of them is not a card.

**Dark themes must override `--card`.** `--card` aliased `--color-mantle`, which
is *below* `--color-base` in mocha, neon and vscode. That single alias is why
every card in the app receded instead of lifting.

### 2. Depth is a shadow with an offset, plus one hairline of light

Not a halo, not a glow, not a colored border. Every elevated surface on a dark
theme gets:

- a **downward shadow** with a real offset and a soft blur, and
- a **1px inset highlight along its top edge**, at low alpha — the single
  cheapest signal that a surface is lit from above and therefore in front.

Light themes get the diffuse Material-ish shadow they already have and **no
highlight** — a white line on white is nothing, and the hairline border does the
work instead. This split already exists in `.card-3d`; it stays.

Three shadow steps, named for what they are, not how big they are:

```
--shadow-raise   a card, a chip, a button at rest
--shadow-lift    a card on hover, a popover, a dropdown
--shadow-float   a modal, a sheet, the enlarge panel
```

### 3. Radius says what kind of thing this is

The three names were right and stay; only the values change, in one line each.

```
--radius-control  0.5rem    8px    buttons, inputs, segments, steppers — you operate it
--radius-card     0.75rem   12px   cards, sheets, modals, panels — you read it
--radius-pill     9999px    full   chips, tags, avatars — shaped by its own text
```

Those are the phone's values. From `md` (48rem) up, `tokens.css` overrides
the first two to **6px / 8px** (2026-12-11, COD-651), and the same block
takes body to **14px** and heading to **16px** (2026-12-12, COD-654): a desktop is a tool read
all day, and measured at 1440 the 12px card corner was one of four things that
made the shell read as a journal rather than a tool. The other three went in
the same change: the open-book cover and page-turn (`ViewFrame` draws nothing
on a desktop now, as it already drew nothing on a phone), card bands at 24-28px
(16px on every width), and a keycap pinned to every rail row (hover and focus
only). Phone screenshots were byte-identical before and after.

A nested control inside a card steps **down** one notch, never up: a 16px card
holding a 16px button reads as a sticker, not a control.

### 4. Fill defines a control; an outline is the quiet variant

The default state of an operable thing is a **fill one rung above its container**
and no border. A border appears only when the fill alone cannot separate it
— against a photo, inside a dense grid, or on the `secondary` variant where a
boundary is the entire point.

Ranked, loudest to quietest. Exactly one of the first row per screen:

| Emphasis | Surface | Text |
|---|---|---|
| Primary | accent wash (14% rest / 20% hover) | `--color-brand-text` |
| Secondary | `ink-2` fill, no border | `fg-1` |
| Quiet | transparent, fill on hover | `fg-2` |
| Danger | transparent, danger wash on hover | `--color-danger-text` |

**Superseded 2026-12-22 (round two):** the main button is a solid fill again, in the section color, one per screen; second buttons are the soft section fill. See "Cadence" below. The text that follows records why the fill was retired once.

The solid saturated accent fill stays retired. That decision was correct and the
reasoning in `button.tsx` still holds — a wash plus real elevation reads as
primary without adding a third competing surface.

## Clay, the default theme until 2026-12-22 (2026-12-13)

Cadence replaced it as the default for new journals in v2.0.0 (below);
Clay stays a theme and keeps every journal that chose it.


Owner: "entire redesign and modernization, like the Claude app". Built as
two themes (`clay`, `claydark`) rather than a rewrite of the five, so every
page changed at once and nobody's chosen theme moved. New journals start on
Clay. The look, not the brand: no name, no mark.

| Part | Clay | Clay Dark |
|---|---|---|
| Ground | warm ivory `base`, white cards a rung above | warm charcoal, cards from the shared dark mix |
| Sidebar | one shade darker than the page, no border (`.side-rail`) | one shade darker, no border |
| Accent | clay orange, the one accent | a lighter clay that reads on dark |
| Corners | 14px cards, 10px controls on every width (over the 8/6 desktop tier) | same |
| Serif | the large type only: `answer`, `display`, `title` steps | same |

Rules it keeps: one token block plus three rules per theme in `index.css`,
the palette copy in `lib/colors.ts`, `npm run contrast` passing both. The
gate caught one clash on the way (Clay Dark's maroon too close to its
accent for Strength's set markers) and the fix moved maroon to rose, by
hue, not lightness. Lavender in Clay is a muted plum: dawn's vivid violet
read as a stray purple on ivory.

## Cadence, the round two redesign (2026-12-22)

Phase 2, step 1 of `docs/handoff/cadence-redesign.zip`: the color, type and spacing
values, as an eighth theme (`cadence`), the default for new journals. A
journal that chose a theme keeps it. The pages themselves change in the
later steps.

| Part | Value | Where |
|---|---|---|
| Ground | page `#f1f4f3`, white cards with no border and no shadow | `index.css` cadence block |
| Text | `#16201d`, quiet `#53605b`, row line `#e4e9e7`, field border `#76837e` | same |
| Accent | the current section's color, not one brand color | `styles/sections.css`, `<html data-section>` from `AppShell` |
| Type | Figtree for everything; body 15, card title 19, nothing under 13 | cadence block (chart axis ticks are still 11px, fixed per page) |
| Corners | cards 20px, controls 12px, on every width | same |

Buttons (step 2, every theme): `primary` is `sec-fill` with `sec-on-fill`, `secondary` is `sec-soft` with `sec-text`, neither with a shadow. The shared log form's submit (`ActivityForm`) is the page's primary at `lg`, 48px under Cadence.

Section colors exist in **every** theme, so the page header and main button
built in the next steps work in all eight. Dark themes fill the main button
with a light tint and deep text, because a deep fill on a dark card measured
1.0 to 1.8:1. `npm run contrast` checks every section pair in every theme.

## Sub-screens and the design tokens (2026-12-23)

The owner's sub-screen review found the first view of every page right and
everything that opens inside it still old. Shared parts fixed it once:

| Part | Rule | Where |
|---|---|---|
| Color | charts, bars, rings and icons take the section color: `cat('sec' \| 'sec-mid' \| 'sec-soft')`; mauve only where it names a thing | `lib/colors.ts`, `styles/sections.css` |
| Opened panel | the band is the panel card: white, card corners, 24px padding, bold title; no card in a card | `ui.tsx` `CARD.band`, `styles/layout.css` |
| Open more | one `DisclosureRow`: full width, white, 56px, Show or Hide with a chevron, optional count | `components/page/DisclosureRow.tsx` |
| Groups of panels | a two-column grid, never a carousel | `components/page/CardDeck` |
| Top bar | 52px; sections and Settings as icon over a 13px label, 3px underline | `shell/SectionBar.tsx`, `SectionNav.tsx` |
| Page header | one row: 24px title and status left; tabs, date and the action right | `shell/PageHeader.tsx` |
| Icons | Lucide only, through `components/icons.tsx` (the design gate fails a direct import) | `components/icons.tsx` |

Then a color, type and motion audit set the tokens (findings and numbers:
`docs/redesign/design-audit.md`):

| Token | Value |
|---|---|
| Section colors | deep at one lightness (oklch L 0.41, Insights 0.35), soft 0.95, mid 0.62; `mid` as a bar is gated at 3:1 |
| Type | 13 / 15 / 19 / 24 / 30 / 36, tracking tightening with size, tabular figures on the large steps |
| Motion | `--dur-instant` 60, `--dur-quick` 120, `--dur-ui` 200, `--dur-slow` 320; `--ease-standard`, `--ease-emphasis`, `--ease-overshoot`; a global reduced-motion net |
| Focus | the global ring reads `--color-ring` (the section color in Cadence) |

## Colour discipline

One accent per theme. The other eight palette hues exist to **name a thing**
(this habit, this series, this muscle group), never to rank it.

**Hue is identity; fill is state.** The habit chips got this backwards: nine
saturated 1px outlines at equal weight, so a slipped habit and a clean one
shouted equally. Corrected:

- **off / not logged** — `ink-2` fill, `fg-2` text, no hue at all
- **on / done** — that habit's hue at a wash, hue-tinted text, no border
- **slip / broken** — the same wash plus a 1px border in the hue, which is the
  *only* place a border carries meaning

The consequence is that a row of untouched habits is grey and a completed day
lights up. That is the information the screen exists to give.

### Text on a coloured surface is never grey

Secondary text on an accent or hue wash is tinted from that hue, not from the
neutral ramp. `onAccent(fill)` already exists for this and must be used; the
21 hand-written `cat('crust')` call sites are the known counter-example and are
wrong in the two light themes.

## Type

The seven-step scale, three control heights and two container widths are
unchanged — they are a system and the system is not the problem.

What changes is **how much display type a page is allowed**. The serif appears
once per page, at the top, at `--text-display` or larger, and carries the page's
identity. Everything below it is Instrument Sans. A page with three serif
headings has no hierarchy; a page with none has no voice.

Numerals stay `.num` — JetBrains Mono, tabular — everywhere a figure can change
under the reader. A column of numbers that reflows as it updates is the detail
that separates a built app from an assembled one.

## Browser surfaces

The parts nobody draws still carry the design. All seven themes must theme:
`::selection`, `caret-color`, the scrollbar (already done), the focus ring
(already done), and tabular figures (already done). Selection and caret are the
two that ship with a browser default today.

## Motion

The existing token set is right and stays: one emphasis curve
(`--ease-emphasis`), one rise curve, four durations. Every animation reads
`prefers-reduced-motion`.

Depth adds exactly one new moment and no more: **a card lifts on hover** — the
shadow steps `raise → lift` and the surface moves 2px — because it is now a
material that can. The glyph-set animation on the bullet column stays the app's
one authored flourish. Nothing else gets a new entrance.

## What this world refuses

- A card inside a card.
- A border wider than 1px used as decoration, and any coloured `border-left`.
- A shadow with no offset — a zero-offset halo is a glow, not depth.
- Gradient text, glass used as decoration rather than as a specific effect.
- A ninth type step, a fourth radius, a fifth control height.
- Any hex literal in a view. Views read purpose tokens, always.
- Any size in px that belongs to type or to a control.

## Rollout

Each phase is a branch, a PR, and a verified `npm run verify` + the four visual
gates (`contrast`, `a11y`, `clipped`, `design`). Phases land in order because
each one leaves the app coherent.

| Phase | Scope | State |
|---|---|---|
| 0 | `PRODUCT.md`, this file | ✅ |
| 1 | Tokens + primitives — every view restyled at once | ✅ (#216) |
| 2 | Shell: header, nav, page frame, book | ✅ (#217, and the header rows centred in a follow-up; the book retired 2026-12-11, see §3) |
| 3 | Today · Plan · Body · Mind · Insights | ◐ in progress — see below |
| 4 | The long tail — 20 remaining views | ☐ |
| 5 | Motion + polish pass | ☐ |

Phase 1 is deliberately token-and-primitive only. Nothing under `views/` is
touched, so the diff that changes all 28 screens stays reviewable and any
regression is one file away.

### What phases 3–5 being unchecked actually cost

They sat unchecked from #219 to #391 — about 170 PRs — and in that time the
app became the un-rolled-out state of a design that was fully built. Measured
in a real browser at `bf8dbda`, across 14 views and two themes:

| | measured |
|---|---|
| Numbers printed as text : shown as a shape | **14.43 : 1** (1,414 : 98) |
| Views encoding nothing at all | **5 of 14** |
| Cards rendered as `band` (hairline only) | **86.7%** — 216 of 249 |
| Boxed cards rendered, any view | **0** |
| Page → panel contrast | **1.17 : 1** |
| Viewport carrying no chroma | **97.7–99.7%** |
| Largest text ÷ body | **1.47×**, and on 12 of 14 views the largest thing was the page's own name |
| `shadow-lift` direct call sites | **0** |
| Colour tokens defined and never referenced | **8 of 63** |

Reported, accurately, as *"it looks like UI without any life… it just looks
like a plain kind of HTML page."* None of the four gates could see any of it:
`contrast` reads token values, `design` greps for hex, `a11y` reads the tree,
`clipped` asks whether an element shows what it holds. A page can pass all
four and still say nothing.

**`npm run density` is the fifth gate, and it closes that hole.** It counts
numbers printed against numbers encoded, from the live DOM — because the
source cannot answer it: the same `<Stat>` prints a figure or draws a track
depending on whether the caller had a range to give it. It is a **ratchet**:
it fails when a view gets worse, never when it fails to be perfect, so
unreached pages are not blockers and fixed pages cannot regress.

### The rule phase 3 is applying

**A number gets a shape when it has a range, and not otherwise.**

Decoration on an unbounded figure is worse than plain text — it implies a
scale the reader then tries to read off. So `Stat`, `SummaryStrip` and
`StatBar` choose their encoding from what the caller can actually supply: a
target earns a track (which can overflow, because beating a target is
information), a series earns a sparkline, a run of days earns a ramp, and
nothing earns nothing. Insights' streak and Plan's overdue pile are
deliberately left as plain figures: neither has a denominator.

### And one step was added to the scale

`--text-answer` (40px, 2.67× body) sits above `display`, reserved for the ONE
figure per page that answers the question the page asks. The constraint is the
feature: a page with two answers has none. Before it, the top two steps held
3% of call sites and the largest thing on most screens was a page title.
