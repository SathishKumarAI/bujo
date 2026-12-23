import { BookOpen } from '@/components/icons'
import { useState } from 'react'
import { Card } from '../ui'
import { Button } from '../ui/button'
import { BookCover, BookDetails } from './BookRow'
import { progressPct, estimatedFinish } from '../../lib/reading'
import { prettyDay, todayISO } from '../../lib/date'
import type { Book } from '../../lib/types'

/**
 * "Now reading": the one book you are reading, said once (round two,
 * "Mind: Reading"). Title and cover, progress, the finish date, a page field
 * with minus and plus 10, and Update page, the screen's one primary.
 *
 * Owns the card and the page draft. Which book leads is the view's decision
 * (the first on the Reading shelf). The page field is a draft until Update
 * page, so a half-typed number never lands in the journal.
 */
export function NowReading({ book, onUpdatePage }: { book: Book | undefined; onUpdatePage: (id: string, page: number) => void }) {
  return (
    <Card icon={BookOpen} title="Now reading" hideInfo>
      {book ? (
        // Keyed on the book and its stored page, so the draft resets when
        // either changes elsewhere.
        <Reading key={`${book.id}:${book.currentPage ?? 0}`} book={book} onUpdatePage={onUpdatePage} />
      ) : (
        <p className="text-body text-fg-2">Nothing on the go. Open a book on the shelf below and set its shelf to Reading.</p>
      )}
    </Card>
  )
}

function Reading({ book, onUpdatePage }: { book: Book; onUpdatePage: (id: string, page: number) => void }) {
  const [page, setPage] = useState(String(book.currentPage ?? 0))
  const [saved, setSaved] = useState(false)
  const [notesOpen, setNotesOpen] = useState(false)
  const pct = progressPct(book)
  const est = estimatedFinish(book, todayISO())
  const notes = (book.learnings?.length ?? 0) + (book.notes ? 1 : 0)
  const total = book.totalPages
  const n = Number(page)
  const valid = page !== '' && Number.isFinite(n) && n >= 0 && (!total || n <= total)
  const step = (d: number) => setPage(String(Math.max(0, Math.min(total ?? Infinity, (Number(page) || 0) + d))))

  function update() {
    if (!valid) return
    onUpdatePage(book.id, n)
    setSaved(true)
  }

  return (
    <div className="flex flex-wrap gap-6">
      <BookCover book={book} size="lg" />
      <div className="min-w-0 flex-1 basis-64">
        <p className="text-title font-bold text-fg-1">{pct}% read</p>
        <div className="mt-2 h-2.5 rounded-pill bg-ink-2" aria-hidden>
          <div className="h-full rounded-pill bg-sec-fill" style={{ width: `${pct}%` }} />
        </div>
        {est && <p className="mt-2 text-body text-fg-2">At this pace you finish around {prettyDay(est.iso)}.</p>}

        <label htmlFor="now-page" className="mt-4 block text-body font-medium text-fg-1">
          Page{total ? `, of ${total}` : ''}
        </label>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="lg" onClick={() => step(-10)} aria-label="−10 pages">−10</Button>
          <input
            id="now-page"
            type="number"
            inputMode="numeric"
            min={0}
            max={total}
            value={page}
            aria-invalid={!valid}
            aria-describedby={valid ? undefined : 'now-page-error'}
            onChange={(e) => { setPage(e.target.value); setSaved(false) }}
            onKeyDown={(e) => e.key === 'Enter' && update()}
            className="h-12 w-28 rounded-control border border-line-strong bg-transparent px-3 text-body text-fg-1"
          />
          <Button variant="secondary" size="lg" onClick={() => step(10)} aria-label="+10 pages">+10</Button>
          <Button variant="primary" size="lg" onClick={update}>{saved ? 'Saved' : 'Update page'}</Button>
        </div>
        {!valid && (
          <p id="now-page-error" className="mt-1 text-label text-danger-text">
            {total ? `Type a page from 0 to ${total}.` : 'Type a page number.'}
          </p>
        )}

        <button
          type="button"
          aria-expanded={notesOpen}
          onClick={() => setNotesOpen((v) => !v)}
          className="mt-3 min-h-11 text-body font-medium text-sec-text hover:underline"
        >
          {notes ? `${notes} ${notes === 1 ? 'note' : 'notes'}` : 'Notes and details'}
        </button>
      </div>
      {notesOpen && <div className="basis-full"><BookDetails book={book} /></div>}
    </div>
  )
}
