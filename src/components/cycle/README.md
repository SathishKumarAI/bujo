# Cycle

`views/Cycle.tsx` wires the page; every part here takes derived data and
renders it. None of them reads the store, which is what keeps
`lib/cycleInsights.ts` the only place the arithmetic happens.

| Change | File |
|---|---|
| The page's order, the sentence under the title, which track hides what | `../../views/Cycle.tsx` |
| The caution notice and the one-line caution | `CycleCaution.tsx` (words in `../../lib/cycleGuide.ts`) |
| "I am tracking" | `TrackPicker.tsx` |
| Today: bleeding, feelings, temperature, ovulation test, the saved line | `DayEditor.tsx` |
| "Add more about this day" | `DayMore.tsx` |
| What an answer stores, the seven feelings, a day in words | `../../lib/cycleDay.ts` |
| How an answer row is drawn (square, pressed, check mark) | `Answers.tsx` |
| The meaning colors (bleeding, fertile, feelings) as classes | `marks.ts`, and `../../styles/cycle.css` for the marks a class cannot draw; values are `--color-bleed`, `--color-fertile`, `--color-felt`, `--color-onmark` in `../../index.css` and `../../lib/colors.ts` (this page only) |
| The month calendar, its five marks and its key | `CycleMonth.tsx` |
| The leftover panels under "Cycle details", and which are kept | `CycleDetails.tsx` + `../../lib/cycleCards.ts` |
| A guide card's title, subtitle or width | `Guide.tsx` |
| The phase list, the temperature rules, the logging tips | `../../lib/cycleGuide.ts` |
| A flag, its colour, its full name, what the mark means (Your log only) | `flags.ts` |
| The hue and mark key under Your log | `FlagLegend.tsx` |
| The ring, phase arcs, the "you are here" marker | `CycleWheel.tsx` |
| The ovulation / fertile-window timeline | `FertileWindow.tsx` |
| Drive averages per phase | `DriveByPhase.tsx` |
| Cravings, food and its sources | `PhaseNutrition.tsx` + `../../lib/cycleGuide.ts` |
| Cycle-length bars, the normal band, the average line | `CycleHistoryChart.tsx` |
| Temperature this cycle: the line, gaps, fertile shading, test mark, hollow flagged dots, coverline, its table | `TempChart.tsx` |
| Compare your cycles: rows, bars, dots, leave a cycle out, its table | `CompareCycles.tsx` |
| The pattern rule (three full cycles, seven days) and Coming up | `../../lib/cycleCompare.ts` |
| Coming up | `ComingUp.tsx` (the rule: `../../lib/cycleCompare.ts` `comingUp`) |
| Questions for my doctor | `DoctorQuestions.tsx` |
| What helped? and how often it helped | `DayEditor.tsx` + `../../lib/cycleDay.ts` `helpedSummary` |
| Print for my doctor | `DoctorPrint.tsx` (only the page prints: `../../styles/cycle.css`) |
| Period is late: the sentence and "Log my period for today" | `../../lib/cycleLate.ts`, drawn in `../../views/Cycle.tsx` |
| Hide this page and its cover | `CycleCover.tsx` (the plain name: `../shell/sections.ts` `COVER_TITLE`) |
| Pads or tampons on a Heavy day | `PadsCount.tsx` + `../../lib/cyclePads.ts` |
| Which days are drawn as estimates (fertile windows) | `../../lib/cycleInsights.ts` `calendarEstimates` |
| Any number any of them shows | `../../lib/cycleInsights.ts` |

## Rules

**Zone 3 is a rail over four groups, not a stack with folds in it.**
`../../lib/cycleCards.ts` is the registry — group, label, blurb, one row per
card — and `views/Cycle.tsx` renders exactly one group, each card wrapped in
`data-card` inside a `data-domain` section. `views/Cycle.test.tsx` asserts the
rendered set equals the registry **in both directions**, so a card that no group
reaches fails a test rather than quietly leaving the page. Adding a card means a
registry row and an entry in the view's `cards` record; there is no third place.

**A guide card owns its own title.** `Guide.tsx` holds the four reference cards
whole — heading, subtitle, width, body — because their words are part of the
content. The view decides only which group they are in. They read
`../../lib/cycleGuide.ts` and hold no content of their own, and
`cycleGuide.test.ts` pins the counts so a shrunken guide fails something: this
repo has lost eleven workout formats to a pass that retyped a data module
instead of reading it, with every gate green.

**Everything in zone 3 is keyed to the cycle, not the calendar month.** A
month boundary cuts a cycle at an arbitrary point, so the temperature chart —
whose whole subject is a shift that happens mid-cycle — used to read as two
unrelated fragments in two different months. `CycleMonth` is the exception and
stays month-shaped, because it is a diary you look things up in by date — and
it is a calendar rather than a list because a list has no weeks in it, so it
cannot show that the bleed ran Monday to Friday.

**Nothing here predicts.** Every derivation is arithmetic over what was
logged, every function returns `null` when the log cannot answer, and the
phase and next-period values are labelled estimates at every call site. The
coverline is explicitly retrospective: it says a rise *already happened*.
The calendar's estimate days (next period, fertile windows) are the same
labelled estimates: drawn as an outline and never a fill, named "estimate"
in each cell and in the key, and never drawn over a logged period.

**One flag, one hue, everywhere.** `FLAG_COLOR` is the single map. Five
surfaces read it now — the legend included — and a second copy is a copy that
drifts. A hand-written legend would have been exactly that copy, which is why
`FlagLegend` maps over `FLAGS` and never lists them, and why
`views/Cycle.test.tsx` asserts each rendered definition is **character-identical**
to `FLAG_MEANS` rather than merely containing the word: a paraphrase passes a
substring check, and the words not being this component's own is its contract.

**The hue key never folds; the sentences may.** `FlagLegend` is a disclosure
whose *closed* state is still the five coloured names — the report it exists to
answer was "unable to see which colour represents what", and hiding the key
would reproduce it. Default open and sticky under `bujo.ui.cycle.legend`. It is
a `<div>`, not a `<section>`: `space-audit` counts a card as a leaf `<section>`
over 120×60, so a `section` here made the day-editor card read as a group of two
cards on every row of that table.

**Three places say something about a flag, and each says a different thing.**
`FLAG_MEANS` (here) says what the mark records; `TRACKING_TIPS` in
`lib/cycleGuide.ts` says why keeping it is worth the tap; `data/glossary.json`
defines the *term* for the two that are abbreviations. Adding a fourth
description of `pms` is how the app comes to disagree with itself.

**`phaseBands` derives from `phaseOf`, day by day.** It does not re-derive the
boundaries — ovulation is placed relative to the *next* period, and doing that
arithmetic twice in two files is how the wheel and the "you are here" pill
come to disagree by a day. A test asserts they agree on every day of 26-, 28-
and 31-day cycles.
