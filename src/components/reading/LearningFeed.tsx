import { Lightbulb } from '@/components/icons'
import { useState } from 'react'
import { Card } from '../ui'
import { allLearnings } from '../../lib/reading'
import { prettyDay } from '../../lib/date'
import type { Book } from '../../lib/types'

/**
 * Learnings: every dated note from every book, newest first, with a search.
 *
 * Owns the card and the search text; `allLearnings` filters. Drawn only once
 * a learning exists: the empty case is a book's own "What you learned".
 */
export function LearningFeed({ books }: { books: Book[] }) {
  const [q, setQ] = useState('')
  const total = books.reduce((n, b) => n + (b.learnings?.length ?? 0), 0)
  const entries = allLearnings(books, q)
  if (total === 0) return null

  return (
    <Card icon={Lightbulb} title="Learnings" right={<span className="text-label text-fg-2">{total} across your books</span>} hideInfo>
      <label className="block text-label text-fg-2">
        Search learnings
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="mt-1 h-12 w-full rounded-control border border-line-strong bg-transparent px-3 text-body text-fg-1"
        />
      </label>
      {entries.length === 0 ? (
        <p className="mt-4 text-body text-fg-2">No learning matches that search.</p>
      ) : (
        <ul className="mt-3 max-h-96 divide-y divide-line overflow-y-auto" tabIndex={0} aria-label="Learning feed">
          {entries.map((l, i) => (
            <li key={i} className="grid grid-cols-[6rem_1fr] gap-4 py-2.5 text-body">
              <span className="text-label text-fg-2">{prettyDay(l.date)}</span>
              <span>
                <span className="text-fg-1">{l.text}</span>
                <span className="mt-0.5 block text-label text-fg-2">{l.bookTitle}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
