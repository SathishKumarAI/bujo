import { useState } from 'react'
import { useJournal } from '../../store'
import { Card, Input } from '../ui'
import { Button } from '../ui/button'
import { WEEKDAYS } from '../../lib/date'
import type { BulletType, Recurrence } from '../../lib/types'

/**
 * REPEATS (round two, Plan: Week, desktop). The phone's are in `PlanPhone`'s sheet.
 *
 * OWNS: the list of repeat rules, editing or deleting one, and the closed
 * builder ("Add repeat or import calendar") with its suggestions and the .ics
 * import button.
 * DOES NOT OWN: reading the .ics file (`Plan.tsx`, which the phone shares).
 *
 * It was a full rule builder and eight suggestions, always open. Now the rules
 * are a list, a tap opens one to edit or delete, and the builder opens in
 * place from one link. Suggestions show while you type a repeat.
 */
const PRESETS: { text: string; freq: 'daily' | 'weekly'; weekdays: number[] }[] = [
  { text: 'Take vitamins', freq: 'daily', weekdays: [] },
  { text: 'Journal', freq: 'daily', weekdays: [] },
  { text: 'Stretch 10 min', freq: 'daily', weekdays: [] },
  { text: 'Weekly review', freq: 'weekly', weekdays: [0] },
  { text: 'Meal prep', freq: 'weekly', weekdays: [0] },
  { text: 'Laundry', freq: 'weekly', weekdays: [6] },
  { text: 'Bin night', freq: 'weekly', weekdays: [2] },
  { text: 'Call family', freq: 'weekly', weekdays: [0] },
]

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

const whenOf = (r: Pick<Recurrence, 'freq' | 'weekdays'>) =>
  r.freq === 'daily' ? 'Every day' : r.weekdays.length === 1 ? DAY_NAMES[r.weekdays[0]] : r.weekdays.map((d) => WEEKDAYS[d]).join(', ')

const FIELD = 'min-h-11 rounded-control border border-line-strong bg-card px-3 text-body text-fg-1'

export function RepeatsCard({ today, onImport, importNote }: { today: string; onImport: () => void; importNote: string | null }) {
  const { data, addRecurrence, updateRecurrence, removeRecurrence } = useJournal()
  const [editing, setEditing] = useState<string | null>(null)
  const [building, setBuilding] = useState(false)

  return (
    <Card title="Repeats" hideInfo>
      {data.recurrences.length === 0 ? (
        <p className="text-body text-fg-2">No repeats yet. A repeat adds a task to every day it applies.</p>
      ) : (
        <ul className="divide-y divide-line">
          {data.recurrences.map((r) => editing === r.id ? (
            <li key={r.id} className="py-2"><RuleEditor r={r} onDone={() => setEditing(null)} onSave={(p) => updateRecurrence(r.id, p)} onDelete={() => { removeRecurrence(r.id); setEditing(null) }} /></li>
          ) : (
            <li key={r.id}>
              <button type="button" onClick={() => setEditing(r.id)} className="flex min-h-11 w-full items-center justify-between gap-3 py-2 text-left text-body hover:text-sec-text">
                <span className="min-w-0 text-fg-1"><span className="sr-only">Edit repeat: </span>{r.text}</span>
                <span className="shrink-0 text-fg-2">{whenOf(r)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {!building ? (
        <button type="button" onClick={() => setBuilding(true)}
          className="mt-2 min-h-11 text-body font-medium text-sec-text hover:underline">
          Add repeat or import calendar
        </button>
      ) : (
        <Builder onClose={() => setBuilding(false)}
          onAdd={(r) => addRecurrence({ ...r, important: false, startedOn: today })}
          exists={(t) => data.recurrences.some((r) => r.text.trim().toLowerCase() === t.toLowerCase())}
          onImport={onImport} importNote={importNote} />
      )}
    </Card>
  )
}

function RuleEditor({ r, onSave, onDelete, onDone }: { r: Recurrence; onSave: (p: Partial<Recurrence>) => void; onDelete: () => void; onDone: () => void }) {
  const [text, setText] = useState(r.text)
  return (
    <div className="flex flex-wrap items-end gap-2">
      <label className="min-w-0 flex-1 text-label text-fg-2">
        Repeat ({whenOf(r)})
        <Input autoFocus value={text} onChange={(e) => setText(e.target.value)} className="mt-1" />
      </label>
      <Button onClick={() => { if (text.trim() && text.trim() !== r.text) onSave({ text: text.trim() }); onDone() }}>Save</Button>
      <Button variant="danger" onClick={onDelete}>Delete</Button>
      <Button variant="ghost" onClick={onDone}>Cancel</Button>
    </div>
  )
}

function Builder({ onAdd, exists, onClose, onImport, importNote }: {
  onAdd: (r: { text: string; type: BulletType; freq: 'daily' | 'weekly'; weekdays: number[] }) => void
  exists: (t: string) => boolean
  onClose: () => void
  onImport: () => void
  importNote: string | null
}) {
  const [text, setText] = useState('')
  const [type, setType] = useState<BulletType>('task')
  const [freq, setFreq] = useState<'daily' | 'weekly'>('daily')
  const [weekdays, setWeekdays] = useState<number[]>([1])
  const q = text.trim().toLowerCase()
  const hints = q ? PRESETS.filter((p) => p.text.toLowerCase().includes(q) && !exists(p.text)) : []
  const add = () => {
    if (!text.trim() || (freq === 'weekly' && !weekdays.length)) return
    onAdd({ text: text.trim(), type, freq, weekdays: freq === 'weekly' ? weekdays : [] })
    setText('')
  }
  return (
    <div className="mt-3 space-y-3 border-t border-line pt-3">
      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
        <label className="text-label text-fg-2">What to repeat
          <Input autoFocus value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') add() }} className="mt-1" />
        </label>
        <label className="text-label text-fg-2">Kind
          <select value={type} onChange={(e) => setType(e.target.value as BulletType)} className={`${FIELD} mt-1 block`}>
            <option value="task">Task</option><option value="event">Event</option><option value="note">Note</option>
          </select>
        </label>
        <label className="text-label text-fg-2">How often
          <select value={freq} onChange={(e) => setFreq(e.target.value as 'daily' | 'weekly')} className={`${FIELD} mt-1 block`}>
            <option value="daily">Every day</option><option value="weekly">Some days of the week</option>
          </select>
        </label>
      </div>
      {hints.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Suggestions">
          {hints.map((p) => (
            <li key={p.text}>
              <Button variant="secondary" onClick={() => onAdd({ text: p.text, type: 'task', freq: p.freq, weekdays: p.weekdays })}>
                {p.text}, {whenOf(p).toLowerCase()}
              </Button>
            </li>
          ))}
        </ul>
      )}
      {freq === 'weekly' && (
        <fieldset className="flex flex-wrap gap-1.5">
          <legend className="mb-1 text-label text-fg-2">On these days</legend>
          {WEEKDAYS.map((w, i) => {
            const on = weekdays.includes(i)
            return (
              <button key={w} type="button" aria-pressed={on}
                onClick={() => setWeekdays((cur) => (on ? cur.filter((x) => x !== i) : [...cur, i]))}
                className={`min-h-11 min-w-11 rounded-pill px-3 text-body ${on ? 'bg-sec-soft font-medium text-sec-text' : 'bg-ink-2 text-fg-1'}`}>
                {w}
              </button>
            )
          })}
        </fieldset>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={add}>Add repeat</Button>
        <Button variant="ghost" onClick={onImport}>Import calendar</Button>
        <Button variant="ghost" onClick={onClose}>Close</Button>
      </div>
      <p className="text-label text-fg-2" aria-live="polite">{importNote ?? 'Calendar events (.ics) land on their days. Duplicates are skipped.'}</p>
    </div>
  )
}
