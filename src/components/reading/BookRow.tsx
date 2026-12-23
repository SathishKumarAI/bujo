import { useState } from 'react'
import { useJournal } from '../../store'
import { useConfirm } from '../ConfirmDialog'
import { Button } from '../ui/button'
import { prettyDay, todayISO } from '../../lib/date'
import type { Book, BookStatus } from '../../lib/types'

const SHELF_LABEL: Record<BookStatus, string> = {
  reading: 'Reading',
  want: 'Want to read',
  finished: 'Finished',
}

const field = 'mt-1 w-full rounded-control border border-line-strong bg-transparent px-3 py-2 text-body text-fg-1'

/**
 * A book's small cover: its title and author on the section's deep color.
 * Drawn, not fetched: the app stores no cover images.
 */
export function BookCover({ book, size = 'sm' }: { book: Book; size?: 'sm' | 'lg' }) {
  return (
    <div
      aria-hidden
      className={`flex shrink-0 flex-col justify-between rounded-control bg-sec-deep p-3 text-white ${
        size === 'lg' ? 'h-48 w-34' : 'h-24 w-17'
      }`}
    >
      <span className={`line-clamp-4 wrap-anywhere font-bold ${size === 'lg' ? 'text-heading' : 'text-label'} leading-tight`}>{book.title}</span>
      {size === 'lg' && book.author && <span className="line-clamp-2 text-label">{book.author}</span>}
    </div>
  )
}

/**
 * One book on the Shelves list: the book on the left, its shelf on the right
 * (round two, "Mind: Reading"). A tap opens `BookDetails` under it. Which book
 * is open is the list's (`Shelves`): one at a time (sub-screen review).
 */
export function BookRow({ book, idleDays, open, onToggle }: { book: Book; idleDays?: number; open: boolean; onToggle: () => void }) {
  const notes = (book.learnings?.length ?? 0) + (book.notes ? 1 : 0)
  return (
    <li className="py-3">
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className="flex w-full items-center gap-4 rounded-control text-left hover:bg-ink-2"
      >
        <BookCover book={book} />
        <span className="min-w-0 flex-1">
          <span className="block text-body font-medium text-fg-1">{book.title}</span>
          {book.author && <span className="block text-label text-fg-2">{book.author}</span>}
          {idleDays != null && <span className="block text-label text-fg-2">No new page in {idleDays} days</span>}
        </span>
        <span className="shrink-0 text-right text-label text-fg-2">
          <span className="block">
            {SHELF_LABEL[book.status]}
            {book.status === 'finished' && book.rating ? `, ${book.rating} of 5` : ''}
          </span>
          {notes > 0 && <span className="block">{notes} {notes === 1 ? 'note' : 'notes'}</span>}
        </span>
      </button>
      {open && <BookDetails book={book} />}
    </li>
  )
}

/**
 * Everything you can do to one book: its shelf, its pages, its rating, its
 * notes and learnings, and delete. The shelf menu replaces the three
 * "→ Want / → Reading / → Finished" links; the rating is asked once a book
 * is finished.
 */
export function BookDetails({ book }: { book: Book }) {
  const store = useJournal()
  const confirm = useConfirm()
  const [learn, setLearn] = useState('')
  const learnings = book.learnings ?? []

  function move(status: BookStatus) {
    const patch: Partial<Book> = { status }
    if (status === 'reading' && !book.startedOn) patch.startedOn = todayISO()
    if (status === 'finished') {
      patch.finishedOn = todayISO()
      if (book.totalPages) patch.currentPage = book.totalPages
    }
    store.updateBook(book.id, patch)
  }

  function addLearning() {
    const t = learn.trim()
    if (!t) return
    store.addBookLearning(book.id, t, todayISO())
    setLearn('')
  }

  return (
    <div className="mt-3 grid gap-3 rounded-control bg-ink-0 p-4 @container">
      <div className="grid gap-3 @md:grid-cols-3">
        <label className="text-label text-fg-2">
          Shelf
          <select value={book.status} onChange={(e) => move(e.target.value as BookStatus)} className={`${field} min-h-11`}>
            {(Object.keys(SHELF_LABEL) as BookStatus[]).map((s) => (
              <option key={s} value={s}>{SHELF_LABEL[s]}</option>
            ))}
          </select>
        </label>
        <label className="text-label text-fg-2">
          Current page
          <input
            type="number"
            min={0}
            inputMode="numeric"
            value={book.currentPage ?? ''}
            onChange={(e) => store.updateBook(book.id, { currentPage: Math.max(0, Number(e.target.value) || 0) })}
            className={`${field} min-h-11`}
          />
        </label>
        <label className="text-label text-fg-2">
          Total pages
          <input
            type="number"
            min={0}
            inputMode="numeric"
            value={book.totalPages ?? ''}
            onChange={(e) => {
              // Empty means "not set"; a typed 0 is a number. Collapsing the
              // two once deleted a 320-page count on a typed 0.
              const raw = e.target.value
              if (raw === '') return store.updateBook(book.id, { totalPages: undefined })
              const n = Number(raw)
              if (Number.isFinite(n)) store.updateBook(book.id, { totalPages: Math.max(0, n) })
            }}
            className={`${field} min-h-11`}
          />
        </label>
      </div>

      {book.status === 'finished' && (
        <fieldset>
          <legend className="text-label text-fg-2">Your rating</legend>
          <div className="mt-1 flex flex-wrap gap-2">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => store.updateBook(book.id, { rating: n })}
                aria-pressed={book.rating === n}
                className={`min-h-11 min-w-11 rounded-pill border px-3 text-body ${
                  book.rating === n ? 'border-transparent bg-sec-sel text-sec-on-sel' : 'border-line-strong text-fg-1 hover:bg-ink-2'
                }`}
              >
                {n} of 5
              </button>
            ))}
          </div>
        </fieldset>
      )}

      <label className="text-label text-fg-2">
        Link
        <input
          value={book.link ?? ''}
          onChange={(e) => store.updateBook(book.id, { link: e.target.value || undefined })}
          className={`${field} min-h-11`}
        />
      </label>
      {book.link && (
        <a href={book.link} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center text-label text-sec-text">
          Open the link for {book.title}
        </a>
      )}
      <label className="text-label text-fg-2">
        Notes
        <textarea
          value={book.notes ?? ''}
          onChange={(e) => store.updateBook(book.id, { notes: e.target.value || undefined })}
          rows={2}
          className={`${field} resize-none field-sizing-content`}
        />
      </label>

      <div>
        <p className="text-label text-fg-2">What you learned</p>
        {learnings.length > 0 && (
          <ul className="mt-1 divide-y divide-line">
            {learnings.map((l, i) => (
              <li key={i} className="flex items-center gap-3 py-1 text-body text-fg-1">
                <span className="shrink-0 text-label text-fg-2">{prettyDay(l.date)}</span>
                <span className="min-w-0 flex-1">{l.text}</span>
                <Button variant="danger" size="lg" onClick={() => store.removeBookLearning(book.id, i)} aria-label={`Delete learning: ${l.text}`}>
                  Delete
                </Button>
              </li>
            ))}
          </ul>
        )}
        <label htmlFor={`learn-${book.id}`} className="field-label mt-2">Add a learning</label>
        <div className="mt-1 flex gap-2">
          <input
            id={`learn-${book.id}`}
            value={learn}
            onChange={(e) => setLearn(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && addLearning()}
            aria-label={`Add a learning to ${book.title}`}
            className={`${field} mt-0 min-h-11 flex-1`}
          />
          <Button variant="secondary" size="lg" onClick={addLearning}>Add</Button>
        </div>
      </div>

      <div>
        <Button
          variant="danger"
          size="lg"
          onClick={async () => {
            if (!(await confirm({ title: `Delete “${book.title}”?`, description: 'Its pages, rating, notes and learnings go with it.', confirmLabel: 'Delete', destructive: true }))) return
            store.removeBook(book.id)
          }}
        >
          Delete book
        </Button>
      </div>
    </div>
  )
}
