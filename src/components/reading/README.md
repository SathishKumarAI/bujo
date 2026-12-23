# `reading/`: the Reading page's cards

One card per file, composed by `views/Reading.tsx` (round two, 2026-12-22:
header status and Add book, Now reading beside the year, one Shelves list). Arithmetic lives in
`lib/reading.ts`; nothing here computes a statistic of its own.

| Change | File |
|---|---|
| The book you're reading: cover, progress, finish date, page field, Update page | `NowReading.tsx` |
| The year: finished, pages, pace chip, link to charts and goal | `YearCard.tsx` |
| The one shelf list, its order, and which book is open (one at a time) | `Shelves.tsx` |
| A book's row, its drawn cover, and its details (shelf menu, pages, rating, notes, learnings, delete) | `BookRow.tsx` |
| The add form, the yearly goal field, which book leads | `views/Reading.tsx` |
| Finished-by-month, year-in-books, rating distribution | `ReadingReview.tsx` |
| The cross-book learning feed and its search | `LearningFeed.tsx` |
| Saved links | `ReadLater.tsx` |
| Which book leads, what gets passed to each band | `views/Reading.tsx` |

## Decisions worth keeping

- **The leading book is `shelf(books, 'reading')[0]`** — one rule, no "featured"
  flag to keep in sync, same shape as Mindset's `focus[0]`.
- **The charts open in place, behind one link** (round two). Trade-off kept
  on purpose: `npm run a11y` does not open them unless it clicks the link.
- **The "not moving" nudge is a line on the book's row** ("No new page in N
  days"), not a band of its own.
- **"Pages read" and "Pages finished" are different numbers** and must keep
  different labels. They were once both called "Pages read" and showed 440 and
  320 on the same screen.
