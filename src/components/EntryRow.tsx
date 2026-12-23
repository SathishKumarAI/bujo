import { useId, useState } from 'react'
import { glyphFor } from '../lib/bullets'
import { cat, onRaised } from '../lib/colors'
import { useJournal } from '../store'
import type { Entry } from '../lib/types'
import { justCapturedProps, useJustCaptured } from './CaptureReceipt'
import { ENTRY_KEY } from '../lib/recordKeys'
import { Button } from './ui/button'
import { Input } from './ui'

/** Roughly two lines at the reading width — past this, an entry is a paragraph. */
const LONG_ENTRY = 180

/**
 * A single rapid-log line: tap the glyph to advance a task's status, tap the
 * text to open the line in place.
 *
 * Opened, the row holds everything that changes or removes it: the text,
 * Important, and Delete (the store raises Undo). Those used to be a `!` and a
 * trash icon at 16 to 23px, shown on hover only, so a phone could not see
 * them and one stray tap on the trash removed a line (redesign brief: "×,
 * trash icon, Remove" become "Delete, inside the opened item, with Undo").
 * Editing was a double-click, which a phone does not have.
 *
 * Rendered by Today, Collections, the tag pages and the inbox band.
 */
export function EntryRow({ entry, open: openProp, onOpenChange }: {
  entry: Entry
  /** Driven by a list that keeps one line open at a time (Today's log). */
  open?: boolean
  onOpenChange?: (open: boolean) => void
}) {
  // Marked here rather than at the five call sites. A capture that writes a
  // note can land in front of any of them.
  const justNew = useJustCaptured().has(ENTRY_KEY(entry.id))
  const { cycleStatus, toggleImportant, deleteEntry, updateEntry } = useJournal()
  const dropped = entry.status === 'dropped'
  const [openState, setOpenState] = useState(false)
  const open = openProp ?? openState
  const setOpen = (next: boolean | ((o: boolean) => boolean)) => {
    const v = typeof next === 'function' ? next(open) : next
    setOpenState(v)
    onOpenChange?.(v)
  }
  const [draft, setDraft] = useState(entry.text)
  const editId = useId()
  // A rapid log is meant to be scannable: long entries clamp to two lines with
  // a way to open them. On characters, not rendered height, so it is stable.
  const [expanded, setExpanded] = useState(false)
  const long = entry.text.length > LONG_ENTRY
  const task = entry.type === 'task'

  function commit() {
    const t = draft.trim()
    if (t && t !== entry.text) updateEntry(entry.id, { text: t })
    else setDraft(entry.text)
  }

  // The signature column: a 44px target with the glyph centred, so every mark
  // sits on one axis however the text wraps. Only a task has a status to
  // advance; on an event or a note the glyph is a mark, not a control.
  const glyph = (
    <span key={`${entry.type}-${entry.status}`} className="glyph-set inline-block">
      {glyphFor(entry.type, entry.status)}
    </span>
  )

  return (
    <li {...justCapturedProps(justNew)} className={`flex flex-col py-1 ${justNew ? 'just-captured' : ''}`}>
      <div className="flex items-start gap-1">
        {task ? (
          <button
            onClick={() => cycleStatus(entry.id)}
            aria-label={`Advance status of ${entry.text}`}
            title="Tap to cycle: task, done, moved, dropped"
            className="grid size-11 shrink-0 place-items-center font-mono text-heading text-fg-2 transition-colors hover:text-brand-text"
            style={{ color: entry.status === 'done' ? cat('green') : undefined }}
          >
            {glyph}
          </button>
        ) : (
          <span aria-hidden className="grid size-11 shrink-0 place-items-center font-mono text-heading text-fg-2">{glyph}</span>
        )}

        <span className="flex min-h-11 min-w-0 flex-1 flex-col items-start justify-center">
          <button
            type="button"
            aria-expanded={open}
            onClick={() => { setDraft(entry.text); setOpen((o) => !o) }}
            className={`min-h-11 w-full py-2 text-left text-body transition-colors ${
              entry.status === 'done' || dropped ? 'text-fg-2 line-through' : 'text-fg-1'
            } ${long && !expanded ? 'line-clamp-2' : ''}`}
          >
            {entry.important && <span className="mr-1 font-semibold">Important:</span>}
            {entry.memory && <span className="mr-1" style={{ color: onRaised('teal') }} title="Memory">▲</span>}
            {entry.text}
            {entry.recurringId && <span className="ml-1 align-middle" style={{ color: onRaised('overlay1') }} title="Repeats, edit the rule in Plan to change every future occurrence">↻</span>}
            {/* Only tags NOT already written in the line, or "#travel walk the
                rim" draws its tag twice. */}
            {entry.tags
              .filter((t) => !new RegExp(`#${t}\b`, 'i').test(entry.text))
              .map((t) => (
                <span key={t} className="ml-1" style={{ color: onRaised('sapphire') }}>#{t}</span>
              ))}
          </button>
          {long && !open && (
            <button
              onClick={() => setExpanded((e) => !e)}
              aria-expanded={expanded}
              className="min-h-11 text-body text-fg-2 hover:text-fg-1 hover:underline"
            >
              {expanded ? 'Show less' : 'Show more'}
            </button>
          )}
        </span>
      </div>

      {open && (
        <div className="collapse-in mb-2 ml-12 flex flex-col gap-3">
          <label htmlFor={editId} className="field-label">Edit this line</label>
          <Input
            id={editId}
            autoFocus
            value={draft}
            aria-label="Edit this line"
            className="h-11"
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => { if (e.key === 'Enter') { commit(); setOpen(false) } if (e.key === 'Escape') { setDraft(entry.text); setOpen(false) } }}
          />
          <label className="flex min-h-11 items-center gap-3 text-body text-fg-1">
            <input type="checkbox" checked={entry.important} onChange={() => toggleImportant(entry.id)} className="size-5 accent-sec-fill" />
            Important
          </label>
          <div className="flex flex-wrap gap-2">
            <Button size="lg" onClick={() => { commit(); setOpen(false) }}>Done</Button>
            {/* Not red: the store's Undo message is the safety, not a warning colour. */}
            <Button size="lg" variant="ghost" onClick={() => { deleteEntry(entry.id); setOpen(false) }}>Delete</Button>
          </div>
        </div>
      )}
    </li>
  )
}
