# Cycle

`src/views/Cycle.tsx` · nav: Body → Cycle · `?view=cycle`

## The page now · the brief, 2026-12

The page follows `docs/handoff/Cadence-Cycle-Page-for-Claude-Code.md`. From
top to bottom: the caution line, I am tracking, Today and the calendar side
by side, Coming up, Temperature this cycle (Getting pregnant only), Compare
your cycles, Questions for my doctor, When to talk to a doctor. The old
panels wait in the "Cycle details" fold at the bottom (see
`docs/QUESTIONS.md`).

### Change to file

| Change | File |
|---|---|
| The order of the page, the sentence at the top, which track hides what | `src/views/Cycle.tsx` |
| The caution notice, the one-line caution, where focus goes after it | `src/components/cycle/CycleCaution.tsx`, words in `src/lib/cycleGuide.ts` |
| I am tracking | `src/components/cycle/TrackPicker.tsx` |
| Today: bleeding, feelings, What helped, temperature, ovulation test, the saved line | `src/components/cycle/DayEditor.tsx` |
| Add more about this day | `src/components/cycle/DayMore.tsx` |
| What an answer stores, the feelings per track, a day in words | `src/lib/cycleDay.ts` |
| The calendar, its five marks and its key | `src/components/cycle/CycleMonth.tsx`, marks in `src/styles/cycle.css` |
| The three meaning colors | `src/components/cycle/marks.ts`, values in `src/index.css` and `src/lib/colors.ts` |
| Coming up | `src/components/cycle/ComingUp.tsx`, rule in `src/lib/cycleCompare.ts` |
| Temperature this cycle | `src/components/cycle/TempChart.tsx` |
| Compare your cycles, leave a cycle out | `src/components/cycle/CompareCycles.tsx`, rule in `src/lib/cycleCompare.ts` |
| Print for my doctor | `src/components/cycle/DoctorPrint.tsx` |
| Questions for my doctor | `src/components/cycle/DoctorQuestions.tsx` |
| The fold of old panels | `src/components/cycle/CycleDetails.tsx`, `src/lib/cycleCards.ts` |
| The help popover words | `src/lib/guide.ts` (`cycle`) and `src/components/shell/viewChrome.ts` |

### Rules

- A day in words leaves out the fertility signs unless the track is Getting
  pregnant. The journal keeps them.
- Compare, Coming up and Print for my doctor use the same six full cycles,
  plus the cycle in progress. A left-out cycle stays on the printed page.

### The brief, measured · 2026-12-24

Measured in Chromium on `vite preview` at `?demo=1`, clock fixed to
December 24, 2026. A ten-cycle journal with one 41-day cycle was written in
for the Compare checks. 200% zoom is a 640 by 400 viewport at device scale
2, which is what a 1280 by 800 window at 200% lays out.

| Check | Result |
|---|---|
| No estimate, calendar or question before I understand | pass |
| Acceptance saves the version and the date | pass, `{ version: 1, on: "2026-12-24" }` |
| One press logs bleeding without a scroll | pass at 390, 768, 1280, 1900 (bottom of the row 703, 762, 714, 682px); not at 200% zoom (535 of 400px) |
| No sideways scroll | pass at all five sizes |
| "Saved for Thursday, December 24." after a press | pass |
| Heavy shows the call-a-doctor line | pass |
| Fine clears the other feelings | pass, in the journal too |
| What helped only after a pain; a rate only after five days | pass |
| Calendar: five marks, every mark in the key, no symbols | pass (the "Day shown below" outline is a selection, as in the preview) |
| My period never shows a fertility sign | was fail (a pressed day said its temperature and mucus); pass |
| Changes near menopause: four extra feelings, no estimate, no Coming up | pass |
| Compare: six full cycles, "Show all 10 cycles", a 41-day cycle fits, leave out | pass |
| Print: six full cycles, caution line, sex and notes only when ticked, file name | was five full cycles; pass |
| Temperature: line breaks at gaps, flagged dots hollow, test marked | pass, 4 segments, 2 hollow |
| Both charts: keyboard readout and Show as a table | pass |
| Questions: add, remove, print | was fail (two added in one millisecond shared an id); pass |
| Keyboard alone reaches all 90 controls | pass; focus after I understand was lost to `<body>`, now on the caution line |
| Seven day inks | pass, every pressed answer and meaning color 4.71:1 or more; axe 0 contrast faults |
| Insights caution line | no cycle estimate appears in Insights, so nothing to mark |
| No pink, no pill shapes, no capital headings | pass, 0 found in `#main` |
| Help and top bar words | were stale ("No period" button, "nothing predicted"); fixed |
| Other pages the same | pass, Today, Nutrition and Insights at 1440 are box for box the same as `origin/main` |

## What this page was, before the brief

A menstrual-cycle log and the readings taken from it: a day editor
(temperature, five flags, a drive rating), a month list, and a review zone that
answers *where am I*, *when is the window*, *what tends to happen on which day*
and *how do I use this*.

Everything in the review is keyed to the **cycle**, not the calendar month. A
month boundary cuts a cycle at an arbitrary point, which is how a perfectly
ordinary chart came to read as two unrelated fragments.

Nothing here predicts and nothing here diagnoses. Every derivation returns
`null` rather than a fake zero, every estimate is worded as one, and
`CYCLE_DISCLAIMER` sits outside the rail so no reader can reach a row without
having passed it.

## What shipped · COD-334, 2026-10-16

The last page on `docs/handoff/PAGE-ROLLOUT.md`. Measured at `?demo=1`, mocha, with the
served bundle hash checked against `dist/index.html` every time, **per rail row
and at four widths** — a rail page's single number is whichever row it opens
on, which is COD-237.

Desktop figures are with the act shut, which is what the act collapse bought:

| row | 1440 before | 1440 after | phone before | phone after |
|---|---|---|---|---|
| This cycle | 1,254px · 1.39 | **1,258px · 1.40** | 2,448px · 2.90 | **1,881px · 2.23** |
| How you feel | 1,749px · 1.94 | **1,696px · 1.88** | 3,192px · 3.78 | **2,626px · 3.11** |
| Fertility | 1,433px · 1.59 | **1,368px · 1.52** | 2,659px · 3.15 | **2,092px · 2.48** |
| Patterns | 1,434px · 1.59 | **1,438px · 1.60** | 2,429px · 2.88 | **1,863px · 2.21** |
| Guide | 6,640px · **7.38** | **1,037px · 1.15** | 11,050px · **13.09** | **2,004px · 2.37** |
| Manual | — | 1,073px · 1.19 | — | 1,672px · 1.98 |

Five things changed, and four of them are one measurement each. The page's
worst row is now **1.88 desktop screens and 3.11 on a phone**, against 7.38 and
13.09 before.

### 1 · The act column can be put away

Cycle was the last page on the contract with no `useActColumn`/`ActStrip`: the
day editor held **424px at 1440 and 520px at 1920** on every visit, and the
review had 678px / 854px with no way to get the rest.

| | review | act |
|---|---|---|
| 1440 before | 678px | 424px |
| 1440 shut | **846px** | **40px** |
| 1920 before | 854px | 520px |
| 1920 shut | **1,326px** | **40px** |

The phone number is the one that matters. Stacked, the editor, the optional
fold, the legend and the month list are **682px of column above a review the
page exists to show**, so `useActColumn` starts shut there — the rule that
lives in the hook rather than at the call site because nobody guesses it.

The hide affordance is **drawn**, in `Card`'s existing `right` slot, not left
in a `title` (REUSABLE-PATTERNS §27). A phone cannot hover, and an affordance
nobody finds is why this page shipped with no way to collapse the editor at
all.

### 2 · The manual is its own row, one card at a time

The Guide row was **11,050px / 13.09 phone screens** against 2.9–3.8 for every
other row, and 5,435px of that was one card: nine manual sections in a
`CardGrid`, inside a `Card`, inside the row, with their own contents `<nav>`
above them.

Only one of those two faults is length. The row carried **three navigations**
— the rail, the contents list, the scroll — for one subject, where
`docs/design/PAGE-SHAPE.md` allows a review zone one. So the manual took a row of its
own and became a `CardDeck` (§30): one section on screen, eight a swipe away,
and the deck's count, arrows and dots **are** the contents list, so the `<nav>`
went with the grid rather than surviving as a second way to do the same thing.

Worst card on the page, phone: **5,435px → 827px**.

What was left behind in `Guide` was still 4,158px on a phone, because `phases`
and `food` are catalogues too — four and five phases of prose each. That row
is a deck as well (`DECK_GROUPS` in `lib/cycleCards.ts`, with the per-row
measurement that chose it), and it is now the page's *shortest* desktop row:
**1,037px · 1.15 screens**, phone **2,004px · 2.37**.

The other four rows stay grids. Their cards are instruments you compare — the
wheel against the phase, the symptom grid against the heatmap — and a deck
showing one at a time is the wrong shape for a comparison. None is over 3.2
phone screens, which is the number that would change that.

### 3 · The review grid asks the panel, not the window

Zone 3 was `CardGrid className="2xl:grid-cols-2"` — a viewport query deciding
the layout of a column sized by the page split. The cap was itself a patch for
the same mistake (at 1600 the grid's own `2xl:grid-cols-3` fired inside a 722px
column and drew three tracks of 227px), so one viewport query was pinned shut
by another and putting the act away bought width nothing could spend. COD-247.

`StatGrid` gained a second step set, `steps="pair"`, and both halves of it were
measured:

- **A ~330px card floor, not 450.** These are rings, diagrams and short
  legends; the page already draws them at 329px with the act open and 413px
  with it shut. The stat floor would have made 846px a single column.
- **Two columns at most.** No group here has more than two cards that are not
  full-width, so a third track cannot hold a third card — it can only make two
  narrower and leave a dead column. Measured at a 1,326px panel: three steps
  took `This cycle` from **1,107px to 1,169px** and the cards from 653px to
  429px.

`SPAN_PANEL` (`col-span-full`) replaced `SPAN_2`, which is two more viewport
queries and claims "two of three" in a grid whose column count is a container
query. A second `@container/page` went on the panel wrapper: the outer one is
what the rail's own `@4xl/page` asks and it measures zone 3 *including* the
11rem rail and the 2rem gap.

### 4 · Zone 1 says what to do

`lib/cycleInsights.ts` → `nextStep`, seven rules ordered by urgency: `first` ·
`late` · `due` · `stale` · `fertile` · `young` · `steady`. Total, so zone 1
renders it with no conditional that could leave a hole at the top of the page,
and it reads the same detection engine the phase pill and the chart read.

Two carry a floor:

- **`stale` needs a temperature in the last 30 days** before it may complain
  about a missing one. `morningsSinceTemp` returns `null`, not a count, so the
  reader whose goal is `understand` is not nagged about a feature they
  declined.
- **`young` reports its sample size** rather than discarding it.

`late` says the estimate has run out and stops. A test asserts the sentence
contains no word that reads as a result.

Cost: **+52px desktop, +74px phone** per row.

**Not `actTop`.** Measured at 1440 with the act open, `This cycle` is 1,306px
either way: the act column is 807px and zone 1 is ~120px, so moving the orient
block into the left column does not shorten the taller one. Recovery needed it
because its zone 1 is a ring and a block; this one is still a bar.

## Shape

`PageLayout` tier 1180, **`actTop`** — zone 1 takes the review column's width
and the act runs from the top of the page.

| zone | holds |
|---|---|
| 1 · orient | one box: the `nextStep` sentence, the month stepper, four facts, the three totals, the privacy line |
| 2 · act | the day editor, the optional fold, the flag legend, the month list — collapsible to a 40px strip |
| 3 · review | one bar: This cycle · How you feel · Fertility · Patterns · Your log · Guide · Manual. No summary strip — it is in zone 1 |

### The rail

`lib/cycleCards.ts` is the registry, and `views/Cycle.test.tsx` asserts the
rendered `data-card` set equals it **in both directions** — the assertion that
exists because a rail makes a lost card *quieter*, not louder.

| row | cards | the question it answers |
|---|---|---|
| This cycle | wheel · phasefood · length | where am I, and is this cycle like the last few |
| How you feel | feelings · drivephase · moodphase | is this me, or is this my cycle |
| Fertility | fertile · luteal · bbt | when is the window, and did the temperature confirm it |
| Patterns | symptoms · grid | what tends to happen, and on which cycle day |
| Your log | log | every day you logged, with everything you put on it |
| Guide | phases · food · goal · data (a deck) | reference, settings, and your own data |
| Manual | manual (a 9-card deck) | how to use this page, and what it cannot tell you |

The flag legend is in **zone 2, not the guide**: "which colour is which" is
asked while pressing the chips, and a rail row would answer it on a row you
have to select first.

The disclaimer is **outside the rail**, for the same reason inverted — a
medical disclaimer behind a row you have to select is one most readers never
meet.

## The gate

`scripts/a11y-panels.mjs` now carries a `cycle` entry with all six rows —
COD-237 named this page as one of six whose rail made `npm run a11y` cover
less than the folds it replaced, and it was the last of them unarmed. The
`Manual` row is a deck, so `stepDecks` reports `9/9` there; without it the gate
would see one of nine and call the row covered.

**Arming it found a real violation immediately**, which is the argument for
arming it: `label-content-name-mismatch` (serious, WCAG 2.5.3) on **all twelve
rows at once**, because the new hide button painted "Tap to hide" and announced
"Hide the log — the review takes the width". The rule compares the name against
what is DRAWN — a speech-input user says what they can see — so announcing
*more* is fine and announcing something *else* is not. The name now contains
the painted words.

Canaried (`BUJO_CANARY=1`) before its green was quoted, as every gate here is:
all twelve rows went red on the planted `select-name`.

Result after the fix: **ALL CLEAN across every panel** — the full run, five
desktop themes and two phone themes, 133 rows, of which Cycle is 42. The decks
report `9/9` and `4/4`.

Known gap: `nextStep` lands on `steady` for the demo journal, so the other six
tones and glyphs are unit-tested but have never been *rendered* by a gate. A
branch the seed never takes cannot fail — the same shape as latte's yellow at
2.02:1 behind a count the seed never produced.

## Where to look

| Change | File |
|---|---|
| Zone layout, the act strip, which card is where | `src/views/Cycle.tsx` |
| Which card belongs to which rail row, and which take the full panel | `src/lib/cycleCards.ts` |
| The sentence at the top, and every derivation behind the four facts | `src/lib/cycleInsights.ts` |
| Ovulation detection, the fertile window, the confidence word | `src/lib/ovulation.ts` |
| The cycle-day heatmap and the sentences above it | `src/lib/cyclePatterns.ts` |
| Desire / mood / energy by phase | `src/lib/cycleFeelings.ts` |
| The ⓘ content, and which manual section each one links to | `src/lib/cycleHelp.ts` |
| The manual's nine sections | `src/lib/cycleManual.ts` |
| Flag hues, words and meanings | `src/components/cycle/flags.ts` |

## Traps this page has already paid for

- **An unseeded domain is a subject no gate is checking.** `lib/demo.ts` wrote
  every domain *except* `data.cycle`, so the whole orientation block was absent
  from the DOM and `npm run a11y` visited this page on every run and could not
  fail on any of it. Seeding four cycles turned the first green run red.
- **`InfoTip`'s `onMore` had no call site**, so all 18 `more:` targets in
  `lib/cycleHelp.ts` pointed at sections nothing linked to. `cycleHelp.test.ts`
  was green throughout and right to be: it asserts every target *resolves*,
  which says nothing about whether anything links. A dead field is found by
  grepping the FIELD, never the module.
- **A seeded generator is a shared resource.** Four extra `rand()` calls added
  inside the pickleball loop shifted every number drawn after it and failed
  `cycleSnapshot.test.ts` on a coverline moving 97.41 → 97.42.
- **jsdom reports a 0px shell**, so every component test meets the stacked
  layout and therefore the shut act column. `Cycle.test.tsx` presses the strip
  and asserts `aria-expanded="false"` on the way in — the only coverage that
  default has outside a browser probe.
- **Demo data is persisted, not regenerated.** Editing `lib/demo.ts` changes
  nothing for an existing journal; bump `DEMO_VERSION` or re-seed from
  Settings → Data.

## The follow-ups · 2026-10-17

The four things COD-334 left open, taken in order. Three were real; one was
not, and saying so is the result.

**COD-247's other half is closed, and it was the MARK, not the card.** At 2560
with the act shut the panel is 1,662px and the `length` chart takes the whole
row — correctly, because it is a time series and the axis should span the
panel. What had no ceiling was the bar: Recharts divides the plot by the
number of bars, and three completed cycles gave

| | bar width before | after |
|---|---|---|
| 1440 | 212px | **180px** |
| 1920 | 340px | **180px** |
| 2560 | **430px** | **180px** |

`MAX_BAR` in `components/page/chartStyle.ts` carries the reasoning: past about
180px a bar stops reading as a measurement and starts reading as a panel. The
cap only ever shrinks a bar and only above that width, so a dense chart is
unaffected. **Nine other files render a `<Bar>` and none passes it** —
COD-336, filed rather than swept, because changing nine charts without
measuring any of them is the inference this repo keeps paying for.

**The rail count is true now.** `Manual` is one registered card holding a
nine-card deck, so the row said **1** above a deck saying **1 of 9** — two
figures each correct under its own definition, naming neither, which is this
page's oldest fault in miniature. `CycleCardMeta.panels` is derived from
`CYCLE_MANUAL.length`, `panelsIn` is the one place the difference is written
down, and the contract test asserts both halves: the row renders exactly the
registry's cards, and the rail counts exactly the panels the reader meets.

**The six undrawn `nextStep` branches have the check that was possible.**
Seeding a journal per branch is the complete answer and is not this change.
What was silent and is now not: `STEP_TONE` and `STEP_ICON` moved out of the
JSX into `components/cycle/stepStyle.ts` as `Record<CycleStep['id'], …>`, so
`tsc` proves every rule has both — an inline object indexed by `step.id`
returns `undefined` for a rule added later, and `cat(undefined)` paints
**mauve**, which on this page means "you ovulated". A test asserts every tone
is a real palette key; canaried by misspelling one.

**`food` was not a fault.** It is 2,509px on a phone and the reader does not
meet 2,509px: the Guide row is a `CardDeck`, its track is the height of the
ACTIVE card, and the row lands on `phases` at 1,089px. The page measures
**2.37 phone screens** there. The card is four phases of cited NHS/ACOG
reference with a body each, which is what a card is for — "a card is for a
named item with a body" — and it is reached by a deliberate swipe. Quoting a
card's own height against a page budget manufactures a fault; the entry is
retired rather than actioned.

## The modernisation pass · COD-337, 2026-10-17

Eight things reported in two messages, the headline being *"it doesn't look
good… the descriptions are there, but it looks like a vague kind of website"*.

**1 · The log starts at the top (`actTop`).** Asked for directly. The note in
that slot said actTop "buys nothing here" because `This cycle` measures
1,306px either way — true, and answering the wrong question: the ask is about
where the thing you came to do sits, not how tall the page is. Zone 1 is one
block now (§22) rather than a row with a rule under it, which is what actTop
makes possible — it is a 678px column instead of the full shell.

Home Workout, which the ask named, does **not** use actTop: it drives its act
from a bare `useState`, which `PAGE-ROLLOUT.md` says never to do. Filed.

**2 · The descriptions say what is in the card.** Every subtitle was an
argument for the card rather than its contents, which is exactly what makes a
page read as a brochure:

| was | now |
|---|---|
| The cycle as one shape, not a line that restarts every month | Your four phases, sized by your own 29-day average |
| Regular is a range, not a number | Your last 3 finished cycles, against the 21–35 day normal range |
| General wellness, not a plan | What tends to help in each phase, and which one you are in |
| Is this me, or is this my cycle? | Your logged mood, energy, drive and cravings, averaged by phase |
| Read for the shift, not the number | Every morning reading of this cycle, with the shift marked |

The six rail blurbs went the same way: they described subjects in the
abstract and now name the cards in the row.

**3 · `Your log` — the record, as its own rail row.** `CyclePoint` carries
**fourteen** fields and the month list drew **four**, so ten could be filled
in and never seen again. Every averaging card reads them; an average is not
the record. The top row on the demo now reads *"Sat, Oct 17 · day 20 · today ·
97.95°F disturbed · mucus sticky · drive 3/5 · mood 3/5 · energy 3/5 · craving
carbs"*. Tapping a row selects that day in the editor **and moves the month
cursor to it** — `sel` is clamped to the cursor month, so without that a
September row tapped from October would select nothing.

Its own row, not a card on an existing one: it is the only thing here that is
the log rather than a reading taken from it, and the same report asked to keep
the opening row simple.

**4 · The act says which month it is writing to**, with a "Back to today" when
that is not this one. **5 · The temperature chart follows the month you are
browsing** instead of always plotting the running cycle. Together these are
what "it still needs to be saved for every month" was pointing at — the
entries were always saved, and nothing but the day editor followed the reader.
What that phrase might ALSO have meant is in `docs/QUESTIONS.md`, unanswered
rather than guessed at.

**6 · The temperature line breaks at a missed morning** — a reversal of a
documented decision, asked for as "temperatures need to break". A BBT chart is
read for the shape of a rise over three or four mornings, and a segment drawn
across a day nobody measured is a shape the reader did not record. The dots
stay, so a sparse chart still shows every reading it has.

### What arming the gate caught

`a11y-panels` gained the `Your log` row in the same commit as the row, which
is the rule that file states about itself, and **it went red twice**:
`color-contrast` ×8 (the selected row's `bg-ink-3` under `fg-2` is **3.83:1**
in mocha — selection is a border now, not a lighter fill) and
`label-content-name-mismatch` ×10 in latte (a tidy `aria-label` that named
less than the row paints; the row's own text is its name now).

### The hour this cost

`phase.label.toLowerCase()` in a card subtitle made the React Compiler treat
`length` as possibly-mutated and refuse to preserve **six** `useMemo`s a
hundred lines above. Every error pointed at `length`; none pointed at the
call. Written up in CLAUDE.md, with the two other shapes that produced it.

## The act column, read back · COD-337 round two

Reported by pasting the rendered act column in. Four findings, three of them
the same fault — a thing that works with nothing on screen saying where it is.

| | before | after |
|---|---|---|
| flag legend | **214px** of an 807px act column | **23px** — the hue key, sentences one press away |
| day-list glyphs | `∴−` with no key anywhere a sighted reader could find | `: sticky · ∴ creamy · ≈ watery · ◇ egg white · − LH negative · + LH positive · ✦ LH peak` |
| day-list header | none; `1 d5 97.39°` with a `title` tooltip as the only key | `Date · Cycle · Temp`, on the rows' own track widths |
| the optional fields | named only on a day with nothing on it | named always, values on a second line |

**The glyph key is the sharpest of them.** `MonthList` draws mucus and LH
glyphs `aria-hidden` with an `sr-only` phrase beside them, so a screen-reader
user was told what `∴−` means and a sighted one was not — the exact inverse of
the report that created the flag legend, one field over, in the same card.
`MarkKey` is built from `MUCUS_GLYPH`/`LH_GLYPH` and never a second list,
which is the rule the flag legend's own docstring states.

**The optional-fields hint was self-erasing.** `summary(entry) || 'flow ·
mucus · LH · cravings · a note'` — the field names showed *only* when the day
was empty, so logging a mood replaced them with "mood 3" and the other eight
fields became unfindable for good. Asked as *"where else can I mark it as
sticky, creamy? I'm not able to understand."*

**The legend ships closed**, which its own docstring already argued was
sufficient: the hue key is five pills and the sentence is one press or one
hover away. Sticky, and `openFolds` still opens it, so the a11y gate loses
nothing.

**The act points at the other two rows.** `Your log` and `Manual` are in the
review, and a reader logging a temperature has no reason to look there.

### What the gates caught in this round

`npm run clipped` found "Date" at 24px of the 27 it needs — and could **not**
see the bigger one: five labels need **211px in a 180px column**, and the last
overflows its *parent* rather than itself. Three labels now, measured at 180
in 180. The two dropped labels have their own keys eight lines above, so
naming them here was the third naming of the same thing.

## Points, not paragraphs · COD-337 round three

Asked for as *"make all the content in the guide into parts and points so
that it's easy to read"*, then widened to all of Cycle's content. Swept
rather than guessed at: **91 strings over 120 characters, 36 of them holding
two or more sentences.** The worst was a **456-character** luteal `eat`
carrying four pieces of advice and two citations in one paragraph.

All five `CyclePhase` fields — `what`, `feel`, `tip`, `cravings`, `eat` — are
`string[]` now, which is the rule CLAUDE.md already stated and this file was
the largest violation of. The type is the rule: a `string` invites the next
sentence to be appended, which is how that field grew.

**The renderer had to change with the data and `tsc` would not have said so.**
`{ph.what}` on a `string[]` compiles and paints the lines concatenated with no
separator — the same defect as two adjacent spans painting one word.

| card | before | after points | after tightening |
|---|---|---|---|
| `food`, 1440 | 1,434px | 1,509px | **1,428px** |
| `food`, phone | 2,509px | 3,202px | **3,044px** |
| `phases`, 1440 | 601px | — | 659px |
| `phases`, phone | 1,089px | — | 1,392px |

Desktop comes out level; **the phone pays 535px for scannability.** That is
the trade, and it is stated rather than buried — bulleted points are taller
than wrapped prose because each point starts its own line.

The tightening is a CSS rule beside the one it corrects: `.prose-doc` spaces
`p` and `ul` at 0.75em each, right for a column of paragraphs and wrong for a
heading that belongs to the list under it, paid twelve times over in that
card. Tailwind utilities cannot fix it — `.prose-doc li` is unlayered and
beats the utility layer.

`cycleGuide.test.ts` follows `pickleballAcademy.test.ts`: point count, a
**12-character floor per point** so a sentence split on its full stops fails,
no duplicates, no point carrying three sentences, and every phase still
crediting a source after a rewrite of its words. Canaried by planting `'and
stays up'` as a point.

### "How can I mark it?" — asked twice

The first fix put the optional fields' names in the grey hint beside the
fold's title. The question came back unchanged, because the title still read
"Mood, energy & symptoms" and that is what the eye reads. It is **`Mood,
energy, mucus, LH & more`** now, with the rest in the hint — and the heading's
order is the panel's order, because writing mucus first would have promised a
first control that is not there. `MarkKey` carries one line naming that
control in its own words, since a key that advertises `∴ creamy` with no
visible way to record it is what sent the question back.

## One box, and two honest one-liners · COD-337 round four

Four reports in one message that describe one page rather than four fixes.

| | before | after |
|---|---|---|
| month stepper | app top bar, two zones from what it changes | inside zone 1's block |
| orientation | a block in zone 1 **and** a `SummaryStrip` at the head of zone 3 | one box |
| flag colours | five pills always drawn, plus a separate glyph key | one named row, both keys behind it |
| the two fold rows | three lines and two | **one line each** |
| page, 1440 | — | 1,377px · 1.53 screens |
| page, phone | — | 1,952px · 2.31 screens |

**The month belongs with the thing it changes.** `viewChrome` drops `dateNav`
for this view, so there is one stepper rather than two for one cursor. Every
other month view keeps the header's.

**The orientation is one box** — what to do, which month, where you are
today, what the record adds up to, the promise. `SummaryStrip` is gone from
zone 3, which is the move Recovery made (§22) rather than keeping one strip
per zone.

**The flag key is put away, not hidden.** The pills used to stay drawn when
closed, on the argument that hiding a key reproduces the complaint that
created it. That argument was about a key with no way back; a named,
pressable row that says what it holds is a different thing. The glyph key
moved inside the same disclosure, because "what does that mark mean" is one
question asked of two columns of one row.

**A one-liner that is not one line is the fault being fixed.** Both rows are
a non-shrinking title, a muted value pushed right, and the same caret on the
same side — and the `▸` text glyph became the app's own rotating
`CaretRight`, so two controls eight pixels apart stop looking like two
different things.

### The gate caught the dishonest part of that

Making a row one line is easy; making it one line *without hiding anything*
is the work. `npm run clipped` found the collapsed summary needing **265px in
a 114px slot** — three of the five things the reader had logged, gone.
`data-clip-ok` would have silenced a true finding. The content fits the space
instead: two names and a remainder, `mood 3 · energy 3 · +3`. That still
needed 123px in 114, so "energy" left the title — mood, mucus and LH are the
three asked for by name, and energy sits beside mood in both the panel and
the summary.

## Nine fields, three questions · COD-337 round five

Reported by pasting the opened field panel back — nine legends in a row,
which is how it reads on screen.

| | before | after |
|---|---|---|
| structure | nine chip groups at one weight, nothing between them | three ruled sections |
| group heights | 56–153px each, in a 424px column | unchanged; the grouping is what changed |
| `fertilityFirst` | sorted four chip keys by a hand-written `rank()` | moves the **section** |

They were never nine things: how you felt (mood, energy, mood tags), what your
body did (cravings, symptoms), and the cycle signs (flow, mucus, LH,
intimacy). The three arrays in `dayFields.ts` nearly encoded that already; now
a `section` on every field does, with `FIELD_SECTIONS` as the list the panel
renders.

**The grouping is data, not a heading typed into the view** — a field's label,
its values and the family it belongs to are three views of one fact, which is
the reason `dayFields.ts` exists.

The headings sit at `text-caption uppercase`, deliberately **below** the
groups' own `<legend>`s in weight: each group already names itself, and a
second competing hierarchy is the thing being removed.

`rank()` is deleted. It sorted four chip fields by key name so conceive mode
could float mucus and LH up a flat list, with nothing marking that anything
had moved; moving a named section says the same thing visibly.

Tests cover the failure mode the change introduces — a new field with no
section, or one no heading draws, would render under nothing. Canaried by
filing `cravings` under `"nowhere"`.

## Open

- **COD-336** — the `maxBarSize` sweep over the other nine bar charts.
- **Seeding a journal per `nextStep` branch**, so the other six tones are
  rendered by a gate rather than only asserted.

## Later features

Features 4, 5 and 6 of the brief's "Later, in this order" list
(`docs/handoff/Cadence-Cycle-Page-for-Claude-Code.md`, Part 5).

| Change | File |
|---|---|
| When a period is late, the late sentence, what "Log my period for today" writes | `src/lib/cycleLate.ts` |
| Where the late sentence and its button are drawn (the header) | `src/views/Cycle.tsx` |
| "Hide this page", the cover and its passcode field | `src/components/cycle/CycleCover.tsx` |
| The plain name of a covered page in every menu | `src/components/shell/sections.ts` `COVER_TITLE`, `tabsOf` |
| Whether a typed passcode is the right one | `src/store.tsx` `checkPasscode` |
| The pads or tampons stepper | `src/components/cycle/PadsCount.tsx`, drawn by `DayEditor.tsx` under Heavy |
| Its limits and how a cycle's counts are printed | `src/lib/cyclePads.ts` |
| The pads column on the printed page | `src/components/cycle/DoctorPrint.tsx` |
| The tests | `src/views/CycleLater.test.tsx` |

### 4 · Period is late

- After the last day of the expected range, the sentence under the title is
  "Your period is N days later than expected. This can happen."
- N counts from the LAST day of the range. The last day itself is not late.
  One day is "1 day".
- The header button "Log my period for today" writes the period flag for
  today with no amount. That is the write the bleeding answer makes. The day
  editor then offers the amount.
- It does not guess why.
- Not for Changes near menopause, which has no estimate.

### 5 · Hide this page

- "Hide this page" sits under the privacy line. One press stores
  `settings.cycleHidden`, so the cover survives a reload.
- The cover is a plain card: "Nothing to show", a Passcode field and Open. The
  page header and the page's tab in every menu say "Notes". The tab title
  never named the page.
- The app's passcode opens it. A wrong one says "That passcode did not open
  it." and the page stays covered.
- With no passcode set, the control says "Hiding this page needs a passcode."
  and links to Settings, Sync and privacy.
- If the passcode is removed while the page is hidden, Open opens it with no
  field, so nobody is locked out of their own page.

### 6 · Pads and tampons

- "How many pads or tampons today?" shows under Heavy only, with a minus, a
  number and a plus, each 44px.
- It is optional. Clearing the number removes the count.
- Print for my doctor adds a "Pads or tampons" column per cycle ("14 on 3
  days"), only when a shown cycle has a count.
- The day in words says "Pads or tampons: N".

### Not covered

- The top bar names the section (Body), not the page, so it needs nothing.
- "How this works" is not drawn while covered (`PageHelp` `covered`), since its
  words name the page.
- The browser gates load `?demo=1`, which is never hidden, so axe has not
  scanned the cover. It was checked by a browser probe only.
