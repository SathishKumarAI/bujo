import { useState, type ReactNode } from 'react'
import { Card } from '../ui'
import { Button } from '../ui/button'
import { CommitField } from '../CommitField'
import { VideoLink } from '../VideoLink'
import { plain } from '../../lib/plain'
import { notify } from '../../lib/notify'
import { useJournal } from '../../store'
import type { ProgramState } from './useProgram'

/**
 * THE DAY'S EXERCISES, desktop (round two redesign): one numbered list, the
 * current lift highlighted, a circle per set. Program and Pull-ups both draw
 * it — "one pattern serves both".
 *
 * OWNS: which lift is current, the per-visit set count, the footer's Mark
 * all done with Undo. DOES NOT OWN: what is stored (`useProgram`), the rest
 * timer (the view passes it in as `rest` and hears `onSet`).
 *
 * Only the CURRENT row carries Log set and What you did. The old checklist
 * drew an empty actual box on all seven rows, for a person who can do one
 * lift at a time. Any row becomes current with one click on its name. Watch
 * form stays on every row, beside the name, as the owner asked (COD-541) and
 * as the round two mockup draws it.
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
  const { undo } = useJournal()
  const [taps, setTaps] = useState<Record<string, number>>({})
  const [picked, setPicked] = useState<string | null>(null)

  const n = s.cur.exercises.length
  const firstOpen = s.curDone.findIndex((d) => !d)
  const pickedAt = s.cur.exercises.findIndex((_, i) => s.key(i) === picked)
  const current = pickedAt >= 0 && !s.curDone[pickedAt] ? pickedAt : firstOpen

  const setsOf = (i: number) => Math.max(1, Number.parseInt(s.cur.exercises[i].sets, 10) || 1)
  const doneSets = (i: number) => (s.curDone[i] ? setsOf(i) : Math.min(taps[s.key(i)] ?? 0, setsOf(i)))

  function logSet(i: number) {
    const k = s.key(i)
    const next = doneSets(i) + 1
    const e = s.cur.exercises[i]
    onSet?.(e.name, e.qty)
    if (next >= setsOf(i)) {
      // The last set ticks the lift; the highlight moves on by itself.
      setTaps((t) => { const c = { ...t }; delete c[k]; return c })
      s.toggleEx(i)
    } else setTaps((t) => ({ ...t, [k]: next }))
  }

  function tick(i: number) {
    const was = s.curDone[i]
    setTaps((t) => { const c = { ...t }; delete c[s.key(i)]; return c })
    s.toggleEx(i)
    if (!was) onSet?.(s.cur.exercises[i].name, s.cur.exercises[i].qty)
  }

  function markAll() {
    const all = s.allCurDone
    s.toggleAll()
    notify.undo(all ? `${n} exercises unchecked` : `All ${n} exercises marked done`, undo)
  }

  const title = s.browsing ? `${s.unit} ${s.week}, day ${s.day}: ${s.cur.focus}` : 'Today’s exercises'

  return (
    <Card hideInfo title={title} right={<span className="num text-body text-fg-2">{s.curDoneCount} of {n} done</span>}>
      {s.browsing && (
        <p className="mb-3 text-body text-fg-2">
          You are looking ahead.{' '}
          <button type="button" className="min-h-11 font-semibold text-sec-text underline-offset-2 hover:underline" onClick={() => s.goTo(s.resume.week, s.resume.day)}>
            Back to {s.unit.toLowerCase()} {s.resume.week}, day {s.resume.day}
          </button>
        </p>
      )}
      {rest && <div className="mb-3">{rest}</div>}
      <ol className="flex flex-col gap-1">
        {s.cur.exercises.map((e, i) => {
          const k = s.key(i)
          const done = s.curDone[i]
          const isCur = i === current
          const sets = setsOf(i)
          const did = doneSets(i)
          const target = `${plain(e.qty)}, ${sets} ${sets === 1 ? 'set' : 'sets'}`
          return (
            <li key={k} aria-current={isCur ? 'step' : undefined}
              className={`rounded-control px-2 py-1 ${isCur ? 'bg-sec-soft' : ''}`}>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <label className="flex size-11 shrink-0 cursor-pointer items-center justify-center">
                  <input type="checkbox" checked={done} onChange={() => tick(i)} className="size-5 accent-[var(--sec-fill)]" aria-label={`Done: ${e.name}`} />
                </label>
                <button type="button" onClick={() => setPicked(k)} disabled={isCur}
                  className="flex min-h-11 min-w-0 flex-1 items-center gap-3 text-left disabled:cursor-default">
                  <span className={`num w-5 shrink-0 text-body font-semibold ${isCur ? 'text-sec-text' : 'text-fg-2'}`}>{i + 1}</span>
                  <span className="min-w-0">
                    <span className={`block text-body font-semibold ${done ? 'text-fg-2 line-through' : 'text-fg-1'}`}>{e.name}</span>
                    <span className="block text-body text-fg-2">{target}</span>
                  </span>
                </button>
                <span className="flex shrink-0 items-center gap-1.5" aria-hidden>
                  {Array.from({ length: sets }, (_, j) => (
                    <span key={j} className={`size-3.5 rounded-pill border-2 border-sec-text ${j < did ? 'bg-sec-text' : ''}`} />
                  ))}
                </span>
                <span className="sr-only">{did} of {sets} sets done</span>
                <VideoLink name={e.name} label="Watch form" size="sm" className="min-h-11 shrink-0" />
                {isCur && (
                  <Button variant="primary" size="lg" onClick={() => logSet(i)} className="shrink-0">
                    Log set {did + 1}
                  </Button>
                )}
              </div>
              {isCur && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pb-2 pl-14">
                  <label className="flex items-center gap-2 text-body text-fg-2">
                    What you did
                    <CommitField key={k} value={s.actuals[k] ?? ''} onCommit={(v) => s.setActual(i, v)}
                      label={`What you did: ${e.name}`} className="h-11 w-40 text-body" />
                  </label>
                </div>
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
