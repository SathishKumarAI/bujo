import { useState } from 'react'
import { Card } from '../ui'
import { CheckRow } from '../ui/checkbox'
import { Button } from '../ui/button'
import { principleById, MINDSET_MAX_FOCUS } from '../../lib/mindset'
import type { MindsetFocus } from '../../lib/types'

/**
 * "Also in focus": the principles you practice besides the one in the header
 * (round two, "Mind: Mindset").
 *
 * Owns the card. Every action is a callback to the view.
 *
 * - The leading principle (the header's) is the first row, without a
 *   checkbox: the header's Mark practiced is its one button. Its row is here
 *   so its reminder can still be edited.
 * - Every other principle is a checkbox row: ticked means practiced today.
 * - "Your reminder" (was the always-open cue textarea) opens on a tap.
 * - "Swap" (was Clear) frees the slot and opens the library, so the slot is
 *   refilled in the same motion.
 * - No empty third column: one link, "Choose a third principle".
 *
 * Rows show every focus row, past the cap too: a journal written before the
 * cap can hold more, and hiding one would make it unclearable.
 */
export function FocusSlots({
  focus,
  practiceLog,
  today,
  onNote,
  onSwap,
  onTogglePractice,
  onChoose,
}: {
  focus: MindsetFocus[]
  practiceLog: Record<string, string[]>
  today: string
  onNote: (focusId: string, note: string) => void
  onSwap: (focusId: string) => void
  onTogglePractice: (principleId: string) => void
  onChoose: () => void
}) {
  const [editing, setEditing] = useState<string | null>(null)
  const ordinal = ['first', 'second', 'third'][focus.length] ?? 'another'

  return (
    <Card
      title="Also in focus"
      right={<span className="text-label text-fg-2">{focus.length} of {MINDSET_MAX_FOCUS} slots used</span>}
      hideInfo
    >
      <ul className="divide-y divide-line">
        {focus.map((f, i) => {
          const p = principleById(f.principleId)
          if (!p) return null
          const done = (practiceLog[f.principleId] ?? []).includes(today)
          const open = editing === f.id
          return (
            <li key={f.id} className="py-2">
              {i === 0 ? (
                <div className="flex min-h-11 items-center gap-3 text-body">
                  <span className="min-w-0 flex-1 text-fg-1">{p.title}</span>
                  <span className="shrink-0 text-label text-fg-2">Leading</span>
                </div>
              ) : (
                <CheckRow
                  checked={done}
                  onCheckedChange={() => onTogglePractice(f.principleId)}
                  right={<span className="shrink-0 text-label text-fg-2">{p.category}</span>}
                >
                  {p.title}
                </CheckRow>
              )}
              <div className="flex flex-wrap items-center gap-x-4">
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => setEditing(open ? null : f.id)}
                  className="min-h-11 min-w-0 text-left text-label text-sec-text hover:underline"
                >
                  {f.note ? `Your reminder: ${f.note}` : 'Add your reminder'}
                </button>
                <button
                  type="button"
                  onClick={() => onSwap(f.id)}
                  aria-label={`Swap ${p.title}`}
                  className="ml-auto min-h-11 shrink-0 px-1 text-label text-fg-2 hover:text-sec-text"
                >
                  Swap
                </button>
              </div>
              {open && (
                <label className="block text-label text-fg-2">
                  Your reminder
                  <textarea
                    autoFocus
                    value={f.note ?? ''}
                    onChange={(e) => onNote(f.id, e.target.value)}
                    rows={2}
                    className="mt-1 w-full resize-none rounded-control border border-line-strong bg-transparent px-3 py-2 text-body text-fg-1 field-sizing-content"
                  />
                </label>
              )}
            </li>
          )
        })}
      </ul>
      {focus.length < MINDSET_MAX_FOCUS && (
        <Button variant="secondary" size="lg" className="mt-3 w-full" onClick={onChoose}>
          Choose a {ordinal} principle
        </Button>
      )}
    </Card>
  )
}
