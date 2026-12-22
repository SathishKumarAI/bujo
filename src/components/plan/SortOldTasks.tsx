import { useEffect, useRef, useState } from 'react'
import { useJournal } from '../../store'
import { Button } from '../ui/button'
import { Input } from '../ui'
import { PageHeaderSlot } from '../shell/PageHeaderSlot'
import { notify } from '../../lib/notify'
import { addDays, dayDiff, prettyDay, weekDaysOf } from '../../lib/date'
import { decideRow, overdueRows, type OverdueRow } from './overdue'

/**
 * SORT OLD TASKS, ONE AT A TIME (redesign brief 8.5). Desktop and phone.
 *
 * OWNS: walking the overdue rows oldest first, one decision a screen, the
 * progress ("3 of 13"), the Undo of the last choice, and the done state.
 * DOES NOT OWN: grouping copies (`overdue.ts`), what a move or a drop writes
 * (the store's `applyDecisions`, through `decideRow`), or the
 * checkbox list for many at once (`OverdueCard`).
 *
 * The rows are snapshotted on open, so the count does not shrink under you
 * and a choice that is undone puts the same task back on screen. A choice is
 * one store change (two for "smaller"), and Undo steps back exactly that many.
 *
 * "Make it smaller" appears on a task moved three times or more: it adds a
 * first step to today and lets the big one go.
 */
type Kind = 'today' | 'tomorrow' | 'week' | 'day' | 'drop' | 'smaller' | 'skip'
type Choice = { key: string; text: string; kind: Kind; steps: number }

const SAID: Record<Kind, string> = {
  today: 'to today', tomorrow: 'to tomorrow', week: 'to next week', day: 'to a day',
  drop: 'let go', smaller: 'made smaller', skip: 'kept for later',
}

export function SortOldTasks({ today, onClose }: { today: string; onClose: () => void }) {
  const { data, applyDecisions, addEntry, undo } = useJournal()
  const live = new Map(overdueRows(data.entries, today, 'date').map((r) => [r.key, r]))
  const [keys] = useState(() => [...live.keys()])
  const [done, setDone] = useState<Choice[]>([])
  const [more, setMore] = useState<'day' | 'smaller' | null>(null)
  const [day, setDay] = useState(() => addDays(today, 2))
  const [step, setStep] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)

  const handled = new Set(done.map((c) => c.key))
  const left = keys.filter((k) => !handled.has(k) && live.has(k))
  const row: OverdueRow | undefined = live.get(left[0])
  const copiesLeft = left.reduce((n, k) => n + live.get(k)!.ids.length, 0)
  const nextWeek = weekDaysOf(addDays(today, 7), data.settings.weekStart ?? 0)[0]

  // Keyboard and screen reader: land on each next task's name (not on open,
  // where the page's own focus order already starts at it).
  useEffect(() => { if (done.length) heading.current?.focus({ preventScroll: true }) }, [row?.key, done.length])

  function stepBack() {
    const last = done[done.length - 1]
    if (!last) return
    for (let i = 0; i < last.steps; i++) undo()
    notify.dismissUndo()
    setDone((d) => d.slice(0, -1))
  }

  function choose(kind: Kind) {
    if (!row) return
    const to = kind === 'today' ? today : kind === 'tomorrow' ? addDays(today, 1) : kind === 'week' ? nextWeek : kind === 'day' ? day : null
    let steps = 0
    if (kind === 'smaller') {
      addEntry(today, `t ${step.trim()}`)
      applyDecisions(decideRow(row, null), row.text)
      steps = 2
    } else if (kind !== 'skip') {
      applyDecisions(decideRow(row, to), row.text)
      steps = 1
    }
    const entry: Choice = { key: row.key, text: row.text, kind, steps }
    setDone((d) => [...d, entry])
    setMore(null)
    setStep('')
    const where = kind === 'day' ? `to ${prettyDay(day)}` : SAID[kind]
    // Replaces each store call's own toast (same id), so its Undo takes back the whole choice.
    if (steps) {
      notify.undo(`${row.text}: ${where}`, () => {
        for (let i = 0; i < steps; i++) undo()
        setDone((d) => (d[d.length - 1] === entry ? d.slice(0, -1) : d))
      })
    }
  }

  const status = row
    ? `${copiesLeft} ${copiesLeft === 1 ? 'task' : 'tasks'} left, ${left.length} ${left.length === 1 ? 'decision' : 'decisions'}. Every choice can be undone.`
    : 'Every choice can be undone.'
  const card = 'mx-auto w-full max-w-[45rem] rounded-card bg-card p-6 sm:p-10'

  if (!row) {
    const count = (k: Kind[]) => done.filter((c) => k.includes(c.kind)).length
    const parts = [
      [count(['today', 'smaller']), 'for today'],
      [count(['tomorrow', 'week', 'day']), 'moved ahead'],
      [count(['drop']), 'let go'],
      [count(['skip']), 'kept for later'],
    ].filter(([n]) => n) as [number, string][]
    return (
      <>
        <PageHeaderSlot status={status} />
        <section aria-labelledby="sort-done" className={card}>
          <h2 id="sort-done" ref={heading} tabIndex={-1} className="mb-2 text-display font-bold text-fg-1 outline-none">
            {keys.length ? 'All sorted' : 'Nothing to sort'}
          </h2>
          <p className="mb-6 text-body text-fg-2">
            {parts.length ? parts.map(([n, s]) => `${n} ${s}`).join(', ') + '.' : 'No open tasks from earlier days.'}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="primary" size="lg" onClick={onClose}>Back to the week</Button>
            {done.length > 0 && <Button variant="ghost" size="lg" className="text-sec-text" onClick={stepBack}>Undo last choice</Button>}
          </div>
        </section>
      </>
    )
  }

  const age = dayDiff(row.oldest, today)
  const meta = [
    row.ids.length > 1 ? `${row.ids.length} copies, handled together` : null,
    `${age} ${age === 1 ? 'day' : 'days'} old`,
    row.moved > 0 ? `moved ${row.moved} ${row.moved === 1 ? 'time' : 'times'}` : null,
    row.important ? 'marked important' : null,
  ].filter(Boolean).join('. ')
  // Phone: the choices stack full width under the thumb; desktop: one row.
  const btn = 'w-full sm:w-auto'

  return (
    <>
      <PageHeaderSlot status={status} action={<Button size="lg" onClick={onClose}>Stop sorting</Button>} />
      <section aria-labelledby="sort-task" className={card}>
        <p className="text-body text-fg-2" aria-live="polite">{done.length + 1} of {keys.length}</p>
        <h2 id="sort-task" ref={heading} tabIndex={-1} className="my-2 text-display font-bold break-words text-fg-1 outline-none">{row.text}</h2>
        <p className="mb-7 text-body text-fg-2">{meta[0].toUpperCase() + meta.slice(1)}.</p>

        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center" role="group" aria-label="What to do with it">
          <Button variant="primary" size="lg" className={btn} onClick={() => choose('today')}>Do it today</Button>
          <Button size="lg" className={btn} onClick={() => choose('tomorrow')}>Tomorrow</Button>
          <Button size="lg" className={btn} onClick={() => choose('week')}>Next week</Button>
          <Button size="lg" className={btn} aria-expanded={more === 'day'} onClick={() => setMore(more === 'day' ? null : 'day')}>Pick a day</Button>
          {row.moved >= 3 && (
            <Button size="lg" className={btn} aria-expanded={more === 'smaller'} onClick={() => setMore(more === 'smaller' ? null : 'smaller')}>Make it smaller</Button>
          )}
          <Button variant="ghost" size="lg" className={`${btn} text-sec-text`} onClick={() => choose('drop')}>Let it go</Button>
          <Button variant="ghost" size="lg" className={`${btn} text-sec-text`} onClick={() => choose('skip')}>Keep for later</Button>
        </div>

        {more === 'day' && (
          <form className="mt-5 flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); if (day >= today) choose('day') }}>
            <label className="grid gap-1 text-body font-medium text-fg-1">
              Day
              <Input type="date" autoFocus min={today} value={day} onChange={(e) => setDay(e.target.value)} className="min-h-11" />
            </label>
            <Button type="submit" size="lg" disabled={!day || day < today}>Move it</Button>
          </form>
        )}
        {more === 'smaller' && (
          <form className="mt-5 flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); if (step.trim()) choose('smaller') }}>
            <label className="grid min-w-0 flex-1 gap-1 text-body font-medium text-fg-1">
              A first step, ten minutes or less
              <Input autoFocus value={step} onChange={(e) => setStep(e.target.value)} className="min-h-11" />
            </label>
            <Button type="submit" size="lg" disabled={!step.trim()}>Add to today</Button>
          </form>
        )}

        {done.length > 0 && (
          <p className="mt-6 border-t border-line pt-4 text-body text-fg-2">
            Last: {done[done.length - 1].text} {SAID[done[done.length - 1].kind]}.{' '}
            <Button variant="ghost" size="lg" className="text-sec-text" onClick={stepBack}>Undo</Button>
          </p>
        )}
      </section>
    </>
  )
}
