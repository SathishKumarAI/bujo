import { useEffect, useRef, useState } from 'react'
import { Button } from '../ui/button'
import { Sheet } from '../ui/sheet'
import { PlusMinus } from '../page/PlusMinus'
import { EffortChips } from '../page/Effort'
import { RevealLink, TrainCard, TrainGrid } from '../page/TrainCard'
import { PageHeaderSlot } from '../shell/PageHeaderSlot'
import { useDevice } from '../shell/device'
import { VideoLink } from '../VideoLink'
import { RestClock } from '../RestClock'
import { useJournal } from '../../store'
import { notify } from '../../lib/notify'
import { cn } from '../../lib/cn'
import { todayISO } from '../../lib/date'
import type { Settings } from '../../lib/types'
import { WorkoutRest } from './WorkoutRest'
import { HowTo } from './HowTo'
import { howToCard, loggedBefore, SAFETY_LINE } from '../../lib/howTo'
import { countsOf, liftedOf, nextOpen, restAfter, restWords, type LoggedSet, type WorkoutExercise } from './plan'
import { clearWorkout, restEnd, writeWorkout, type SavedWorkout, type WorkoutPage } from './resume'

/**
 * WORKOUT MODE (redesign prompt 8.4; mockups 3-workout-mode, 4-rest-timer,
 * New-Workout-mode-phone): one exercise and one set at a time, large − and +,
 * Set done, then the rest starts by itself.
 *
 * OWNS: which exercise is on screen, the sets logged this visit (for Undo,
 * the counts and the summary), the rest, the end screen.
 * DOES NOT OWN what is stored. Each Set done calls `onSet`, which writes
 * through the page's own store path (Program: `useProgram`; Strength: its
 * `rows`), and returns a token that `onUndo` gets back. `onFinish` and
 * `onExit` hand over the visit's sets; leaving keeps what was logged.
 *
 * Desktop: the set (or the rest) on the left, the exercise list beside it,
 * Finish workout in the colored header. Phone: full screen, the list one tap
 * away in a sheet, Set done full width at the bottom and always in reach.
 * The screen is kept awake while the mode is open (where the browser allows).
 *
 * Every change is kept under `bujo.ui.workout` (`resume.ts`), so a page can
 * offer "Resume workout" after the app closes; Finish and Leave clear it.
 * Add 30 seconds remembers the longer rest for the exercise in
 * `settings.restByExercise`, the one write the mode makes itself, exactly as
 * Strength's `RestTimer` +30s does.
 */
export function WorkoutMode({ page, resume, keep, title, exercises, unit, settings, requireWeight, noRest, effort = true, onSet, onUndo, onFinish, onExit, onSwap }: {
  /** Which page's workout this is, for Resume. */
  page: WorkoutPage
  /** A saved visit to carry on with (`readWorkout`). */
  resume?: SavedWorkout | null
  /** The page's own state saved beside the visit (`SavedWorkout.extra`). */
  keep?: unknown
  /** "Push, day 1". */
  title: string
  exercises: WorkoutExercise[]
  unit: string
  settings: Pick<Settings, 'restByExercise' | 'restAfter11'>
  /** Strength cannot store a set without a weight; the program can. */
  requireWeight?: boolean
  /** The plan gives no rest: this sentence says so, and a manual timer
   *  replaces the automatic rest (Pull-ups' Starting From Zero). */
  noRest?: string
  /** "How hard did it feel?" on the end screen; off where the page stores no effort. */
  effort?: boolean
  /** `count`: sets of exercise `i` done, this one included. */
  onSet: (i: number, set: { weight: string; reps: string }, count: number) => unknown
  onUndo: (i: number, token: unknown) => void
  onFinish: (rpe: string, log: LoggedSet[]) => void
  onExit: (log: LoggedSet[]) => void
  /** Too hard? / Too easy? on the How to do it card: put exercise `name` in place of exercise `i`. Only Home workout can. */
  onSwap?: (i: number, name: string) => void
}) {
  const phone = useDevice() === 'mobile'
  const { data, setSettings } = useJournal()
  // What was done before the mode opened; this visit's sets add to it.
  const [start] = useState(() => resume?.start ?? exercises.map((e) => e.done))
  const plan = exercises.map((e, i) => ({ ...e, done: start[i] ?? 0 }))
  const [log, setLog] = useState<(LoggedSet & { id: number })[]>(() => resume?.log ?? [])
  const counts = countsOf(plan, log)
  const [at, setAt] = useState(() => resume?.at ?? Math.max(0, nextOpen(plan, plan.map((e) => e.done))))
  const [edits, setEdits] = useState<Record<number, { weight?: string; reps?: string }>>(() => resume?.edits ?? {})
  const [rest, setRest] = useState<SavedWorkout['rest']>(() => resume?.rest ?? null)
  // Only a rest carried over from before a reload keeps its stored deadline;
  // a fresh one counts from when it mounts, so it starts on a whole number.
  const [carried] = useState(() => resume?.rest?.key)
  const [finishing, setFinishing] = useState(false)
  const [rpe, setRpe] = useState('')
  const [listOpen, setListOpen] = useState(false)
  const [err, setErr] = useState('')
  /** The manual rest clock's remount key, where the plan gives no rest. */
  const [clock, setClock] = useState<number | null>(null)
  useWakeLock()

  // Undo runs from a toast up to ten seconds later; it must call the page's
  // CURRENT handler (Program's tick reads the stored list of that render).
  const latest = useRef({ onUndo, log })
  /** Each logged set's id; also the rest's remount key. */
  const seq = useRef(resume?.log.reduce((m, l) => Math.max(m, l.id), 0) ?? 0)
  useEffect(() => { latest.current = { onUndo, log } })
  // Kept after every change, so a closed app can resume (`resume.ts`).
  const names = exercises.map((e) => e.name).join('\n')
  useEffect(() => {
    writeWorkout({ page, day: todayISO(), names: names.split('\n'), start, log, at, edits, rest, extra: keep })
  }, [page, names, start, log, at, edits, rest, keep])

  const ex = plan[at]
  const lastHere = log.findLast((l) => l.i === at)
  const weight = edits[at]?.weight ?? lastHere?.weight ?? ex.weight
  const reps = edits[at]?.reps ?? lastHere?.reps ?? ex.reps
  const allDone = nextOpen(plan, counts) < 0
  const totalSets = plan.reduce((a, e) => a + e.sets, 0)
  const doneSets = counts.reduce((a, c, i) => a + Math.min(c, plan[i].sets), 0)
  const unitWord = unit === 'kg' ? 'kilograms' : 'pounds'
  const lifted = liftedOf(log)
  /** Any exercise with a weight: otherwise no "pounds lifted" anywhere. */
  const lifts = plan.some((e) => !e.input)
  const setLine = `Set ${counts[at] + 1} of ${Math.max(ex.sets, counts[at] + 1)}${ex.aim ? `, aim for ${ex.aim}` : ''}`

  function go(i: number) {
    setAt(i)
    setRest(null)
    setErr('')
    setListOpen(false)
  }

  function setDone() {
    if (!ex.input && !(Number(reps) > 0)) return setErr('Add the reps first.')
    if (requireWeight && !weight.trim()) return setErr(`Add the ${unitWord} first.`)
    setErr('')
    const token = onSet(at, { weight, reps }, counts[at] + 1)
    const id = ++seq.current
    const nextLog = [...log, { i: at, weight, reps, token, id }]
    setLog(nextLog)
    setEdits((e) => { const c = { ...e }; delete c[at]; return c })
    const c = countsOf(plan, nextLog)
    const nxt = c[at] < ex.sets ? at : nextOpen(plan, c, at + 1)
    setClock(null)
    if (nxt >= 0) {
      setAt(nxt)
      const r = restAfter(ex.name, reps, settings)
      if (!noRest) setRest({ key: id, end: restEnd(r.seconds), seconds: r.seconds, why: r.why, next: `${plan[nxt].name}, set ${c[nxt] + 1}`, exercise: ex.name })
    } else setRest(null)
    notify.undo('Set saved', () => undo(id))
  }

  function undo(id: number) {
    const e = latest.current.log.find((x) => x.id === id)
    if (!e) return
    latest.current.onUndo(e.i, e.token)
    setLog((l) => l.filter((x) => x.id !== id))
    // Back to that set, with its numbers, to correct them.
    setEdits((d) => ({ ...d, [e.i]: { weight: e.weight, reps: e.reps } }))
    setFinishing(false)
    go(e.i)
  }

  /** Add 30 seconds: the rest runs longer, and the exercise keeps it (Strength's `RestTimer`). */
  function addRest() {
    if (!rest) return
    const seconds = rest.seconds + 30
    setRest({ ...rest, seconds, why: `Rest ${restWords(seconds)} after ${rest.exercise}`, end: Math.max(rest.end, Date.now()) + 30_000 })
    setSettings({ restByExercise: { ...(settings.restByExercise ?? {}), [rest.exercise.toLowerCase()]: seconds } })
  }

  function finish() { clearWorkout(); onFinish(rpe, log) }
  function leave() { clearWorkout(); onExit(log) }

  const sets = `${log.length} ${log.length === 1 ? 'set' : 'sets'}`
  const summary = lifts ? `${sets}, ${lifted.toLocaleString()} ${unitWord} lifted` : sets

  /* ── The three states of the main panel: the set, the rest, the end. ── */
  const setPanel = (
    <>
      {/* Phone: the page's form rules shrink every input to field size; the
          two numbers are the screen here, so they stay large. */}
      {ex.input !== 'none' && (
        <div className={cn('flex flex-wrap gap-x-10 gap-y-4', phone && 'flex-col items-center [&_input]:text-answer!')}>
          {!ex.input && (
            <PlusMinus label={unit === 'kg' ? 'Kilograms' : 'Pounds'} step={unit === 'kg' ? 2.5 : 5} max={2000} value={weight}
              onChange={(v) => setEdits((d) => ({ ...d, [at]: { ...d[at], weight: v } }))} />
          )}
          <PlusMinus label="Reps" max={100} value={reps}
            onChange={(v) => setEdits((d) => ({ ...d, [at]: { ...d[at], reps: v } }))} />
        </div>
      )}
      {err && <p role="alert" className="mt-3 text-body text-danger-text">{err}</p>}
      {noRest && log.length > 0 && (
        /* No prescribed rest, so no countdown: say so, and offer a clock
           that counts up for as long as you choose to rest. */
        <div className="mt-4 flex flex-col gap-2">
          <p className="text-body text-fg-2">{noRest}</p>
          {clock != null
            ? <RestClock key={clock} target={null} onDismiss={() => setClock(null)} />
            : <div><Button variant="secondary" size="lg" onClick={() => setClock((k) => (k ?? 0) + 1)}>Start rest timer</Button></div>}
        </div>
      )}
    </>
  )
  /* HOW TO DO IT (Task 13), under the exercise name: open on the first set
     of an exercise never logged, one line after that. It sits above the
     Set done bar on a phone (sticky) and below the button on a desktop, so
     it never covers it. The safety line shows until the first set. */
  const fresh = counts[at] === 0 && !loggedBefore(data, ex.name)
  const howTo = !finishing && !rest && !allDone && howToCard(ex.name) && (
    <HowTo key={ex.name} name={ex.name} defaultOpen={fresh} onSwap={onSwap && ((n) => onSwap(at, n))} />
  )
  const safety = log.length === 0 && !finishing && <p className="text-label text-fg-2">{SAFETY_LINE}</p>
  const donePanel = (
    <p className="text-body font-semibold text-fg-1">All {plan.length} exercises done. {summary}.</p>
  )
  const endPanel = (
    <div className="flex flex-col gap-4">
      <p className="text-body text-fg-1">{summary}.</p>
      {effort && <EffortChips label="How hard did it feel?" value={rpe} onChange={setRpe} />}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button variant="primary" size="lg" className={cn(phone && 'w-full')} onClick={finish}>Save workout</Button>
        <RevealLink onClick={() => setFinishing(false)}>Back to the workout</RevealLink>
      </div>
    </div>
  )
  const main = finishing ? endPanel
    : rest ? <WorkoutRest key={rest.key} seconds={rest.seconds} endsAt={rest.key === carried ? rest.end : undefined} why={rest.why} next={rest.next} onSkip={() => setRest(null)} onAdd={addRest} />
      : allDone ? donePanel : setPanel
  // The one filled button: Set done, or the end's Save once everything is done.
  const primary = finishing || rest ? null
    : allDone ? <Button variant="primary" size="lg" className="w-full" onClick={() => setFinishing(true)}>Finish workout</Button>
      : <Button variant="primary" size="lg" className="w-full" onClick={setDone}>Set done</Button>

  const list = (
    <ol className="flex flex-col gap-1">
      {plan.map((e, i) => (
        <li key={`${e.name}-${i}`}>
          <button type="button" aria-current={i === at ? 'step' : undefined} onClick={() => go(i)}
            className={cn('flex min-h-12 w-full items-center justify-between gap-3 rounded-control px-3 text-left text-body font-semibold',
              i === at ? 'bg-sec-soft text-sec-text' : 'text-fg-1 hover:bg-sec-soft')}>
            <span className="min-w-0">{e.name}</span>
            <span className="num shrink-0">{counts[i]} of {e.sets}</span>
          </button>
        </li>
      ))}
    </ol>
  )
  const links = (
    <div className={cn('flex flex-wrap items-center gap-x-5 gap-y-1', phone && 'justify-center')}>
      <VideoLink name={ex.name} label="Watch form" className="min-h-11" />
      {phone && <RevealLink onClick={() => setListOpen(true)}>Exercises</RevealLink>}
      {phone && !finishing && <RevealLink className="min-w-11 justify-center" onClick={() => setFinishing(true)}>Finish</RevealLink>}
      <RevealLink onClick={leave}>Leave workout</RevealLink>
    </div>
  )

  if (phone) {
    return (
      <section aria-label="Workout" className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-ink-0">
        <h1 className="sr-only">Workout</h1>
        <div className="flex flex-1 flex-col gap-3 p-4">
          <header className="rounded-card bg-sec-sel p-5 text-sec-on-sel">
            <p className="text-body font-semibold">Exercise {at + 1} of {plan.length}</p>
            <h2 className="text-title font-bold">{ex.name}</h2>
            <p className="text-body">{finishing ? summary : setLine}</p>
          </header>
          <div className="flex flex-1 flex-col justify-center gap-5 rounded-card bg-card p-5">
            {main}
            {safety}
            {howTo}
            {links}
          </div>
        </div>
        {primary && <div className="sticky bottom-0 border-t border-line bg-card p-4">{primary}</div>}
        <Sheet open={listOpen} onOpenChange={setListOpen} title="Exercises">
          <div className="p-4">{list}</div>
        </Sheet>
      </section>
    )
  }

  return (
    <>
      <PageHeaderSlot
        status={`${title}. ${ex.name}. ${doneSets} of ${totalSets} sets${lifts ? `, ${lifted.toLocaleString()} ${unitWord} lifted` : ''}.`}
        // Once every set is done the card's own button says Finish workout.
        action={!finishing && !allDone && <Button size="lg" onClick={() => setFinishing(true)}>Finish workout</Button>}
      />
      <TrainGrid
        main={
          <TrainCard title={finishing ? 'Finish workout' : ex.name}>
            {!finishing && !rest && <p className="mb-5 text-body font-medium text-fg-1">{setLine}</p>}
            {main}
            {primary && <div className="mt-5">{primary}</div>}
            {(safety || howTo) && <div className="mt-4 flex flex-col gap-3">{safety}{howTo}</div>}
            <div className="mt-4 border-t border-line pt-2">{links}</div>
          </TrainCard>
        }
        aside={<TrainCard title="Exercises">{list}</TrainCard>}
      />
    </>
  )
}

/** Keep the screen on during a workout. Silently nothing where unsupported. */
function useWakeLock() {
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null
    let gone = false
    const ask = () => {
      if (document.visibilityState !== 'visible') return
      navigator.wakeLock?.request('screen').then((l) => { if (gone) void l.release(); else lock = l }).catch(() => {})
    }
    ask()
    // The browser drops the lock when the tab is hidden; take it again on return.
    document.addEventListener('visibilitychange', ask)
    return () => {
      gone = true
      document.removeEventListener('visibilitychange', ask)
      void lock?.release().catch(() => {})
    }
  }, [])
}
