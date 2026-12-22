import { useState } from 'react'
import { useJournal } from '../store'
import { Page } from '../components/shell/Page'
import { PageHeaderSlot } from '../components/shell/PageHeaderSlot'
import { Card } from '../components/ui'
import { Button } from '../components/ui/button'
import { ListTiles, type OpenList } from '../components/collections/ListTiles'
import { CollectionPanel, ComingUp, InboxPanel, Memories, TagPanel } from '../components/collections/ListPanels'
import { People } from '../components/collections/People'
import { collectionBreakdown, inboxEntries, memoryBullets, tagIndex } from '../lib/bullets'
import { todayISO } from '../lib/date'

/**
 * Collections · find things that do not belong to a day (round two,
 * "Mind: Collections").
 *
 * Composition and the one piece of cross-card state: which list is open.
 *
 * - Header: one line, and New collection (opens a one-field form).
 * - Your lists: a tile per collection, Inbox, People and birthdays, then the
 *   tags as chips. A tile or chip opens its list in place, under the cards.
 * - Coming up (was "Future log"), and Memories once the first one exists.
 */
export function Collections() {
  const { data, addCollection, removeCollection, addEntry } = useJournal()
  const [open, setOpen] = useState<OpenList>(null)
  const [creating, setCreating] = useState(false)

  const today = todayISO()
  const tags = tagIndex(data.entries)
  const index = collectionBreakdown(data.entries, data.collections)
  const inbox = inboxEntries(data.entries)
  const future = data.entries.filter((e) => e.date > today).sort((a, b) => (a.date < b.date ? -1 : 1))
  const people = new Set([...(data.friends ?? []).map((f) => f.name), ...(data.birthdays ?? []).map((b) => b.name)]).size
  const openCollection = open?.kind === 'collection' ? data.collections.find((c) => c.id === open.id) : undefined
  const openTag = open?.kind === 'tag' ? tags.find((t) => t.tag === open.tag) : undefined
  const close = () => setOpen(null)

  const openList = (o: OpenList) => {
    setOpen(o)
    // A frame later, once the panel exists.
    if (o) setTimeout(() => document.getElementById('collections-open')?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' }), 0)
  }

  return (
    <Page width="wide">
      <PageHeaderSlot
        status="Lists, tags and people in one place."
        action={<Button variant="secondary" size="lg" aria-expanded={creating} onClick={() => setCreating((v) => !v)}>New collection</Button>}
      />

      <div className="@container/coll">
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 @3xl/coll:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <ListTiles
            collections={index}
            inboxCount={inbox.length}
            peopleCount={people}
            tags={tags.map((t) => ({ tag: t.tag, count: t.entries.length }))}
            open={open}
            onOpen={openList}
            creating={creating}
            onCreating={setCreating}
            onCreate={(name) => {
              addCollection(name, '📄')
              setCreating(false)
            }}
          />
          <div className="flex min-w-0 flex-col gap-5">
            <ComingUp future={future} onAddPerson={() => openList({ kind: 'people' })} />
            <Memories memories={memoryBullets(data.entries)} />
          </div>
        </div>
      </div>

      <div id="collections-open" className="scroll-mt-[calc(var(--header-h,3.5rem)+1rem)]">
        {openCollection && (
          <CollectionPanel
            collection={openCollection}
            entries={data.entries}
            onAddEntry={(text) => addEntry(today, text, openCollection.id)}
            onRemove={() => { removeCollection(openCollection.id); close() }}
            onClose={close}
          />
        )}
        {open?.kind === 'inbox' && <InboxPanel entries={inbox} onClose={close} />}
        {openTag && <TagPanel tag={openTag.tag} entries={openTag.entries} onClose={close} />}
        {open?.kind === 'people' && (
          <Card
            title="People and birthdays"
            right={<button type="button" onClick={close} className="min-h-11 px-2 text-label text-sec-text hover:underline">Close</button>}
            hideInfo
          >
            <People />
          </Card>
        )}
      </div>
    </Page>
  )
}
