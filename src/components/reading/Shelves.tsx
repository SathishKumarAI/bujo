import { useState } from 'react'
import { Books } from '@/components/icons'
import { Card } from '../ui'
import { BookRow } from './BookRow'
import { shelf } from '../../lib/reading'
import type { Book } from '../../lib/types'

/**
 * "Shelves": one list of every book, the book on the left and its shelf on
 * the right (round two, "Mind: Reading"). A tap opens the book in place:
 * shelf, pages, rating, notes, delete (`BookDetails`).
 *
 * Owns the list and its order: Reading first, then Want to read, then
 * Finished, which is the order you reach for them. Was three columns, each
 * with move links, notes and a delete icon on every row.
 *
 * One book open at a time (sub-screen review: three open made the page
 * 4,238px). Opening one closes the last; not sticky, a visit's choice.
 */
export function Shelves({ books, idle }: { books: Book[]; idle: Map<string, number> }) {
  const ordered = [...shelf(books, 'reading'), ...shelf(books, 'want'), ...shelf(books, 'finished')]
  const [openId, setOpenId] = useState<string | null>(null)
  return (
    <Card icon={Books} title="Shelves" right={<span className="text-label text-fg-2">{books.length} {books.length === 1 ? 'book' : 'books'}</span>} hideInfo>
      {ordered.length === 0 ? (
        <p className="text-body text-fg-2">Your books show here. Add one with Add book at the top.</p>
      ) : (
        <ul className="divide-y divide-line">
          {ordered.map((b) => <BookRow key={b.id} book={b} idleDays={idle.get(b.id)} open={openId === b.id} onToggle={() => setOpenId(openId === b.id ? null : b.id)} />)}
        </ul>
      )}
    </Card>
  )
}
