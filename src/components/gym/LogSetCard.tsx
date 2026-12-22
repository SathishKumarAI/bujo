import { useState, type Dispatch, type ReactNode, type SetStateAction } from 'react'
import { Button } from '../ui/button'
import { StatefulButton } from '../ui/stateful'
import { ExercisePicker } from '../ExercisePicker'
import { VideoLink } from '../VideoLink'
import { RevealLink, TrainCard } from '../page/TrainCard'
import { useReveal } from '../page/useReveal'
import { PlusMinus } from '../page/PlusMinus'
import { EffortChips } from '../page/Effort'
import { effortWord } from '../../lib/effort'
import { EXERCISE_LIBRARY, lastSetFor } from '../../lib/fitness'
import { restFor } from '../../lib/rest'
import type { JournalData } from '../../lib/types'
import { cn } from '../../lib/cn'
import { notify } from '../../lib/notify'
import { Seg } from '../ui/seg'
import { newSetRow, type SetRow } from './setRow'
import { PlateCalculator } from './PlateCalculator'

const KINDS: { id: NonNullable<SetRow['kind']>; label: string }[] = [
  { id: 'working', label: 'Working' },
  { id: 'warmup', label: 'Warm-up' },
  { id: 'drop', label: 'Drop set' },
]

/** A row the person has finished: it has a name, a weight and reps. */
const isDone = (r: SetRow) => !!(r.exercise.trim() && r.weight.trim() && r.reps.trim())

/**
 * STRENGTH'S "LOG A SET", desktop, round two: three wide fields (exercise,
 * pounds, reps), Save set and Finish session.
 *
 * Owns: the one set being typed, and the list of sets saved so far. It writes
 * into the view's `rows` (the same `SetRow[]` the full table and `finish()`
 * read), so nothing about what a session stores changes.
 *
 * - Picking an exercise fills the last weight and reps used for it.
 * - Save set fills the next PLANNED row of that exercise (a loaded routine's
 *   empty row) or adds one, keeps the numbers for the next set, and starts
 *   that set's rest. "Set done moves to the next one."
 * - Effort, set type, rest, watch and remove open from a saved set.
 * - The plate calculator opens from a link, already on the weight shown.
 * - `table` is the full set table (warm-up ramps, muscle focus, the day), one
 *   link away for what this card does not ask.
 */
export function LogSetCard({ data, rows, setRows, unit, recentExercises, onFinish, onRest, rest, table, dayLabel }: {
  data: JournalData
  rows: SetRow[]
  setRows: Dispatch<SetStateAction<SetRow[]>>
  unit: string
  recentExercises: string[]
  onFinish: () => void | boolean
  onRest: (exercise: string, seconds: number) => void
  /** The running rest timer, drawn under the buttons. */
  rest: ReactNode
  /** The full set table. */
  table: ReactNode
  dayLabel: string
}) {
  const planned = rows.filter((r) => r.exercise.trim() && !r.weight.trim() && !r.reps.trim())
  const done = rows.filter(isDone)
  const [draft, setDraft] = useState(() => {
    const exercise = planned[0]?.exercise ?? ''
    const prev = exercise ? lastSetFor(data, exercise) : null
    return { exercise, weight: prev ? String(prev.weight) : '', reps: prev ? String(prev.reps) : '' }
  })
  const [open, setOpen] = useState<string | null>(null)
  const [err, setErr] = useState('')
  const plates = useReveal(false)
  const all = useReveal(false)
  const step = unit === 'kg' ? 2.5 : 5

  function pick(exercise: string) {
    const prev = lastSetFor(data, exercise)
    setDraft((d) => ({ exercise, weight: prev ? String(prev.weight) : d.weight, reps: prev ? String(prev.reps) : d.reps }))
  }

  function save() {
    const exercise = draft.exercise.trim()
    if (!exercise || !draft.weight.trim() || !draft.reps.trim()) {
      setErr(!exercise ? 'Choose an exercise first.' : 'Add the weight and the reps first.')
      return false
    }
    setErr('')
    const set = { exercise, weight: draft.weight, reps: draft.reps }
    setRows((rs) => {
      const i = rs.findIndex((r) => r.exercise.trim().toLowerCase() === exercise.toLowerCase() && !r.weight.trim() && !r.reps.trim())
      if (i >= 0) return rs.map((r, k) => (k === i ? { ...r, ...set } : r))
      // An untouched blank row is the logger's starting state, not a set.
      return [...rs.filter((r) => r.exercise.trim() || r.weight.trim() || r.reps.trim()), newSetRow(set)]
    })
    onRest(exercise, restFor({ exercise, reps: draft.reps, kind: 'working' }, data.settings))
  }

  /* Delete, with Undo for ten seconds: the row goes back where it was. */
  function remove(r: SetRow) {
    const at = rows.findIndex((x) => x.id === r.id)
    setRows((rs) => rs.filter((x) => x.id !== r.id))
    setOpen(null)
    notify.undo(`${r.exercise} set deleted`, () => setRows((rs) => [...rs.slice(0, at), r, ...rs.slice(at)]))
  }
  const patch = (id: string, p: Partial<SetRow>) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...p } : r)))
  const unitWord = unit === 'kg' ? 'Kilograms' : 'Pounds'

  return (
    <TrainCard title="Log a set" right={done.length ? `${done.length} ${done.length === 1 ? 'set' : 'sets'} · ${dayLabel}` : `No sets yet · ${dayLabel}`}>
      <div className="mb-5">
        <span className="mb-2 block text-body font-medium text-fg-1">Exercise</span>
        <div className="[&_button[aria-haspopup]]:min-h-13 [&_button[aria-haspopup]]:rounded-control [&_button[aria-haspopup]]:border-input [&_button[aria-haspopup]]:px-4">
          <ExercisePicker value={draft.exercise} onPick={pick} library={EXERCISE_LIBRARY} recents={recentExercises} />
        </div>
        {planned.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-2 text-body text-fg-2">
            Up next:
            {[...new Set(planned.map((r) => r.exercise.trim()))].slice(0, 6).map((ex) => (
              <button key={ex} type="button" onClick={() => pick(ex)} aria-pressed={draft.exercise === ex}
                className={cn('inline-flex min-h-11 items-center rounded-pill px-3 text-body', draft.exercise === ex ? 'bg-sec-fill text-sec-on-fill' : 'bg-sec-soft text-sec-text')}>
                {ex}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="flex flex-wrap gap-x-8 gap-y-4">
        <PlusMinus label={unitWord} step={step} max={2000} value={draft.weight} onChange={(weight) => setDraft((d) => ({ ...d, weight }))} />
        <PlusMinus label="Reps" max={100} value={draft.reps} onChange={(reps) => setDraft((d) => ({ ...d, reps }))} />
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2">
        <StatefulButton variant="primary" size="lg" onClick={save} className="press-3d">Save set</StatefulButton>
        <StatefulButton variant="secondary" size="lg" onClick={onFinish} className="press-3d">Finish session</StatefulButton>
        <RevealLink {...plates.button}>Plate calculator</RevealLink>
      </div>
      {err && <p role="alert" className="mt-2 text-body text-danger-text">{err}</p>}
      {rest && <div className="mt-4">{rest}</div>}
      {plates.open && (
        <div {...plates.panel} className="collapse-in mt-4">
          <PlateCalculator key={`${unit}-${draft.weight}`} unit={unit} sessionTarget={Number(draft.weight) || undefined} />
        </div>
      )}

      {done.length > 0 && (
        <ol className="mt-5 divide-y divide-line border-t border-line">
          {done.map((r, i) => {
            const isOpen = open === r.id
            const effort = effortWord(r.rpe)
            const kind = KINDS.find((k) => k.id === (r.kind ?? 'working'))!
            return (
              <li key={r.id}>
                <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : r.id)}
                  className="flex min-h-12 w-full items-center gap-3 py-2 text-left text-body">
                  <span className="num w-6 shrink-0 text-fg-2">{i + 1}</span>
                  <span className="min-w-0 flex-1 font-medium text-fg-1">{r.exercise}</span>
                  <span className="num shrink-0 text-fg-1">{r.weight} {unit} × {r.reps}</span>
                  <span className="hidden w-32 shrink-0 text-right text-fg-2 sm:inline">
                    {[kind.id !== 'working' ? kind.label : '', effort ?? ''].filter(Boolean).join(', ') || 'Details'}
                  </span>
                </button>
                {isOpen && (
                  <div className="collapse-in flex flex-col gap-4 pb-4 pl-9">
                    <EffortChips value={r.rpe ?? ''} onChange={(rpe) => patch(r.id, { rpe })} />
                    <div>
                      <span className="mb-2 block text-body font-medium text-fg-1">Set type</span>
                      <Seg label="Set type" className="max-w-sm" value={kind.id}
                        onChange={(v) => { if (v) patch(r.id, { kind: v }) }}
                        options={KINDS.map((k) => ({ value: k.id, label: k.label }))} />
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                      <Button variant="secondary" onClick={() => onRest(r.exercise.trim(), restFor({ exercise: r.exercise, reps: r.reps, kind: r.kind }, data.settings))}>Start rest</Button>
                      <VideoLink name={r.exercise.trim()} label="Watch form" className="min-h-11" />
                      <Button variant="ghost" className="min-h-11 text-danger-text" onClick={() => remove(r)}>Delete set</Button>
                    </div>
                  </div>
                )}
              </li>
            )
          })}
        </ol>
      )}

      <div className="mt-3 border-t border-line pt-1">
        <RevealLink {...all.button}>{all.open ? 'Hide the set table' : 'All sets, warm-ups and the day'}</RevealLink>
        {all.open && <div {...all.panel} className="collapse-in mt-3">{table}</div>}
      </div>
    </TrainCard>
  )
}
