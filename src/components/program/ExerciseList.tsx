import { useState, type ReactNode } from 'react'
import { Check } from '@/components/icons'
import { Icon } from '@/components/Icon'
import { Card } from '../ui'
import { Button } from '../ui/button'
import { CommitField } from '../CommitField'
import { VideoLink } from '../VideoLink'
import { plain } from '../../lib/plain'
import { notify } from '../../lib/notify'
import { useJournal } from '../../store'
import type { ProgramState } from './useProgram'
import { HowTo } from '../workout/HowTo'
import { loggedBefore } from '../../lib/howTo'

/**
 * THE DAY'S EXERCISES, desktop (round two redesign): one numbered list, the
 * current lift drawn as a card. Program and Pull-ups both draw it ("one
 * pattern serves both").
 *
 * OWNS: which lift is current, the per-visit set count, the footer's Mark
 * all done with Undo. DOES NOT OWN: what is stored (`useProgram`), the rest
 * timer (the view passes it in as `rest` and hears `onSet`).
 *
 * ONE EXERCISE AT A TIME (sub-screen review, 2026-12-22): only the current
 * lift has controls, its set circles and ONE main button ("Set 2 done"),
 * with Watch form inside it. Every other row is its name and target, and a
 * tap on it makes it current. The review found a checkbox, set circles and a
 * Log set button on the same lift: three ways to mark one set.
 *
 * A done lift made current shows its circles full and "Not done yet", the
 * way back that the per-row checkbox used to be. "What you did" (the stored
 * `programActuals`) stays, behind one quiet link inside the current card, so
 * nothing that was writable stops being writable.
 *
 * The set circles are this visit's count and are NOT stored: the saved format
 * is unchanged (`programDone` per lift, `programActuals` as text). The last
 * set ticks the lift, which is the stored fact, and a ticked lift draws every
 * circle full. A reload therefore keeps the lifts and forgets a half-done one.
 */
export function ExerciseList({ s, onSet, rest }: {
  s: ProgramState
  /** A set or a lift was done; the Program page starts its rest from this. */
  onSet?: (name: string, qty: string) => void
  /** The running rest, drawn under the title. */
  rest?: ReactNode
}) {
  const { data, undo } = useJournal()
  const [taps, setTaps] = useState<Record<string, number>>({})
  const [picked, setPicked] = useState<string | null>(null)
  const [noting, setNoting] = useState<string | null>(null)

  const n = s.cur.exercises.length
  const firstOpen = s.curDone.findIndex((d) => !d)
  const pickedAt = s.cur.exercises.findIndex((_, i) => s.key(i) === picked)
  // A picked row stays current even once done, so it can be undone there.
  const current = pickedAt >= 0 ? pickedAt : firstOpen

  const setsOf = (i: number) => Math.max(1, Number.parseInt(s.cur.exercises[i].sets, 10) || 1)
  const doneSets = (i: number) => (s.curDone[i] ? setsOf(i) : Math.min(taps[s.key(i)] ?? 0, setsOf(i)))
  const setsTotal = s.cur.exercises.reduce((a, _, i) => a + setsOf(i), 0)
  const setsDone = s.cur.exercises.reduce((a, _, i) => a + doneSets(i), 0)

  function logSet(i: number) {
    const k = s.key(i)
    const next = doneSets(i) + 1
    const e = s.cur.exercises[i]
    onSet?.(e.name, e.qty)
    if (next >= setsOf(i)) {
      // The last set ticks the lift; the highlight moves on to the next open one.
      setTaps((t) => { const c = { ...t }; delete c[k]; return c })
      setPicked(null)
      s.toggleEx(i)
    } else setTaps((t) => ({ ...t, [k]: next }))
  }

  function undoLift(i: number) {
    setTaps((t) => { const c = { ...t }; delete c[s.key(i)]; return c })
    s.toggleEx(i)
  }

  function markAll() {
    const all = s.allCurDone
    s.toggleAll()
    setPicked(null)
    notify.undo(all ? `${n} exercises unchecked` : `All ${n} exercises marked done`, undo)
  }

  const title = s.browsing ? `${s.unit} ${s.week}, day ${s.day}: ${s.cur.focus}` : 'Today’s exercises'

  return (
    <Card hideInfo title={title} right={<span className="num text-body text-fg-2">{setsDone} of {setsTotal} sets</span>}>
      {s.browsing && (
        <p className="mb-3 text-body text-fg-2">
          You are looking ahead.{' '}
          <button type="button" className="min-h-11 font-semibold text-sec-text underline-offset-2 hover:underline" onClick={() => s.goTo(s.resume.week, s.resume.day)}>
            Back to {s.unit.toLowerCase()} {s.resume.week}, day {s.resume.day}
          </button>
        </p>
      )}
      {rest && <div className="mb-3">{rest}</div>}
      <ol className="flex flex-col">
        {s.cur.exercises.map((e, i) => {
          const k = s.key(i)
          const done = s.curDone[i]
          const sets = setsOf(i)
          const did = doneSets(i)
          const target = `${plain(e.qty)}, ${sets} ${sets === 1 ? 'set' : 'sets'}`

          if (i !== current) {
            return (
              <li key={k} className="border-b border-line last:border-b-0">
                <button type="button" onClick={() => setPicked(k)}
                  className="flex min-h-12 w-full items-center justify-between gap-3 py-2 text-left hover:text-sec-text">
                  <span className={`min-w-0 text-body font-semibold ${done ? 'text-fg-2 line-through' : 'text-fg-1'}`}>
                    <span className="num">{i + 1}.</span> {e.name}
                    {done && <span className="sr-only">, done</span>}
                  </span>
                  <span className="flex shrink-0 items-center gap-2 text-body text-fg-2">
                    {done && <Icon as={Check} size="sm" className="text-sec-text" />}
                    {target}
                  </span>
                </button>
              </li>
            )
          }

          const actual = s.actuals[k] ?? ''
          return (
            <li key={k} aria-current="step" className="my-2 rounded-card bg-sec-soft p-5">
              <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                <div className="min-w-0">
                  <p className="text-body font-semibold text-sec-text">Now <span aria-hidden>·</span> <span className="num">{i + 1} of {n}</span></p>
                  <h3 className={`text-heading font-bold ${done ? 'text-fg-2 line-through' : 'text-fg-1'}`}>{e.name}</h3>
                  <p className="text-body text-fg-2">{target}</p>
                </div>
                <VideoLink name={e.name} label="Watch form" size="sm" className="min-h-11 shrink-0" />
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <span className="flex flex-wrap items-center gap-2" aria-hidden>
                  {Array.from({ length: sets }, (_, j) => (
                    <span key={j} className={`num flex size-11 items-center justify-center rounded-pill border-2 border-sec-text text-body font-semibold ${j < did ? 'bg-sec-text text-sec-soft' : 'text-sec-text'}`}>
                      {j + 1}
                    </span>
                  ))}
                </span>
                <span className="sr-only">{did} of {sets} sets done</span>
                {done
                  ? <Button variant="secondary" size="lg" onClick={() => undoLift(i)} className="shrink-0">Not done yet</Button>
                  : (
                    <Button variant="primary" size="lg" onClick={() => logSet(i)} className="shrink-0">
                      <Icon as={Check} size="md" /> Set {did + 1} done
                    </Button>
                  )}
              </div>
              {/* How to do it (Task 13): open on the first set of a lift never logged. */}
              <HowTo key={e.name} name={e.name} defaultOpen={did === 0 && !done && !loggedBefore(data, e.name)} className="mt-3" />
              {/* The stored note, one quiet link away (`programActuals`). */}
              {noting === k ? (
                <label className="mt-3 flex flex-wrap items-center gap-2 text-body text-fg-2">
                  What you did
                  <CommitField key={k} value={actual} onCommit={(v) => s.setActual(i, v)}
                    label={`What you did: ${e.name}`} className="h-11 w-48 text-body" />
                </label>
              ) : (
                <button type="button" onClick={() => setNoting(k)}
                  className="mt-2 inline-flex min-h-11 items-center text-body text-fg-2 underline-offset-2 hover:underline">
                  {actual ? `You did: ${actual}` : 'Note what you did'}
                </button>
              )}
            </li>
          )
        })}
      </ol>
      {s.allCurDone && <p className="mt-3 text-body font-semibold text-fg-1">All {n} exercises done.</p>}
      <div className="mt-3">
        <button type="button" onClick={markAll} className="min-h-11 text-body font-semibold text-sec-text underline-offset-2 hover:underline">
          {s.allCurDone ? 'Uncheck all' : 'Mark all done'}
        </button>
      </div>
    </Card>
  )
}
