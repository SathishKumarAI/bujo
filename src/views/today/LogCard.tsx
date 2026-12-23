import { isOpenStatus } from '../../lib/bullets'
import { useState } from 'react'
import { useJournal } from '../../store'
import { addDays, isFutureDay } from '../../lib/date'
import type { Entry } from '../../lib/types'
import { Card, Input } from '../../components/ui'
import { Button } from '../../components/ui/button'
import { CaptureBar } from '../../components/CaptureBar'
import { EntryRow } from '../../components/EntryRow'
import { justCapturedProps, useJustCaptured } from '../../components/CaptureReceipt'
import { ENTRY_KEY } from '../../lib/recordKeys'

/**
 * TODAY'S LOG · the day's tasks as checkbox rows, its events and notes below.
 *
 * Owns: the checkbox, the task's inline edit form (edit, important, move to
 * tomorrow, drop, delete), "Add task" and "Carry forward". Does NOT own how a
 * line is parsed (`CaptureBar`) or a non-task row (`EntryRow`).
 *
 * Redesign brief, Today: delete lives INSIDE the task, so a stray tap on the
 * list cannot erase one; the store's `deleteEntry` raises the Undo message,
 * which is the safety, so Delete is not drawn red. Sub-screen review: ONE line
 * open at a time, tasks and notes alike (`openId`); opening one shuts the
 * other, and its typed text is kept on the way (commit on blur).
 * The capture box opens in place under "Add task" and takes focus, the
 * shared "More" rule. Everything `EntryRow`'s status dot cycled through
 * (done, moved, dropped) is still one tap inside the sheet.
 */
export function LogCard({ date }: { date: string }) {
  const { data, migrateEntry } = useJournal()
  const [adding, setAdding] = useState(false)
  const [openId, setOpenId] = useState<string | null>(null)
  const future = isFutureDay(date)
  const dayEntries = data.entries.filter((e) => e.date === date && !e.collection)
  const tasks = dayEntries.filter((e) => e.type === 'task')
  const others = dayEntries.filter((e) => e.type !== 'task')
  const open = tasks.filter((e) => isOpenStatus(e.status)).length
  const carryover = data.entries.filter(
    (e) => e.date === addDays(date, -1) && e.type === 'task' && isOpenStatus(e.status) && !e.collection,
  )
  const openProps = (id: string) => ({ open: openId === id, onOpenChange: (o: boolean) => setOpenId(o ? id : null) })

  const startAdding = () => {
    setAdding(true)
    // After the render that draws the box.
    requestAnimationFrame(() => document.querySelector<HTMLInputElement>('input[aria-label="Smart capture"]')?.focus())
  }

  return (
    <Card
      title="Today’s log"
      hideInfo
      right={tasks.length > 0 ? <span className="text-body tabular-nums text-fg-2">{open} open</span> : undefined}
    >
      {dayEntries.length === 0 && (
        <p className="text-body text-fg-2">
          {future ? 'This day has not happened yet.' : 'Nothing logged yet. Tasks, events and notes go here.'}
        </p>
      )}
      {tasks.length > 0 && (
        <ul className="divide-y divide-line">
          {tasks.map((e) => <TaskRow key={e.id} entry={e} date={date} {...openProps(e.id)} />)}
        </ul>
      )}
      {others.length > 0 && (
        <ul className={tasks.length > 0 ? 'mt-2 border-t border-line pt-2 sm:mt-3 sm:pt-3' : ''}>
          {others.map((e) => <EntryRow key={e.id} entry={e} {...openProps(e.id)} />)}
        </ul>
      )}

      {adding && !future && <div className="mt-4"><CaptureBar date={date} /></div>}

      {!future && (
        // `mt-3` on a phone: the Log tab is one screen at 390x844.
        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 sm:mt-4">
          {!adding && <Button size="lg" onClick={startAdding}>Add task</Button>}
          {carryover.length > 0 && (
            <button
              type="button"
              onClick={() => carryover.forEach((e) => migrateEntry(e.id, date))}
              className="min-h-11 text-body font-semibold text-sec-text hover:underline"
            >
              Carry forward {carryover.length} from yesterday
            </button>
          )}
        </div>
      )}
    </Card>
  )
}

const STATUS_WORD: Partial<Record<Entry['status'], string>> = { started: 'Started', migrated: 'Moved', dropped: 'Dropped', scheduled: 'Scheduled' }

/** One task: a real checkbox (done or open), and its text, which opens the task in place. */
function TaskRow({ entry, date, open, onOpenChange }: { entry: Entry; date: string; open: boolean; onOpenChange: (open: boolean) => void }) {
  const justNew = useJustCaptured().has(ENTRY_KEY(entry.id))
  const { updateEntry } = useJournal()
  const done = entry.status === 'done'
  const closed = done || entry.status === 'dropped' || entry.status === 'migrated'
  const word = STATUS_WORD[entry.status]
  return (
    // Ringed like `EntryRow` when Search or add just wrote it: the receipt's
    // other half, and what the a11y gate's receipt scan looks for.
    <li {...justCapturedProps(justNew)} className={justNew ? 'just-captured' : undefined}>
    <div className="flex min-h-14 items-center gap-3">
      <label className="grid size-11 shrink-0 cursor-pointer place-items-center">
        <input
          type="checkbox"
          checked={done}
          onChange={() => updateEntry(entry.id, { status: done ? 'open' : 'done' })}
          aria-label={`Done: ${entry.text}`}
          className="size-6 cursor-pointer accent-sec-fill"
        />
      </label>
      <button
        type="button"
        onClick={() => onOpenChange(!open)}
        aria-expanded={open}
        className={`min-h-11 min-w-0 flex-1 text-left text-body ${closed ? 'text-fg-2 line-through' : 'text-fg-1'}`}
      >
        {entry.important && <span className="mr-1 font-semibold no-underline">Important:</span>}
        {entry.text}
      </button>
      {word && <span className="shrink-0 text-body text-fg-2">{word}</span>}
    </div>
    {open && <TaskForm key={entry.id} entry={entry} date={date} onClose={() => onOpenChange(false)} />}
    </li>
  )
}

/** The task's own form, under its row: everything that changes or removes it. */
function TaskForm({ entry, date, onClose }: { entry: Entry; date: string; onClose: () => void }) {
  const { updateEntry, toggleImportant, migrateEntry, deleteEntry } = useJournal()
  const [text, setText] = useState(entry.text)
  const commit = () => { const t = text.trim(); if (t && t !== entry.text) updateEntry(entry.id, { text: t }) }
  return (
    <div className="collapse-in mb-3 ml-14 flex flex-col gap-3">
      <Input
        autoFocus
        aria-label="What to do"
        className="h-11"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => { if (e.key === 'Enter') { commit(); onClose() } if (e.key === 'Escape') { setText(entry.text); onClose() } }}
      />
      <label className="flex min-h-11 items-center gap-3 text-body text-fg-1">
        <input type="checkbox" checked={entry.important} onChange={() => toggleImportant(entry.id)} className="size-5 accent-sec-fill" />
        Important
      </label>
      <div className="flex flex-wrap gap-2">
        <Button size="lg" onClick={() => { commit(); onClose() }}>Done</Button>
        {/* Started is a step on the way, so it is undone in its own words;
            Reopen is for a task that was closed (done, dropped, moved). */}
        {entry.status === 'open' && (
          <Button size="lg" onClick={() => updateEntry(entry.id, { status: 'started' })}>Mark started</Button>
        )}
        {entry.status === 'started' && (
          <Button size="lg" onClick={() => updateEntry(entry.id, { status: 'open' })}>Not started</Button>
        )}
        {!isOpenStatus(entry.status) && (
          <Button size="lg" onClick={() => updateEntry(entry.id, { status: 'open' })}>Reopen</Button>
        )}
        <Button size="lg" onClick={() => { commit(); migrateEntry(entry.id, addDays(date, 1)); onClose() }}>Move to tomorrow</Button>
        {entry.status !== 'dropped' && (
          <Button size="lg" onClick={() => updateEntry(entry.id, { status: 'dropped' })}>Drop</Button>
        )}
        {/* Not red: the store raises the Undo message, which is the safety. */}
        <Button size="lg" variant="ghost" onClick={() => { deleteEntry(entry.id); onClose() }}>Delete</Button>
      </div>
    </div>
  )
}
