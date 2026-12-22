import { useEffect, useState } from 'react'
import { useJournal } from '../store'
import { Page } from '../components/shell/Page'
import { PageHeaderSlot } from '../components/shell/PageHeaderSlot'
import { Card } from '../components/ui'
import { Button } from '../components/ui/button'
import { NowReading } from '../components/reading/NowReading'
import { Shelves } from '../components/reading/Shelves'
import { YearCard } from '../components/reading/YearCard'
import { ReadingReview } from '../components/reading/ReadingReview'
import { LearningFeed } from '../components/reading/LearningFeed'
import { ReadLater } from '../components/reading/ReadLater'
import {
  averageDaysToFinish,
  projectedBooksThisYear,
  readingStreak,
  readingSummary,
  shelf,
  staleBooks,
} from '../lib/reading'
import { todayISO } from '../lib/date'
import { notify } from '../lib/notify'
import { useDevice } from '../components/shell/device'

const field = 'mt-1 h-12 w-full rounded-control border border-line-strong bg-transparent px-3 text-body text-fg-1'

/**
 * Reading · update the page number and pick the next book (round two,
 * "Mind: Reading").
 *
 * Composition and decisions only; the cards live in `components/reading/`
 * and the arithmetic in `lib/reading.ts`.
 *
 * - Header: the year in one line, and Add book (opens the form in place).
 * - Now reading (the first book on the Reading shelf) beside the year.
 * - Shelves: one list, a tap opens a book.
 * - Behind "Charts, reading streak and goal": the monthly chart, the year's
 *   facts and the yearly goal field. The brief moves the goal to Plan,
 *   Goals; that page is outside this change, so the field stays here.
 * - Learnings and saved links, side by side, last.
 */
export function Reading() {
  const { data, setSettings, addBook, updateBook } = useJournal()
  const books = data.books ?? []
  const today = todayISO()
  const sum = readingSummary(books, today)
  const goal = data.settings.readingGoalBooks ?? 0
  const projected = projectedBooksThisYear(books, today)
  const phone = useDevice() === 'mobile'
  const [adding, setAdding] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [author, setAuthor] = useState('')
  const idle = new Map(staleBooks(books, today).map((s) => [s.book.id, s.idleDays]))

  // "Add book" opens the form and moves focus to its first field.
  useEffect(() => {
    if (adding) document.getElementById('add-book-title')?.focus()
  }, [adding])

  function add() {
    const t = title.trim()
    if (!t) { notify.info('Name the book', 'A title is the one field a book needs.'); return }
    addBook({ title: t, author: author.trim() || undefined, status: 'want' })
    setTitle('')
    setAuthor('')
    setAdding(false)
  }

  const status = goal > 0
    ? `${sum.finishedThisYear} of ${goal} books finished this year. ${sum.pages.toLocaleString()} pages.`
    : `${sum.finishedThisYear} ${sum.finishedThisYear === 1 ? 'book' : 'books'} finished this year. ${sum.pages.toLocaleString()} pages.`

  return (
    <Page width="wide">
      <PageHeaderSlot
        status={status}
        action={<Button variant="secondary" size="lg" aria-expanded={adding} onClick={() => setAdding((v) => !v)}>Add book</Button>}
      />

      {adding && (
        <Card title="Add book" right={<button type="button" onClick={() => setAdding(false)} className="min-h-11 px-2 text-label text-sec-text hover:underline">Close</button>} hideInfo>
          <form
            className="flex flex-wrap items-end gap-3"
            onSubmit={(e) => { e.preventDefault(); add() }}
          >
            <label className="min-w-[12rem] flex-1 text-label text-fg-2">
              Title
              <input id="add-book-title" value={title} onChange={(e) => setTitle(e.target.value)} className={field} />
            </label>
            <label className="min-w-[10rem] flex-1 text-label text-fg-2">
              Author, if you know it
              <input value={author} onChange={(e) => setAuthor(e.target.value)} className={field} />
            </label>
            <Button type="submit" variant="secondary" size="lg">Add to Want to read</Button>
          </form>
        </Card>
      )}

      <div className="@container/reading">
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 @3xl/reading:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <NowReading
            // The leading book is the first on the Reading shelf: one rule,
            // not a "featured" flag to keep in sync.
            book={shelf(books, 'reading')[0]}
            onUpdatePage={(id, page) => updateBook(id, { currentPage: page })}
          />
          <YearCard
            year={today.slice(0, 4)}
            finished={sum.finishedThisYear}
            goal={goal}
            pages={sum.pages}
            projected={projected}
            moreOpen={moreOpen}
            onMore={() => setMoreOpen((v) => !v)}
          />
        </div>
      </div>

      {moreOpen && (
        <section id="reading-more" aria-label="Charts, reading streak and goal">
          <Card title="Yearly goal" hideInfo>
            <label className="flex flex-wrap items-center gap-3 text-body text-fg-1">
              Books to finish this year
              <input
                type="number"
                min={0}
                inputMode="numeric"
                value={goal || ''}
                onChange={(e) => setSettings({ readingGoalBooks: Math.max(0, Number(e.target.value) || 0) })}
                className="h-12 w-24 rounded-control border border-line-strong bg-transparent px-3 text-body text-fg-1"
              />
            </label>
            {projected != null && <p className="mt-2 text-body text-fg-2">At this pace you finish {projected} this year.</p>}
          </Card>
          {/* A phone draws no charts (COD-468). */}
          {!phone && (
            <ReadingReview
              books={books}
              today={today}
              streak={readingStreak(books, today)}
              avgDays={averageDaysToFinish(books)}
              pagesRead={sum.pages}
            />
          )}
        </section>
      )}

      <Shelves books={books} idle={idle} />

      {/* Learnings and saved links share a row: the same question in two
          tenses, what a finished book left you with and what you have not
          started. */}
      <div className="@container/later">
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 @3xl/later:grid-cols-2">
          <LearningFeed books={books} />
          <ReadLater />
        </div>
      </div>
    </Page>
  )
}
