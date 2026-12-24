import { ClockCounterClockwise } from '@/components/icons'
import { useMemo, useState } from 'react'
import { useGuideArrival } from '../lib/useGuideArrival'
import { useJournal } from '../store'
import { PageLayout, ActStrip, useActColumn } from '../components/page'
import { ProgressionNudge, Review, SessionCard, type SessionItem } from '../components/homeworkout'
import { RoutineTiles } from '../components/homeworkout/RoutineTiles'
import { HW_PANELS, HW_PANEL_KEY } from '../components/homeworkout/panels'
import { SessionPhone } from '../components/homeworkout/SessionPhone'
import { Card } from '../components/ui'
import { Button } from '../components/ui/button'
import { PageHeaderSlot } from '../components/shell/PageHeaderSlot'
import { dayDiff, prettyDay, todayISO } from '../lib/date'
import { exerciseById, homeSetRows, HOME_EXERCISES, type HomeExercise } from '../lib/homeExercises'
import { HOME_ROUTINES } from '../lib/homeProgramming'
import { readyToProgress } from '../lib/homeProgress'
import { notify } from '../lib/notify'
import { useCappedList } from '../lib/useCappedList'
import { useStickyState } from '../lib/useStickyState'
import { useDevice } from '../components/shell/device'
import { DayStrip } from '../components/ui/dayStrip'
import { WorkoutMode } from '../components/workout/WorkoutMode'
import { readWorkout, type SavedWorkout } from '../components/workout/resume'
import { parseRepSpec } from '../lib/homeExercises'
import { setsIn } from '../lib/homeSets'
import { plain } from '../lib/plain'
import { homeMovement } from '../lib/howTo'

/** What Home workout keeps beside a workout in progress: the session is local state. */
type HomeKept = { items: SessionItem[]; routine: string | null; dur: string; notes: string; date: string }

/**
 * HOME WORKOUT · an 83-movement training library, and the place a home session
 * is recorded.
 *
 * Desktop, round two redesign ("start a workout with little equipment"):
 * - HEADER · days this week against the guideline of 2, and Start full body
 *   while the session is empty.
 * - TOP    · `RoutineTiles`: every routine as a large tile, full names.
 * - LEFT   · today's session (the list a tile or an Add filled) and Ready to
 *   progress, two rows.
 * - RIGHT  · Recent: the last two sessions, and Guides.
 * - GUIDES · the existing five-panel bar (History, Movements, How to train,
 *   Equipment, Sources) opens in place under the page; "See calendar and
 *   history" and "Make your own" open it on History and Movements.
 *
 * The phone is unchanged: the three-zone layout with `SessionPhone`, a log
 * strip and the review as sheets (`components/homeworkout/Review.tsx`).
 *
 * A session is stored as a plain `Workout` with `activity: 'homeWorkout'`, so
 * the CSV export, achievements and search read it without knowing this page
 * exists. It writes `setRows` through `homeSetRows` as well, so the analytics
 * read it too — see that helper for why one row per set and why zero load.
 *
 * The library, the manual and the programming live in `lib/homeExercises.ts`,
 * `lib/homeManual.ts` and `lib/homeProgramming.ts`; **this view imports them and
 * does not restate them**, which is the whole lesson of 531596f.
 */
export function HomeWorkout() {
  const { data, addWorkout, updateWorkout, removeWorkout } = useJournal()
  const today = todayISO()

  const [items, setItems] = useState<SessionItem[]>([])
  const [dur, setDur] = useState('')
  const [notes, setNotes] = useState('')
  const [date, setDate] = useState(today)
  const [routine, setRoutine] = useState<string | null>(null)
  // Open on arrival from Guides (`?guide=1`, `lib/guides.ts`).
  const [guides, setGuides] = useState(useGuideArrival('home-guides'))
  // The same sticky key `Review` reads, so a link here opens it on a panel.
  const [, setPanel] = useStickyState<string>(HW_PANEL_KEY, 'history', HW_PANELS.map((p) => p.id))
  /* The phone's act column fold (`useActColumn`: shut by default when the
     page STACKS; its docstring carries the measurements). The desktop has no
     act column to fold since the round two redesign. */
  const logCol = useActColumn('homeworkout')
  const phone = useDevice() === 'mobile'

  const sessions = useMemo(
    () => (data.workouts ?? []).filter((w) => w.activity === 'homeWorkout').sort((a, b) => (a.date < b.date ? 1 : -1)),
    [data.workouts],
  )

  /* Distinct DAYS, not sessions. The guideline is "two or more days a week",
     so two sessions on one Saturday is one day against it — counting sessions
     would quietly mark the week complete on a day it was not. */
  const weekDays = useMemo(() => new Set(
    sessions.filter((s) => { const d = dayDiff(s.date, today); return d >= 0 && d < 7 }).map((s) => s.date),
  ).size, [sessions, today])

  const last = sessions[0]
  const totalExercises = sessions.reduce((a, s) => a + s.sets.length, 0)
  // Was `slice(0, 12)` with no affordance — row 13 was unreachable, and
  // nothing on screen said so (COD-303).
  const history = useCappedList(sessions)

  const heat = useMemo(() => sessions.map((s) => ({ date: s.date, value: s.sets.length })), [sessions])

  /* Read from the whole journal rather than from `sessions`, because the window
     and the activity filter both belong to the function that makes the claim —
     a caller pre-filtering by its own rule is how two places come to disagree
     about what counts. */
  const progress = useMemo(() => readyToProgress(data, today), [data, today])

  function add(ex: HomeExercise) {
    setItems((cur) => (cur.some((i) => i.id === ex.id) ? cur : [...cur, { id: ex.id, name: ex.name, reps: ex.reps }]))
  }

  /** Swap on the How to do it card: the easier or harder movement takes the
   *  item's place, with its own reps. Not when it is in the session already. */
  function swap(id: string, name: string) {
    const m = homeMovement(name)
    if (!m) return
    if (items.some((i) => i.id === m.id)) { notify.info(`${m.name} is in this session already`); return }
    setItems((cur) => cur.map((i) => (i.id === id ? { id: m.id, name: m.name, reps: m.reps } : i)))
  }

  /** A routine replaces the list. Ids from `lib/homeProgramming.ts`, reps from the library. */
  function loadRoutine(id: string) {
    const r = HOME_ROUTINES.find((x) => x.id === id)
    if (!r) return
    setRoutine(id)
    setItems(r.items.flatMap((exId) => {
      const ex = exerciseById(exId)
      return ex ? [{ id: ex.id, name: ex.name, reps: ex.reps }] : []
    }))
  }

  /** `sel`: the phone logs only the exercises you ticked, when you ticked any. */
  function logSession(sel: SessionItem[] = items) {
    if (sel.length === 0) { notify.info('Nothing in this session', 'Pick a routine, or tap Add on an exercise.'); return false }
    addWorkout({
      date,
      activity: 'homeWorkout',
      durationMin: dur ? Number(dur) : undefined,
      sets: sel.map((i) => `${i.name} ${i.reps}`),
      /* The strings stay exactly as they were — the history list renders them
         verbatim and three counters read `sets.length` as an exercise count,
         so expanding them into one line per set would silently relabel
         "exercises" as "sets". `setRows` is the structured path every
         analytic in `lib/fitness.ts` prefers. */
      setRows: homeSetRows(sel),
      notes: notes.trim(),
    })
    // The day stays picked: the strip always shows it, so a second session
    // caught up for the same missed day does not silently jump to today.
    setItems([]); setDur(''); setNotes(''); setRoutine(null)
  }

  /* THE DAY TO LOG (COD-558): the shared strip, bound to the date the log
     writes. On a phone it portals into the top bar. The mark is that day's
     exercise count. */
  const strip = (
    <DayStrip value={date} onChange={setDate} today={today} label="Day to log"
      mark={(d) => {
        const n = sessions.filter((s) => s.date === d).reduce((a, s) => a + s.sets.length, 0)
        return n ? <>{n}<span className="sr-only"> exercises</span></> : null
      }} />
  )

  /* WORKOUT MODE (8.4), both devices. A set is one tap: the page stores the
     plan's line and `homeSetRows`, never per-set numbers, so the mode asks
     for none. Finish logs through `logSession` with the exercises that got a
     set (all of them when none did), the phone's Log rule. Leave keeps the
     session on the page. */
  const [working, setWorking] = useState(false)
  const saved = readWorkout('homeworkout', today)
  const [resume, setResume] = useState<SavedWorkout | null>(null)
  function startWorkout(again: SavedWorkout | null) {
    if (again) {
      const k = again.extra as HomeKept
      setItems(k.items); setRoutine(k.routine); setDur(k.dur); setNotes(k.notes); setDate(k.date)
    }
    setResume(again)
    setWorking(true)
  }
  if (working && items.length) {
    const name = HOME_ROUTINES.find((r) => r.id === routine)?.name
    return (
      <WorkoutMode
        page="homeworkout"
        resume={resume}
        keep={{ items, routine, dur, notes, date } satisfies HomeKept}
        title={name ? plain(name) : 'Today’s session'}
        exercises={items.map((i) => ({ name: i.name, sets: setsIn(i.reps), done: 0, aim: plain(i.reps), weight: '', reps: String(parseRepSpec(i.reps).reps ?? ''), input: 'none' }))}
        unit={data.settings.weightUnit}
        settings={data.settings}
        effort={false}
        onSet={() => undefined}
        onUndo={() => {}}
        onSwap={(i, n) => swap(items[i].id, n)}
        onFinish={(_rpe, log) => {
          const done = items.filter((_, i) => log.some((l) => l.i === i))
          if (logSession(done.length ? done : items) !== false) setWorking(false)
        }}
        onExit={(log) => {
          setWorking(false)
          if (log.length) notify.info('Your session is still here', 'Log it when you are done.')
        }}
      />
    )
  }
  const workoutButtons = (variant?: 'secondary') => (
    <>
      {saved && <Button variant={variant} size="lg" onClick={() => startWorkout(saved)}>Resume workout</Button>}
      {items.length > 0 && <Button variant={variant} size="lg" onClick={() => startWorkout(null)}>Start workout</Button>}
    </>
  )

  const review = (
    <Review sessions={sessions} history={history} heat={heat} totalExercises={totalExercises}
      onAdd={add} onRemove={removeWorkout} onEdit={updateWorkout} />
  )

  if (phone) {
    return (
      <PageLayout
        tier={1180}
        /* One line on a phone: the last session. No week (owner, 2026-11-13:
           "I don't want to see week"). */
        zone1={last ? <p className="px-1 text-label text-fg-2">Last workout {prettyDay(last.date)}</p> : undefined}
        onSplitChange={logCol.onSplitChange}
        actShut={logCol.shut}
        zone2={logCol.shut ? (
          <>
            {strip}
            <ActStrip
              label="Today’s session"
              summary={items.length ? `${items.length} exercise${items.length === 1 ? '' : 's'} ready to log` : 'Empty'}
              onOpen={logCol.open}
            />
          </>
        ) : (
          <>
            {strip}
            {(saved || items.length > 0) && <div className="flex flex-col gap-2 [&_button]:w-full">{workoutButtons('secondary')}</div>}
            <SessionPhone
              items={items}
              onReps={(id, reps) => setItems((cur) => cur.map((i) => (i.id === id ? { ...i, reps } : i)))}
              onDrop={(id) => setItems((cur) => cur.filter((i) => i.id !== id))}
              onSwap={swap}
              onLoadRoutine={setItems}
              dur={dur} onDur={setDur}
              notes={notes} onNotes={setNotes}
              onLog={logSession}
            />
            {/* The session first (COD-468). The nudges are a suggestion; the
                session is the act. */}
            <ProgressionNudge rows={progress} onAdd={add} />
          </>
        )}
        zone3={review}
      />
    )
  }

  function openGuides(panel?: string) {
    if (panel) setPanel(panel)
    setGuides(true)
    requestAnimationFrame(() => document.getElementById('home-guides')?.scrollIntoView({ block: 'start' }))
  }

  return (
    <>
      <PageHeaderSlot
        status={`${weekDays} ${weekDays === 1 ? 'day' : 'days'} this week. The guideline is 2.`}
        action={
          <div className="flex flex-wrap gap-2">
            {workoutButtons()}
            {items.length === 0 && <Button onClick={() => loadRoutine('fullbody')}>Start full body</Button>}
          </div>
        }
      />
      <PageLayout
        tier={1180}
        zone1={<RoutineTiles value={routine} onPick={loadRoutine} onBrowse={() => openGuides('movements')} count={HOME_EXERCISES.length} />}
        zone2={
          <div className="flex flex-col gap-5">
            <Card icon={ClockCounterClockwise} hideInfo title="Recent" right={<span className="text-body text-fg-2">{sessions.length} {sessions.length === 1 ? 'session' : 'sessions'}</span>}>
              {sessions.length === 0
                ? <p className="text-body text-fg-2">Your sessions show here. Pick a routine to start one.</p>
                : (
                  <ul className="divide-y divide-line">
                    {sessions.slice(0, 2).map((s) => (
                      <li key={s.id} className="flex flex-wrap justify-between gap-x-4 py-3 text-body">
                        <span className="text-fg-1">{prettyDay(s.date)}</span>
                        <span className="text-fg-2">
                          {s.sets.length} {s.sets.length === 1 ? 'exercise' : 'exercises'}{s.durationMin != null && `, ${s.durationMin} min`}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              <button type="button" onClick={() => openGuides('history')}
                className="mt-2 min-h-11 text-body font-semibold text-sec-text underline-offset-2 hover:underline">
                See calendar and history
              </button>
            </Card>
            <Card hideInfo title="Guides">
              <p className="text-body text-fg-2">Every movement, how to train, equipment and sources.</p>
              <button type="button" aria-expanded={guides} aria-controls="home-guides" onClick={() => (guides ? setGuides(false) : openGuides())}
                className="mt-2 min-h-11 text-body font-semibold text-sec-text underline-offset-2 hover:underline">
                {guides ? 'Close guides' : 'Open guides'}
              </button>
            </Card>
          </div>
        }
        zone3={
          <div className="flex flex-col gap-5">
            <div>
              <div className="pb-3">{strip}</div>
              <SessionCard
                items={items}
                routine={routine}
                onReps={(id, reps) => setItems((cur) => cur.map((i) => (i.id === id ? { ...i, reps } : i)))}
                onDrop={(id) => setItems((cur) => cur.filter((i) => i.id !== id))}
                dur={dur} onDur={setDur}
                notes={notes} onNotes={setNotes}
                onLog={() => logSession()}
              />
            </div>
            <ProgressionNudge rows={progress} onAdd={add} max={2} />
          </div>
        }
      />
      {guides && (
        <section id="home-guides" aria-label="Home workout guides" className="shell-fluid mx-auto mt-6 w-full scroll-mt-24 rounded-card bg-card p-6 [&_button]:min-h-11">
          {review}
        </section>
      )}
    </>
  )
}
