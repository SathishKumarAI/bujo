import { ListBullets } from '@/components/icons'
import { useEffect, useRef, useState } from 'react'
import { Card } from '../ui'
import { Button } from '../ui/button'

/** Which list is open under the card. The view owns it. */
export type OpenList =
  | { kind: 'collection'; id: string }
  | { kind: 'inbox' }
  | { kind: 'people' }
  | { kind: 'tag'; tag: string }
  | null

/**
 * "Your lists": one tile per collection, then Inbox and People and birthdays,
 * then the tags as chips (round two, "Mind: Collections"). A tile or chip
 * opens its list in place, under the card.
 *
 * Owns the card and the one-field New collection form. Was the Index band,
 * which listed every collection and tag a second time beside the bands that
 * already listed them; and the count bars, which are gone (a count is one
 * number, not a chart).
 */
export function ListTiles({
  collections,
  inboxCount,
  peopleCount,
  tags,
  open,
  onOpen,
  creating,
  onCreating,
  onCreate,
}: {
  collections: { id: string; name: string; icon: string; count: number }[]
  inboxCount: number
  peopleCount: number
  tags: { tag: string; count: number }[]
  open: OpenList
  onOpen: (o: OpenList) => void
  creating: boolean
  onCreating: (v: boolean) => void
  onCreate: (name: string) => void
}) {
  const [name, setName] = useState('')
  const nameRef = useRef<HTMLInputElement>(null)
  useEffect(() => { if (creating) nameRef.current?.focus() }, [creating])

  const is = (o: OpenList) => JSON.stringify(o) === JSON.stringify(open)
  const toggle = (o: OpenList) => onOpen(is(o) ? null : o)
  const tile = (on: boolean) =>
    `flex min-h-28 flex-col justify-between gap-3 rounded-control p-4 text-left transition-colors ${
      on ? 'bg-sec-fill text-sec-on-fill' : 'bg-sec-soft text-sec-text hover:shadow-raise'
    }`
  const plural = (n: number, one: string, many: string) => (n === 0 ? 'Empty' : `${n} ${n === 1 ? one : many}`)

  return (
    <Card icon={ListBullets} title="Your lists" hideInfo>
      {creating && (
        <form
          className="mb-4 flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault()
            if (!name.trim()) return
            onCreate(name.trim())
            setName('')
          }}
        >
          <label className="min-w-[12rem] flex-1 text-label text-fg-2">
            Name of the new collection
            <input
              ref={nameRef}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 h-12 w-full rounded-control border border-line-strong bg-transparent px-3 text-body text-fg-1"
            />
          </label>
          <Button type="submit" variant="primary" size="lg">Create</Button>
          <Button type="button" variant="ghost" size="lg" onClick={() => onCreating(false)}>Cancel</Button>
        </form>
      )}

      <ul className="grid grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-3">
        {collections.map((c) => {
          const on = is({ kind: 'collection', id: c.id })
          return (
            <li key={c.id}>
              <button type="button" aria-expanded={on} className={`${tile(on)} w-full`} onClick={() => toggle({ kind: 'collection', id: c.id })}>
                <span className="text-heading font-bold"><span aria-hidden className="mr-2">{c.icon}</span>{c.name}</span>
                <span className="text-body">{plural(c.count, 'item', 'items')}</span>
              </button>
            </li>
          )
        })}
        <li>
          <button type="button" aria-expanded={is({ kind: 'inbox' })} className={`${tile(is({ kind: 'inbox' }))} w-full`} onClick={() => toggle({ kind: 'inbox' })}>
            <span className="text-heading font-bold">Inbox</span>
            <span className="text-body">{inboxCount ? plural(inboxCount, 'item', 'items') : 'Empty. Items without a date wait here.'}</span>
          </button>
        </li>
        <li>
          <button type="button" aria-expanded={is({ kind: 'people' })} className={`${tile(is({ kind: 'people' }))} w-full`} onClick={() => toggle({ kind: 'people' })}>
            <span className="text-heading font-bold">People and birthdays</span>
            <span className="text-body">{peopleCount ? plural(peopleCount, 'person', 'people') : 'Add friends and their dates'}</span>
          </button>
        </li>
      </ul>

      <h3 className="mt-6 text-body font-medium text-fg-1">Tags</h3>
      {tags.length === 0 ? (
        <p className="mt-1 text-body text-fg-2">Add a #tag to any entry and it shows here.</p>
      ) : (
        <ul className="mt-2 flex flex-wrap gap-2">
          {tags.map((t) => {
            const on = is({ kind: 'tag', tag: t.tag })
            return (
              <li key={t.tag}>
                <button
                  type="button"
                  aria-expanded={on}
                  onClick={() => toggle({ kind: 'tag', tag: t.tag })}
                  className={`min-h-11 rounded-pill border px-4 text-body ${
                    on ? 'border-transparent bg-sec-fill text-sec-on-fill' : 'border-line-strong text-fg-1 hover:bg-ink-2'
                  }`}
                >
                  #{t.tag}, {t.count}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}
