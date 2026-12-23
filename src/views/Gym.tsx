import { Trophy } from '@/components/icons'
import { useGuideArrival } from '../lib/useGuideArrival'
import { Icon as AppIcon } from '@/components/Icon'
import { useEffect, useMemo, useState } from 'react'
import { useJournal } from '../store'
import { Input } from '../components/ui'
import { Button } from '../components/ui/button'
import { RevealLink, TrainCard, TrainGrid } from '../components/page/TrainCard'
import { useReveal } from '../components/page/useReveal'
import { PageHeaderSlot } from '../components/shell/PageHeaderSlot'
import { LogSetCard } from '../components/gym/LogSetCard'
import { WeeklyLiftCard, WhereYouStand } from '../components/gym/Standing'
import { musclesForSplit } from '../lib/muscles'
import { notify } from '../lib/notify'
import { RestTimer } from '../components/program'
import {
  SessionLogger, newSetRow, type SetRow,
  GymReview, GymLoad, GymLookup, GYM_PANELS,
} from '../components/gym'
import { activityForSplit } from '../domain/activities'
import { onRaised } from '../lib/colors'
import { dayDiff, prettyDay, todayISO } from '../lib/date'
import {
  splitMeta, nextSplit, musclesForExercise, epley1RM, parseSet, isNewPR,
  sessionSummary, stalledLifts, personalRecords, PPL_PRESETS,
} from '../lib/fitness'
import { cachedMusclesForName } from '../lib/wger'
import { useStickyState } from '../lib/useStickyState'
import { useDevice } from '../components/shell/device'
import { GymPhone } from '../components/gym/phone/GymPhone'
import { DayStrip } from '../components/ui/dayStrip'
import { storedSets } from '../components/gym/phone/strengthHelpers'
import { restFor } from '../lib/rest'
import { WorkoutMode } from '../components/workout/WorkoutMode'
import { strengthPlan } from '../components/workout/plan'
import { readWorkout, type SavedWorkout } from '../components/workout/resume'
import { fillSet, unfillSet } from '../components/gym/setRow'
import type { Split } from '../lib/types'

/** What Strength keeps beside a workout in progress: its rows are local state. */
type GymKept = { rows: SetRow[]; split: Split; date: string }

/**
 * Strength · log sets quickly.
 *
 * Round two (desktop): the header says the day and the last session, with
 * Start workout (workout mode; the usual day loads first while the session is
 * empty). "Log a set" asks the
 * exercise, pounds and reps (`components/gym/LogSetCard.tsx`); "Where you
 * stand" and "Change the day" sit beside it, "Pounds lifted each week" under
 * both (`components/gym/Standing.tsx`), and the rest of the record
 * (`GymReview`: week, sessions, strength, balance, load, lookup, body) opens
 * in place from one link. The full set table (`SessionLogger`) is one link
 * inside the log card.
 *
 * Every hook is above the phone's early return: a phone gets `GymPhone`, with
 * the same `rows`, the same `finish()` and the same rest timer.
 */
export function Gym() {
  const { data, addWorkout, addRoutine, removeRoutine, setSettings } = useJournal()
  const suggested = useMemo(() => nextSplit(data), [data])
  const [split, setSplit] = useState<Split>(suggested)
  const [rows, setRows] = useState<SetRow[]>(() => [newSetRow()])
  const [routineName, setRoutineName] = useState('')
  /** A session you did yesterday and log today. Was hardcoded to `todayISO()`. */
  const [date, setDate] = useState(todayISO)
  // Ephemeral PR celebration after a set is saved (local state, auto-dismisses).
  const [prParty, setPrParty] = useState<{ exercise: string; weight: number; reps: number } | null>(null)
  // Post-finish session rollup (volume · sets · top set), shown until the next edit.
  const [summary, setSummary] = useState<ReturnType<typeof sessionSummary> | null>(null)
  /* The rest in progress. `key` remounts the countdown, which is how the
     program's timer restarts — see its docstring. */
  const [rest, setRest] = useState<{ exercise: string; seconds: number; key: number } | null>(null)
  /* Which record row is open. Sticky, and owned here. */
  const [panel, setPanel] = useStickyState<string>('gym.panel', 'week', GYM_PANELS.map((p) => p.id))
  /* The rest of the record, opened in place from "Where you stand". */
  // Open on arrival from Guides or History's questions (`?guide=1`).
  const record = useReveal(useGuideArrival())
  /* Bumped when a routine loads, so the log card starts on its first lift. */
  const [loadKey, setLoadKey] = useState(0)
  /* The exercises of the session just finished, for "save as a routine". */
  const [finished, setFinished] = useState<string[]>([])
  const phone = useDevice() === 'mobile'
  /* Workout mode is open (`workout/WorkoutMode`). */
  const [working, setWorking] = useState(false)
  /* A visit kept from before the app closed (`workout/resume.ts`). The rows
     are local state, so they are kept beside it and put back first. */
  const saved = readWorkout('gym', todayISO())
  const [resume, setResume] = useState<SavedWorkout | null>(null)

  const unit = data.settings.weightUnit
  // Bar + smallest-plate step default per unit, for the auto warm-up generator.
  const defaultBar = unit === 'lb' ? 45 : 20
  const warmStep = unit === 'lb' ? 5 : 2.5

  // Recently-logged exercise names (newest first) for the quick picker.
  const recentExercises = useMemo(() => {
    const names: string[] = []
    for (const w of [...data.workouts].sort((a, b) => (a.date < b.date ? 1 : -1))) {
      for (const r of w.setRows ?? []) if (r.exercise) names.push(r.exercise)
      for (const line of w.sets) { const p = parseSet(line); if (p) names.push(p.exercise) }
    }
    return [...new Set(names)].slice(0, 12)
  }, [data.workouts])


  // Muscle focus: a clicked PR/exercise overrides the session/split view.
  const [focusEx, setFocusEx] = useState<string | null>(null)
  const stalled = useMemo(() => stalledLifts(data), [data])
  const sessionMuscles = [...new Set(rows.flatMap((r) => (r.exercise.trim() ? musclesForExercise(r.exercise) : [])))]
  // For a focused exercise prefer wger's exact muscles (when the catalogue is
  // cached from a prior search); otherwise fall back to the keyword mapper.
  const activeMuscles = focusEx
    ? cachedMusclesForName(focusEx) ?? musclesForExercise(focusEx)
    : sessionMuscles.length
      ? sessionMuscles
      : musclesForSplit(split)
  const focusLabel = focusEx
    ? focusEx
    : sessionMuscles.length
      ? "today's exercises"
      : `${splitMeta(split).label} split`

  // ── Zone 1 · the four facts ───────────────────────────────────────────────
  // The last lifting session, and the working sets logged in the seven days
  // ending today. Sets rather than volume: `MuscleVolumeBalance` — the page's
  // signature visual — is calibrated in hard sets against the 10–20 landmark,
  // and two "this week" facts measuring the same week two ways is the trap this
  // page already walked into with its lift lists.
  const { lastSession, setsThisWeek } = useMemo(() => {
    const today = todayISO()
    const sorted = [...data.workouts].filter((w) => w.split).sort((a, b) => (a.date < b.date ? 1 : -1))
    const last = sorted[0]
    let sets = 0
    for (const w of data.workouts) {
      const d = dayDiff(w.date, today)
      if (d < 0 || d >= 7) continue
      const structured = w.setRows ?? []
      sets += structured.length
        ? structured.filter((r) => r.kind !== 'warmup' && r.exercise.trim()).length
        // `w.sets.length` counts LINES, and a line is "Squat 5x5 @ 100kg" —
        // five sets. This fact sat beside a muscle-balance chart calibrated
        // in hard sets that counted the same thing the same wrong way, so
        // the two agreed with each other and with nothing else.
        : w.sets.reduce((n, line) => n + (parseSet(line)?.sets ?? 1), 0)
    }
    return { lastSession: last, setsThisWeek: sets }
  }, [data.workouts])

  const lastGap = lastSession ? dayDiff(lastSession.date, todayISO()) : null
  const records = personalRecords(data).length

  // Auto-dismiss the PR celebration (~3s), mirroring MilestoneToast's timing.
  useEffect(() => {
    if (!prParty) return
    const t = setTimeout(() => setPrParty(null), 3000)
    return () => clearTimeout(t)
  }, [prParty])

  function setRow(i: number, patch: Partial<SetRow>) {
    setSummary(null) // editing a new session dismisses the previous rollup
    setRows((r) => r.map((row, idx) => (idx === i ? { ...row, ...patch } : row)))
  }
  function addRow(exercise = '') {
    setRows((r) => [...r, newSetRow({ exercise })])
  }
  function loadRoutine(exs: string[], s: Split) {
    setSplit(s)
    setLoadKey((k) => k + 1)
    setRows(exs.map((exercise) => newSetRow({ exercise })))
  }

  /* The buttons call `finish()` with their click event; workout mode's end
     screen calls `finishWith` with "how hard did it feel". */
  const finish = () => finishWith()
  function finishWith(rpe = '') {
    const valid = rows.filter((r) => r.exercise.trim())
    // Legacy "NxM @ w" set-string: parseSet() reads M (the number after `x`)
    // as reps. One row = one set, so N = 1 (set count) and M = actual reps —
    // previously N held the loop index, leaving the rep slot wrong.
    // ONE translation for both devices (`gym/phone/strengthHelpers.ts`) — the
    // phone's edit sheet saves through it too, so the two cannot drift.
    const { sets, setRows: structured } = storedSets(rows, unit, data.settings)
    if (sets.length === 0) { notify.info('No sets to finish', 'Add a weight and reps to at least one row.'); return false }
    // Detect a fresh PR *before* this session is committed (compare vs prior data).
    // The biggest 1RM-improving set wins the celebration.
    let pr: { exercise: string; weight: number; reps: number } | null = null
    let prGain = 0
    for (const r of valid) {
      if (r.kind === 'warmup') continue
      const w = Number(r.weight), reps = Number(r.reps)
      if (!(w > 0) || !(reps > 0)) continue
      if (isNewPR(data, r.exercise.trim(), w, reps)) {
        const gain = epley1RM(w, reps)
        if (gain >= prGain) { prGain = gain; pr = { exercise: r.exercise.trim(), weight: w, reps } }
      }
    }
    addWorkout({
      // Was `todayISO()`, so a session could only ever be logged on the day
      // it happened — the one workout form in the app with no date at all.
      date,
      activity: activityForSplit(split),
      split,
      sets,
      setRows: structured,
      notes: '',
      ...(Number(rpe) ? { rpe: Number(rpe) } : {}),
    })
    setSummary(sessionSummary(structured))
    setFinished([...new Set(valid.map((r) => r.exercise.trim()))])
    setRows([newSetRow()])
    // The day stays where the strip has it, so the chip just logged to stays
    // chosen (it was reset to today when the picker was Today/Yesterday chips).
    if (pr) setPrParty(pr)
  }

  /* THE DAY TO LOG, one picker on both devices (owner, 2026-11-01: "show the
     calendar on all possible pages"): portalled into the top bar on a phone,
     at the top of the logger on desktop. It writes `date`, which `finish()`
     files the session under. Each chip says that day's strength sets. */
  const day = (
    <DayStrip value={date} onChange={setDate} today={todayISO()} label="Day to log"
      mark={(d) => {
        const n = data.workouts.filter((w) => w.split && w.date === d).reduce((s, w) => s + (w.setRows?.length ?? w.sets?.length ?? 0), 0)
        return n ? <>{n}<span className="sr-only"> sets</span></> : null
      }} />
  )

  function saveAsRoutine() {
    // The finished session's lifts on desktop; the open rows otherwise.
    const exercises = finished.length ? finished : rows.map((r) => r.exercise.trim()).filter(Boolean)
    if (!routineName.trim() || exercises.length === 0) return
    const name = routineName.trim()
    addRoutine({ name, split, exercises })
    setRoutineName('')
    notify.success(`Routine “${name}” saved`, `${exercises.length} ${exercises.length === 1 ? 'exercise' : 'exercises'}.`)
  }

  /* ── PR celebration · ephemeral, auto-dismissing (F2). A constant so the
     phone page and the desktop page both show it. ── */
  const prToast = prParty && (
        <div className="pointer-events-none fixed inset-x-0 top-4 z-[100] grid place-items-center px-4" role="status" aria-live="polite">
          <div className="celebrate-pop flex items-center gap-2 rounded-card border border-line-strong bg-ink-1/95 px-5 py-3 text-center shadow-2xl backdrop-blur">
            <AppIcon as={Trophy} size="lg" style={{ color: onRaised('yellow') }} />
            <p className="text-body font-medium text-fg-1">
              New PR · <span style={{ color: onRaised('yellow') }}>{prParty.exercise}</span>{' '}
              {prParty.weight}{unit}×{prParty.reps} 🎉
            </p>
          </div>
        </div>
      
  )
  /* Shared by both devices — on a phone it sits above Finish. */
  const restTimer = rest && (
    <RestTimer
      key={rest.key}
      seconds={rest.seconds}
      exercise={rest.exercise}
      onDismiss={() => setRest(null)}
      onExtend={(sec) => {
        /* `+30s` is also how the exercise's rest is SET. The change
           is made where it is felt — during the rest that was too
           short — instead of in a field somebody has to go and
           find, and the next set of that lift inherits it
           (`lib/rest.ts`). */
        setRest((r) => (r ? { ...r, seconds: sec } : r))
        setSettings({ restByExercise: { ...(data.settings.restByExercise ?? {}), [rest.exercise.toLowerCase()]: sec } })
      }}
    />
  )

  const preset = PPL_PRESETS.find((p) => p.split === split)
  const empty = rows.every((r) => !r.exercise.trim())
  /* WORKOUT MODE (8.4), both devices. It writes the same `rows` Save set
     writes (`fillSet`), and its end screen is this page's `finish`, so a
     session logged there is the session this page would have logged. */
  function startWorkout() {
    if (empty && preset) loadRoutine(preset.exercises, preset.split)
    setSummary(null)
    setResume(null)
    setWorking(true)
  }
  function resumeWorkout() {
    if (!saved) return
    const kept = saved.extra as GymKept
    setRows(kept.rows)
    setSplit(kept.split)
    setDate(kept.date)
    setSummary(null)
    setResume(saved)
    setWorking(true)
  }
  if (working && (!empty || preset)) {
    const plan = strengthPlan(rows, data)
    return (
      <>
        {prToast}
        <WorkoutMode
          page="gym"
          resume={resume}
          keep={{ rows, split, date } satisfies GymKept}
          title={`${splitMeta(split).label} day`}
          exercises={plan}
          unit={unit}
          settings={data.settings}
          requireWeight
          onSet={(i, set) => {
            const r = fillSet(rows, { exercise: plan[i].name, ...set })
            setRows(r.rows)
            return r
          }}
          onUndo={(_i, t) => setRows((rs) => unfillSet(rs, t as { id: string; planned: boolean }))}
          onFinish={(rpe) => { if (finishWith(rpe) !== false) setWorking(false) }}
          onExit={(log) => {
            setWorking(false)
            if (log.length) notify.info('Your sets are in Log a set', 'Finish session saves them.')
          }}
        />
      </>
    )
  }

  /* A PHONE GETS ITS OWN PAGE (COD-460): exercise cards with set rows, the
     split as tiles, recent sessions as rows — no charts. Same rows, same
     `finish`, same rest timer; every hook is above this line. */
  if (phone) {
    return (
      <>
        {prToast}
        <GymPhone
          data={data}
          split={split}
          setSplit={setSplit}
          suggested={suggested}
          rows={rows}
          setRows={setRows}
          day={day}
          onFinish={finish}
          unit={unit}
          recentExercises={recentExercises}
          onRest={(r) => setRest({ exercise: r.exercise, seconds: restFor({ exercise: r.exercise, reps: r.reps, kind: r.kind }, data.settings), key: Date.now() })}
          onLoadRoutine={loadRoutine}
          setsThisWeek={setsThisWeek}
          lastSession={lastSession}
          rest={restTimer}
          onStart={preset || !empty ? startWorkout : undefined}
          onResume={saved ? resumeWorkout : undefined}
        />
      </>
    )
  }

  /* ROUND TWO, desktop: one logging card, where you stand beside it, the
     weekly chart under both, and the rest of the record (balance, load,
     lookup, body, sessions) one link away in place. */
  const lastLine = lastSession
    ? `Last session was ${splitMeta(lastSession.split).label}, ${lastGap === 0 ? 'today' : lastGap === 1 ? 'yesterday' : prettyDay(lastSession.date)}.`
    : 'No lifting session logged yet.'

  return (
    <>
      {prToast}
      <PageHeaderSlot
        status={`${splitMeta(split).label} day${split === suggested ? ', as suggested' : ''}. ${lastLine}`}
        /* "Load the standard Pull day" became Start workout (Every button,
           Strength): the usual day loads when the session is empty. */
        action={(saved || preset || !empty) && (
          <div className="flex flex-wrap gap-2">
            {saved && <Button size="lg" onClick={resumeWorkout}>Resume workout</Button>}
            {(preset || !empty) && <Button size="lg" onClick={startWorkout}>Start workout</Button>}
          </div>
        )}
      />
      <TrainGrid
        main={<>
          <LogSetCard
            key={loadKey}
            data={data}
            rows={rows}
            setRows={(next) => { setSummary(null); setRows(next) }}
            unit={unit}
            recentExercises={recentExercises}
            onFinish={finish}
            onRest={(exercise, seconds) => setRest({ exercise, seconds, key: Date.now() })}
            rest={restTimer}
            dayLabel={date === todayISO() ? 'Today' : prettyDay(date)}
            table={
              <SessionLogger
                compact
                data={data}
                split={split}
                setSplit={setSplit}
                rows={rows}
                setRows={setRows}
                setRow={setRow}
                addRow={addRow}
                onLoadRoutine={loadRoutine}
                focusEx={focusEx}
                setFocusEx={setFocusEx}
                recentExercises={recentExercises}
                unit={unit}
                defaultBar={defaultBar}
                warmStep={warmStep}
                onFinish={finish}
                day={day}
                onRest={(exercise, seconds) => setRest({ exercise, seconds, key: Date.now() })}
              />
            }
          />
          {/* "Save this as a routine" is offered when the workout ends, with
              what was just done, rather than as a field on every session. */}
          {summary && summary.sets > 0 && (
            <TrainCard title="Session saved" right={<Button variant="ghost" className="min-h-11" onClick={() => setSummary(null)}>Close</Button>}>
              <p className="text-body text-fg-1">
                {summary.sets} working {summary.sets === 1 ? 'set' : 'sets'}, {summary.volume.toLocaleString()} {unit} in all
                {summary.topSet ? `. Top set: ${summary.topSet.exercise}, ${summary.topSet.weight} ${unit} for ${summary.topSet.reps}.` : '.'}
              </p>
              {finished.length > 0 && (
                <div className="mt-4 flex flex-wrap items-end gap-2">
                  <label className="text-body font-medium text-fg-1">
                    Save these {finished.length} exercises as a routine
                    <Input value={routineName} onChange={(e) => setRoutineName(e.target.value)} placeholder="Push day A" className="mt-1 min-h-11 max-w-[16rem] font-normal" />
                  </label>
                  <Button variant="secondary" onClick={saveAsRoutine} className="press-3d">Save routine</Button>
                </div>
              )}
            </TrainCard>
          )}
        </>}
        aside={
          <WhereYouStand
            unit={unit}
            setsThisWeek={setsThisWeek}
            stalled={stalled}
            records={records}
            split={split}
            suggested={suggested}
            onSplit={setSplit}
            link={<RevealLink {...record.button}>{record.open ? 'Hide balance, load and lookup' : 'Balance, load and exercise lookup'}</RevealLink>}
          />
        }
        below={<>
          <WeeklyLiftCard data={data} unit={unit} />
          {record.open && (
            <div {...record.panel} className="rounded-card bg-card p-6">
              <h2 className="mb-3 text-heading font-bold text-fg-1">Training history</h2>
              <GymReview
                panel={panel}
                onPanel={setPanel}
                focusEx={focusEx}
                setFocusEx={setFocusEx}
                summary={null}
                onDismissSummary={() => setSummary(null)}
                unit={unit}
                onLoadSession={(exercises, s) => loadRoutine(exercises, s ?? 'other')}
                load={<GymLoad routines={data.routines} onRemoveRoutine={removeRoutine} onLoadRoutine={loadRoutine} />}
                lookup={
                  <GymLookup
                    focusEx={focusEx}
                    setFocusEx={setFocusEx}
                    focusLabel={focusLabel}
                    split={split}
                    activeMuscles={activeMuscles}
                    recentExercises={recentExercises}
                    addRow={addRow}
                  />
                }
              />
            </div>
          )}
        </>}
      />
    </>
  )
}
