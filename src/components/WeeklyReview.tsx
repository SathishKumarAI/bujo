import { isOpenStatus } from '../lib/bullets'
import { useEffect, useRef, useState } from 'react'
import { useJournal } from '../store'
import { todayISO } from '../lib/date'
import { dayCoverage } from '../lib/coverage'
import { loggedWeek } from '../lib/stats'
import { notify } from '../lib/notify'
import { useNav } from './shell/nav'
import { Textarea } from './ui'
import { Button } from './ui/button'
import { overdueRows, requestSort } from './plan/overdue'

/**
 * A CALM WEEKLY REVIEW (redesign brief 8.8): three steps, one per screen.
 *
 * OWNS: the three steps and what Save writes.
 * DOES NOT OWN: sorting the old tasks it points at (`plan/SortOldTasks.tsx`,
 * opened through `requestSort`), or where it is drawn (Insights' header holds
 * "Start weekly review" and draws this in place of the cards).
 *
 * 1. How the week went: tasks finished, days logged, habits kept, and the
 *    open pile with one way to clear it. A habit to avoid that stayed at
 *    zero is a win, never "most missed".
 * 2. Pick one thing for next week: the habits, most missed first.
 * 3. One line about what to change.
 *
 * Save files one #review note on today ("Weekly review. Focus next week:
 * Read. ...") with Undo. The pick is said in that note and not written
 * anywhere else, so the saved data keeps its shape.
 */
const PICKS = 6

export function WeeklyReview({ onClose }: { onClose?: () => void } = {}) {
  const { data, addEntry, undo } = useJournal()
  const navigate = useNav()
  const today = todayISO()
  const [step, setStep] = useState(1)
  const [focus, setFocus] = useState<string | null>(null)
  const [change, setChange] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { if (step > 1) heading.current?.focus({ preventScroll: true }) }, [step])

  // The calendar week, the same one Insights' header counts, so the two agree.
  const cal = loggedWeek(data, today, data.settings.weekStart ?? 0)
  const week = cal.filter((d) => !d.future).map((d) => dayCoverage(data, d.date))
  const days = new Set(week.map((d) => d.date))
  const tasks = data.entries.filter((e) => e.type === 'task' && !e.collection && days.has(e.date) && (isOpenStatus(e.status) || e.status === 'done'))
  const finished = tasks.filter((e) => e.status === 'done').length
  const logged = cal.filter((d) => d.logged).length
  const kept = week.reduce((n, d) => n + d.habits.done, 0)
  const due = week.reduce((n, d) => n + d.habits.total, 0)
  const clean = data.habits
    .filter((h) => h.avoid && !h.archived && !week.some((d) => (data.habitLog[d.date] ?? []).includes(h.id)))
    .map((h) => h.name)
  const old = overdueRows(data.entries, today, 'date')

  const missed = new Map<string, number>()
  for (const d of week) for (const n of d.habits.missed) missed.set(n, (missed.get(n) ?? 0) + 1)
  const picks = data.habits
    .filter((h) => !h.archived && !h.avoid)
    .map((h) => h.name)
    .sort((a, b) => (missed.get(b) ?? 0) - (missed.get(a) ?? 0))
    .slice(0, PICKS)

  function save() {
    const text = ['Weekly review.', focus && `Focus next week: ${focus}.`, change.trim()].filter(Boolean).join(' ')
    addEntry(today, `n ${text} #review`)
    onClose?.()
    // Replaces addEntry's own toast (same id): says where it went.
    notify.undo("Review saved in today's log", undo)
  }

  const h2 = 'mb-4 text-title font-bold text-fg-1 outline-none'
  const back = step > 1 && <Button variant="ghost" size="lg" className="text-sec-text" onClick={() => setStep(step - 1)}>Back</Button>

  return (
    <section aria-label="Weekly review" className="mx-auto w-full max-w-[45rem] rounded-card bg-card p-6 sm:p-10">
      <p className="mb-1 text-body text-fg-2" aria-live="polite">Step {step} of 3</p>

      {step === 1 && (
        <>
          <h2 ref={heading} tabIndex={-1} className={h2}>How the week went</h2>
          <ul className="mb-6 grid gap-2 text-body text-fg-1">
            <li>{tasks.length ? `You finished ${finished} of ${tasks.length} tasks.` : 'No tasks this week.'}</li>
            <li>{logged} of 7 days logged this week.</li>
            {due > 0 && <li>{kept} of {due} habit check-ins done.</li>}
            {clean.length > 0 && <li>{listOf(clean)} stayed at zero. That counts as a win.</li>}
            <li>
              {old.length ? `${old.length} old ${old.length === 1 ? 'task is' : 'tasks are'} still open.` : 'Nothing old is open.'}
              {old.length > 0 && (
                <Button variant="ghost" size="lg" className="ml-1 text-sec-text" onClick={() => { requestSort(); navigate('plan') }}>Sort them</Button>
              )}
            </li>
          </ul>
        </>
      )}

      {step === 2 && (
        <>
          <h2 ref={heading} tabIndex={-1} className={h2}>Pick one thing for next week</h2>
          {picks.length ? (
            <div role="group" aria-label="One thing for next week" className="mb-6 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {picks.map((name) => {
                const on = focus === name
                return (
                  <button key={name} type="button" aria-pressed={on} onClick={() => setFocus(on ? null : name)}
                    className={`min-h-16 rounded-[1rem] px-4 text-body font-bold ${on ? 'bg-sec-fill text-sec-on-fill' : 'bg-sec-soft text-sec-text'}`}>
                    {name}
                  </button>
                )
              })}
            </div>
          ) : (
            <p className="mb-6 text-body text-fg-2">No habits yet. Say it in your own words on the next step.</p>
          )}
        </>
      )}

      {step === 3 && (
        <div className="mb-6">
          <h2 id="review-change" ref={heading} tabIndex={-1} className={h2}>What will you change?</h2>
          <Textarea aria-labelledby="review-change" value={change} onChange={(e) => setChange(e.target.value)} rows={4} />
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        {step < 3
          ? <Button variant="primary" size="lg" onClick={() => setStep(step + 1)}>Next</Button>
          : <Button variant="primary" size="lg" onClick={save}>Save review</Button>}
        {back}
      </div>
    </section>
  )
}

/** "A", "A and B", "A, B and C". */
function listOf(names: string[]) {
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}
