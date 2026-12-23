import { CalendarBlank, Image } from '@/components/icons'
import { useState, type ReactNode } from 'react'
import { Card } from '../ui'
import { Button } from '../ui/button'
import { useConfirm } from '../ConfirmDialog'
import { EntryRow } from '../EntryRow'
import { collectionProgress } from '../../lib/bullets'
import { prettyDay } from '../../lib/date'
import type { Collection, Entry } from '../../lib/types'

/**
 * The lists that open in place from "Your lists", and the two side cards
 * (round two, "Mind: Collections").
 *
 * Owns how an open list draws: a card with the list's name, Close, and its
 * entries. `EntryRow` owns an entry: it is the same row the journal uses
 * everywhere, so an entry never looks like a different object on this page.
 */
function Panel({ title, onClose, children, right }: { title: ReactNode; onClose: () => void; children: ReactNode; right?: ReactNode }) {
  return (
    <Card
      title={title}
      right={
        <span className="flex items-center gap-2">
          {right}
          <button type="button" onClick={onClose} className="min-h-11 px-2 text-label text-sec-text hover:underline">Close</button>
        </span>
      }
      hideInfo
    >
      {children}
    </Card>
  )
}

const entryList = (entries: Entry[]) => (
  <ul className="border-t border-line">
    {entries.map((e) => <EntryRow key={e.id} entry={e} />)}
  </ul>
)

/** One collection: add to it, its checklist progress, its entries, delete. */
export function CollectionPanel({
  collection,
  entries,
  onAddEntry,
  onRemove,
  onClose,
}: {
  collection: Collection
  entries: Entry[]
  onAddEntry: (text: string) => void
  onRemove: () => void
  onClose: () => void
}) {
  const [text, setText] = useState('')
  const confirm = useConfirm()
  const items = entries.filter((e) => e.collection === collection.id)
  const progress = collectionProgress(entries, collection.id)

  return (
    <Panel
      title={<><span aria-hidden className="mr-2">{collection.icon}</span>{collection.name}</>}
      onClose={onClose}
      right={
        <Button
          variant="danger"
          size="lg"
          onClick={async () => {
            // Asks first: it deleted the collection on the first tap once.
            if (!(await confirm({ title: `Delete “${collection.name}”?`, description: `${items.length} entr${items.length === 1 ? 'y stays' : 'ies stay'} in your journal; the collection page goes.`, confirmLabel: 'Delete', destructive: true }))) return
            onRemove()
          }}
        >
          Delete
        </Button>
      }
    >
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          if (!text.trim()) return
          onAddEntry(text)
          setText('')
        }}
      >
        <label className="min-w-[12rem] flex-1 text-label text-fg-2">
          Add to {collection.name}
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="mt-1 h-12 w-full rounded-control border border-line-strong bg-transparent px-3 text-body text-fg-1"
          />
        </label>
        <Button type="submit" variant="secondary" size="lg">Add</Button>
      </form>

      {progress.total > 0 && (
        <p className="mt-3 text-body text-fg-2">
          {progress.done} of {progress.total} tasks done
        </p>
      )}
      <div className="mt-3">
        {items.length === 0 ? <p className="text-body text-fg-2">Empty. Add the first item above.</p> : entryList(items)}
      </div>
    </Panel>
  )
}

/** The inbox: entries captured with no day and no collection. */
export function InboxPanel({ entries, onClose }: { entries: Entry[]; onClose: () => void }) {
  return (
    <Panel title="Inbox" onClose={onClose}>
      {entries.length === 0
        ? <p className="text-body text-fg-2">Items you capture without a date wait here until you give them a day.</p>
        : entryList(entries)}
    </Panel>
  )
}

/** One tag's page, built from the entries that carry it, newest first. */
export function TagPanel({ tag, entries, onClose }: { tag: string; entries: Entry[]; onClose: () => void }) {
  const sorted = [...entries].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
  return (
    <Panel title={`#${tag}`} onClose={onClose}>
      {entryList(sorted)}
    </Panel>
  )
}

/** "Coming up": tasks and events dated after today, by date. Was "Future log". */
export function ComingUp({ future, onAddPerson }: { future: Entry[]; onAddPerson: () => void }) {
  return (
    <Card icon={CalendarBlank} title="Coming up" hideInfo>
      {future.length === 0 ? (
        <p className="text-body text-fg-2">Tasks and events dated after today show here.</p>
      ) : (
        <ul className="divide-y divide-line">
          {future.map((e) => (
            <li key={e.id} className="flex items-baseline justify-between gap-4 py-2.5 text-body">
              <span className="min-w-0 text-fg-1">{e.text}</span>
              <span className="shrink-0 text-fg-2">{prettyDay(e.date)}</span>
            </li>
          ))}
        </ul>
      )}
      <button type="button" onClick={onAddPerson} className="mt-3 min-h-11 text-body font-medium text-sec-text hover:underline">
        Add a person
      </button>
    </Card>
  )
}

/** Memories: every ▲ bullet, newest first. Drawn only once one exists. */
export function Memories({ memories }: { memories: Entry[] }) {
  if (memories.length === 0) return null
  return (
    <Card icon={Image} title="Memories" hideInfo>
      {entryList(memories)}
    </Card>
  )
}
