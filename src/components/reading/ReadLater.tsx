import { Bookmark } from '@/components/icons'
import { useState } from 'react'
import { useJournal } from '../../store'
import { Card } from '../ui'
import { Button } from '../ui/button'
import { CheckRow } from '../ui/checkbox'
import { notify } from '../../lib/notify'

const field = 'mt-1 h-12 w-full rounded-control border border-line-strong bg-transparent px-3 text-body text-fg-1'

/**
 * Read later: saved links, unread first.
 *
 * Owns the save form and the list. A link is a checkbox row (ticked = read),
 * an Open link and a labelled Delete; the store's delete offers Undo for ten
 * seconds, so it does not ask first. Was a 16px hand-drawn box, a truncated
 * anchor and a trash icon that appeared on hover only.
 */
export function ReadLater() {
  const store = useJournal()
  const links = [...(store.data.readLinks ?? [])].sort(
    (a, b) => Number(a.done) - Number(b.done) || b.createdAt.localeCompare(a.createdAt),
  )
  const [url, setUrl] = useState('')
  const [title, setTitle] = useState('')
  const [error, setError] = useState(false)

  function add() {
    const u = url.trim()
    if (!u) { setError(true); return }
    store.addReadLink({ url: /^https?:\/\//.test(u) ? u : `https://${u}`, title: title.trim() || undefined })
    notify.success('Link saved')
    setUrl('')
    setTitle('')
    setError(false)
  }

  return (
    <Card icon={Bookmark} title="Read later" right={<span className="text-label text-fg-2">{links.filter((l) => !l.done).length} to read</span>} hideInfo>
      <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); add() }}>
        <label className="min-w-[12rem] flex-1 text-label text-fg-2">
          Link
          <input
            value={url}
            onChange={(e) => { setUrl(e.target.value); setError(false) }}
            aria-invalid={error}
            aria-describedby={error ? 'read-later-error' : undefined}
            className={field}
          />
        </label>
        <label className="min-w-[8rem] flex-1 text-label text-fg-2">
          Title, if you want one
          <input value={title} onChange={(e) => setTitle(e.target.value)} className={field} />
        </label>
        <Button type="submit" variant="secondary" size="lg">Save link</Button>
      </form>
      {error && <p id="read-later-error" className="mt-1 text-label text-danger-text">Paste a link first.</p>}

      {links.length === 0 ? (
        <p className="mt-4 text-body text-fg-2">Links you save to read later show here.</p>
      ) : (
        <ul className="mt-3 divide-y divide-line">
          {links.map((l) => {
            const name = l.title || l.url
            return (
              <li key={l.id} className="flex flex-wrap items-center gap-x-3">
                <CheckRow
                  checked={!!l.done}
                  onCheckedChange={() => store.updateReadLink(l.id, { done: !l.done })}
                  className="min-w-0 flex-1 basis-48"
                >
                  <span className={l.done ? 'text-fg-2 line-through' : 'text-fg-1'}>{name}</span>
                </CheckRow>
                <a href={l.url} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center px-1 text-label font-medium text-sec-text hover:underline" aria-label={`Open ${name}`}>
                  Open
                </a>
                <Button variant="danger" size="lg" onClick={() => store.removeReadLink(l.id)} aria-label={`Delete ${name}`}>
                  Delete
                </Button>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}
