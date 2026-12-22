import { useState } from 'react'
import { CaretRight } from '@/components/icons'
import { Icon } from '@/components/Icon'
import { useJournal } from '../../store'
import { Card } from '../ui'
import { Button } from '../ui/button'
import { Checkbox } from '../ui/checkbox'
import { notify } from '../../lib/notify'
import { addDays, dayDiff, prettyDay } from '../../lib/date'
import { decideRow, groupByAge, overdueRows, type OverdueRow } from './overdue'

/**
 * DECIDE ON N OVERDUE TASKS (round two, Plan: Week). Desktop and phone.
 *
 * OWNS: the overdue rows, which are picked, and the three decisions at the
 * foot (Move to today, Tomorrow, Drop selected), each with Undo.
 * DOES NOT OWN: grouping copies and ages (`overdue.ts`).
 *
 * It replaces "Migration": 28 rows with a star and three buttons each, 147
 * controls on the page. One checkbox a row now, one set of actions.
 *
 * A row is every copy of one task. Moving it moves the NEWEST copy and closes
 * the older ones as dropped, so "Take vitamins" lands on today once, not nine
 * times: moving every copy is how "Move all to today" rebuilt the pile there.
 *
 * Undo is one step back per store change, so the toast's Undo steps back as
 * many times as the decision made changes.
 */
// shortcut: history keeps 80 steps (`HISTORY_CAP`, store.tsx), so a decision
// stops at 80 changes to stay undoable in one tap; a bulk store action would lift it.
const UNDO_STEPS = 80

export function OverdueCard({ today, cardId, onSortOne }: { today: string; cardId?: string; onSortOne?: () => void }) {
  const { data, migrateEntry, dropEntry, undo } = useJournal()
  const [sortBy, setSortBy] = useState<'date' | 'priority'>('date')
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const rows = overdueRows(data.entries, today, sortBy)
  const groups = groupByAge(rows, today)
  // The oldest group opens; the other three wait (brief: "collapse the other three").
  const [opened, setOpened] = useState<Set<string>>(() => new Set(groups[0] ? [groups[0].key] : []))
  const total = rows.reduce((n, r) => n + r.ids.length, 0)
  const chosen = rows.filter((r) => picked.has(r.key))
  const allPicked = rows.length > 0 && chosen.length === rows.length

  if (rows.length === 0) {
    return (
      <Card title="Old tasks" hideInfo>
        <div id={cardId} tabIndex={-1} className="outline-none">
          <p className="text-body text-fg-2">Nothing overdue. Tasks you leave open on a past day appear here.</p>
        </div>
      </Card>
    )
  }

  function toggle(key: string) {
    setPicked((p) => { const n = new Set(p); if (n.has(key)) n.delete(key); else n.add(key); return n })
  }

  function decide(kind: 'today' | 'tomorrow' | 'drop') {
    let steps = 0
    let tasks = 0
    for (const r of chosen) {
      if (steps + r.ids.length > UNDO_STEPS) break
      steps += decideRow(r, kind === 'drop' ? null : kind === 'today' ? today : addDays(today, 1), { migrateEntry, dropEntry })
      tasks++
    }
    if (!steps) return
    const left = chosen.length - tasks
    const what = `${tasks} ${tasks === 1 ? 'task' : 'tasks'}`
    const done = kind === 'drop' ? `Dropped ${what}` : `Moved ${what} to ${kind === 'today' ? 'today' : 'tomorrow'}`
    // Replaces each store call's own toast (same id), so Undo reverts all of it.
    notify.undo(left ? `${done}. Select again for the other ${left}.` : done, () => { for (let i = 0; i < steps; i++) undo() })
    setPicked(new Set())
  }

  return (
    <Card
      hideInfo
      title={`Decide on ${total} overdue ${total === 1 ? 'task' : 'tasks'}`}
      right={rows.length > 1 && (
        <label className="flex items-center gap-2 text-label text-fg-2">
          Sort
          <select value={sortBy} onChange={(e) => setSortBy(e.target.value as 'date' | 'priority')}
            className="min-h-11 rounded-control border border-line-strong bg-card px-2 text-body text-fg-1">
            <option value="date">Oldest first</option>
            <option value="priority">Important first</option>
          </select>
        </label>
      )}
    >
      <div id={cardId} tabIndex={-1} className="outline-none">
        {rows.length < total && (
          <p className="mb-2 text-body text-fg-2">{rows.length} different tasks. Copies of one task are one row.</p>
        )}
        <label className="flex min-h-11 cursor-pointer items-center gap-3 border-b border-line text-body font-medium text-fg-1">
          <Checkbox checked={allPicked} onCheckedChange={() => setPicked(allPicked ? new Set() : new Set(rows.map((r) => r.key)))} />
          Select all {rows.length}
        </label>
        {groups.map((g) => {
          const open = opened.has(g.key) || groups.length === 1
          return (
            <div key={g.key} className="border-b border-line last:border-b-0">
              {groups.length > 1 && (
                <button type="button" aria-expanded={open}
                  onClick={() => setOpened((s) => { const n = new Set(s); if (n.has(g.key)) n.delete(g.key); else n.add(g.key); return n })}
                  className="flex min-h-11 w-full items-center gap-2 text-left text-body font-medium text-fg-1">
                  <span className="caret-turn caret-turn-quarter inline-flex" data-open={open}><Icon as={CaretRight} size="sm" /></span>
                  {g.label}
                  <span className="ml-auto text-label font-normal text-fg-2">{g.rows.length}</span>
                </button>
              )}
              {open && (
                <ul className="pb-2">
                  {g.rows.map((r) => <Row key={r.key} row={r} today={today} on={picked.has(r.key)} onToggle={() => toggle(r.key)} />)}
                </ul>
              )}
            </div>
          )
        })}
        <div className="mt-4 flex flex-wrap items-center gap-2" role="group" aria-label="Decide on the selected tasks">
          <span className="mr-auto text-body text-fg-2" aria-live="polite">{chosen.length} selected</span>
          {onSortOne && <Button size="lg" variant="ghost" className="text-sec-text" onClick={onSortOne}>One at a time</Button>}
          <Button size="lg" disabled={!chosen.length} onClick={() => decide('today')}>Move to today</Button>
          <Button size="lg" disabled={!chosen.length} onClick={() => decide('tomorrow')}>Tomorrow</Button>
          <Button size="lg" variant="danger" disabled={!chosen.length} onClick={() => decide('drop')}>Drop selected</Button>
        </div>
      </div>
    </Card>
  )
}

function Row({ row: r, today, on, onToggle }: { row: OverdueRow; today: string; on: boolean; onToggle: () => void }) {
  const age = dayDiff(r.oldest, today)
  const facts = [
    r.ids.length > 1 ? `${r.ids.length} copies` : prettyDay(r.oldest),
    `${age} ${age === 1 ? 'day' : 'days'} old`,
    r.moved > 0 ? `Moved ${r.moved} ${r.moved === 1 ? 'time' : 'times'}` : null,
    r.important ? 'Important' : null,
  ].filter(Boolean).join(', ')
  return (
    <li>
      <label className="flex min-h-11 cursor-pointer items-center gap-3 py-1.5">
        <Checkbox checked={on} onCheckedChange={onToggle} />
        <span className="min-w-0 flex-1">
          <span className="block text-body text-fg-1">{r.text}</span>
          <span className="block text-label text-fg-2">{facts}</span>
        </span>
      </label>
    </li>
  )
}
