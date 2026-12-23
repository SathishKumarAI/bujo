# Page contract primitives

| Change | File |
|---|---|
| The three-zone shell: orient, act, review | `PageLayout.tsx` (columns in `../../styles/layout.css`) |
| The act column's open or shut state | `useActColumn.ts` |
| The shut act column as a slim rail that reopens it | `ActStrip.tsx` |
| Zone 1's facts and their optional range track | `StatBar.tsx` |
| The one sentence at the top of a page, as a control | `NextStepBlock.tsx` |
| Pick a subject instead of scrolling past five | `SectionRail.tsx` |
| The training pages' frame: `TrainGrid`, `TrainCard`, `RevealLink` | `TrainCard.tsx` |
| A "more" link that opens fields in place (its state) | `useReveal.ts` |
| The one disclosure row: opens more of a page in place (56px white row, Show or Hide, quiet count) | `DisclosureRow.tsx` |
| The session log form and which fields an activity asks for | `ActivityForm.tsx` |
| The form's draft and its conversion to and from a `Workout` | `draft.ts` |
| A number with large minus and plus buttons | `PlusMinus.tsx` |
| A number with its unit, typed | `NumField.tsx` |
| Effort as four words over the stored 1 to 10 RPE | `Effort.tsx` (words in `../../lib/effort.ts`) |
| The way back from a number you changed | `ResetField.tsx` |
| A search box with its icons inside it | `SearchField.tsx` |
| Zone 3's opening line of three tiles | `SummaryStrip.tsx` |
| The review panel's card grid, on a container query | `StatGrid.tsx` |
| A comparison of more than about five things, one bar per row | `BarList.tsx` |
| N weeks of training days, one cell per day | `CalendarHeatmap.tsx` |
| A week or a month laid out as a week or a month | `CalendarSpan.tsx` |
| A tab's panels as a two-column grid of cards (no carousel) | `CardDeck.tsx` |
| A rail page's panel card, its grid, term list and rating pill | `Panel.tsx` |
| The one line under a zone-3 visual with no data yet | `EmptyFrame.tsx` |
| Recharts grid, axis and tick style, `compactNum` | `chartStyle.ts` |
| What the folder exports | `index.ts` |

## What this folder owns

Owns the parts every Body-cluster page is built from, used unmodified. A page
that needs a new variant changes it here, not at the call site. Does not own
any page's data or what a pull-up or a push-up is.
