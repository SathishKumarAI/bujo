# `mindset/`: the Mindset page's header and cards

One part per file. `views/Mindset.tsx` composes them and owns the state
(search text, category filter, which of history and library is open);
nothing here reaches into the store except through the callbacks it is
handed. Round two (2026-12-22): the principle in the header, then three
cards; history and the library open in place behind two links.

| Change | File |
|---|---|
| Today's principle in the colored header, Mark practiced, Watch a talk, the empty state | `PrincipleHeader.tsx` |
| Try today; the All 365 cards sheet (quotations live there); Today's card | `DailyCard.tsx` |
| The 365 cards, their order, which card a date gets | `lib/mindsetDaily/` (one file per theme) |
| The 100 principles (54 of them, incl. Leadership and Self-development, in `lib/mindsetLibraryMore.ts`) | `lib/mindset.ts` |
| Also in focus: checkbox rows, Your reminder, Swap, Choose a third principle | `FocusSlots.tsx` |
| Where you practice: top three categories, Practice history and All principles links | `WherePractice.tsx` |
| Practice history: the 26-week grid, the category-balance bars | `PracticeBand.tsx` |
| Search field, category filters, "N of 100 shown" | `LibraryBar.tsx` |
| Grouped principle rows, Add / In focus, no-match line | `LibraryList.tsx` |
| Which principles are visible, the focus cap, the full-slots toast | `views/Mindset.tsx` |
| Rule weights, cell padding, eyebrow and statement type | `components/mod/` |
| Streak, per-category counts, practice days | `lib/mindsetPractice.ts` |

## Rules with a reason

- **The filter row wraps, never scrolls sideways** (sub-screen review). The
  scrolling row left a 10px scrollport at 390px. Wrapped, the bar is too tall
  to pin on a phone, so it pins from `sm` up only.
- **`LibraryBar` pins to `--header-h`** from `sm` up, the height the shell measures. A literal
  leaves a slit that content scrolls through, and this header changes height on
  wrap and on notched devices.
- **Accent = state.** Active category bar, in-focus row, practised-today mark.
  Nothing decorative.
- Filtering happens in the view, so the bar's count and the rows on screen are
  computed from the same array and cannot disagree.

## The library is tiles, and they are neutral

`LibraryList` was a hairline-separated list of title-plus-description rows
with an `Add` button at the far right of each. At two columns that put about
twelve unbounded text blocks on screen with nothing but 1px rules between
them, and the control sat nearer the *next* principle's text than its own.

Each principle is a tile now and **the whole tile is the button** — a target
that is the object itself, rather than a 60px control beside it. Cost,
measured: 3.8 → 4.2 shipped screens at 1440, which is the padding.

**Do not give the categories hues.** Nine categories is nine colours if you
let it be, and the page contract spends the accent on one thing: the
principles actually in focus. That is what makes them findable in a wall of
forty-six, and a rainbow of category colours would take it away. See
`docs/design/PAGE-SHAPE.md`.
