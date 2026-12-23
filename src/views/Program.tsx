import { ListBullets } from '@/components/icons'
import { Icon } from '@/components/Icon'
import { useState } from 'react'
import { Card } from '../components/ui'
import { Button } from '../components/ui/button'
import { PageLayout } from '../components/page'
import { DayAnatomy, ExerciseList, ProgramMap, RestTimer, WeekTiles, useProgram } from '../components/program'
import { PageHeaderSlot } from '../components/shell/PageHeaderSlot'
import { WorkoutMode } from '../components/workout/WorkoutMode'
import { programPlan, type LoggedSet } from '../components/workout/plan'
import { readWorkout, type SavedWorkout } from '../components/workout/resume'
import { programSession } from '../components/program/phone/programLog'
import { newSetRow } from '../components/gym/setRow'
import { useJournal } from '../store'
import { notify } from '../lib/notify'
import { todayISO } from '../lib/date'
import { restSeconds } from '../lib/programs'
import { useDevice } from '../components/shell/device'
import { ProgramPhone } from '../components/program/phone/ProgramPhone'

/**
 * PROGRAM · the 12-week hypertrophy block and the trainer plan, a Body
 * training page of its own.
 *
 * It used to be one line inside Strength's "Program & progress" fold, which
 * meant a twelve-week commitment lived two clicks down a page whose job is
 * logging today's sets. A program you follow six days a week for three months
 * is a destination, the same argument that made Pickleball a tab.
 *
 * Desktop, round two redesign:
 * - HEADER · the workout ("Push, day 1"), the program and days left, and
 *   Start workout (was "Load into session").
 * - LEFT   · `ExerciseList`: the day as a numbered list, the current lift
 *   highlighted with Log set, a circle per set.
 * - RIGHT  · this block's days as tiles (the whole map behind "See all"), what
 *   the day works (body map behind a link), and the rest and cardio notes.
 *
 * WHICH PROGRAM is not chosen here on a desktop: the Body training row
 * (`shell/TrainRow`, Hypertrophy and Trainer) writes the sticky `program.pick`
 * that `useProgram` reads, and `useProgram` moves its cursor when it changes.
 * The phone has no training row, so `ProgramPhone` keeps its own switch.
 *
 * Gap for the shell: `viewChrome`'s title for this page is the static
 * "12-Week Hypertrophy Block", so with Trainer picked the header's title and
 * the status line under it name different programs. The status line is right.
 */
/** The programs this page offers; the pull-up one lives on Pull-ups. */
const PROGRAM_PAGE = ['hyper12', 'trainer'] as const

export function Program() {
  const { data, addWorkout } = useJournal()
  const s = useProgram(PROGRAM_PAGE)
  const [allDays, setAllDays] = useState(false)

  /**
   * The running rest, if any. Held here rather than inside the list so the
   * phone can dock it and the desktop can draw it at the top of the list.
   *
   * `id` only ever increments; it is the remount key, so ticking the same lift
   * again restarts the clock rather than leaving a finished one on screen.
   */
  const [rest, setRest] = useState<{ id: number; seconds: number; exercise: string } | null>(null)
  function startRest(exercise: string, qty: string) {
    const seconds = restSeconds(s.p, qty)
    // No prescription, no timer. `restSeconds` returns null unless the program
    // itself declares the rule and the quantity is a rep target.
    if (seconds === null) return
    setRest((r) => ({ id: (r?.id ?? 0) + 1, seconds, exercise }))
  }

  const phone = useDevice() === 'mobile'
  const restNode = rest && <RestTimer key={rest.id} seconds={rest.seconds} exercise={rest.exercise} onDismiss={() => setRest(null)} />

  /* WORKOUT MODE (8.4), both devices. Each set writes what this page writes:
     the set that finishes a lift ticks it (`toggleEx`, as Log set does), and
     Finish or Leave saves the session through `programSession`, the phone's
     Log path. So a day logged here is the day the page would have logged. */
  const [working, setWorking] = useState(false)
  /* A visit kept from before the app closed (`workout/resume.ts`): today's,
     on this day of the program, else nothing to offer. */
  const saved = readWorkout('program', todayISO(), s.cur.exercises.map((e) => e.name))
  const [resume, setResume] = useState<SavedWorkout | null>(null)
  const start = (again: SavedWorkout | null) => { setResume(again); setWorking(true) }
  const setsOf = (i: number) => Math.max(1, Number.parseInt(s.cur.exercises[i].sets, 10) || 1)
  function save(rpe: string, log: LoggedSet[]) {
    const ticked = log.map((l) => newSetRow({ exercise: s.cur.exercises[l.i].name, weight: l.weight, reps: l.reps, kind: 'working' }))
    const session = programSession(s, ticked, { unit: data.settings.weightUnit, settings: data.settings, date: todayISO(), rpe })
    if (session) {
      addWorkout(session.workout)
      s.logDay(session.results)
      notify.success(`${s.cur.focus} logged`, `${log.length} ${log.length === 1 ? 'set' : 'sets'}.`)
    }
    setWorking(false)
  }
  if (working && s.cur.exercises.length) {
    return (
      <WorkoutMode
        page="program"
        resume={resume}
        title={`${s.cur.focus}, day ${s.day}`}
        exercises={programPlan(s.cur, data, s.curDone)}
        unit={data.settings.weightUnit}
        settings={data.settings}
        onSet={(i, _set, count) => {
          if (count < setsOf(i) || s.curDone[i]) return false
          s.toggleEx(i)
          return true
        }}
        onUndo={(i, ticked) => { if (ticked && s.curDone[i]) s.toggleEx(i) }}
        onFinish={save}
        onExit={(log) => save('', log)}
      />
    )
  }

  /* A PHONE GETS ITS OWN PAGE (COD-461, COD-464): the program and the day as
     one bar, the day logged right here as set cards, no body map, no hand-off. */
  if (phone) return <ProgramPhone s={s} onCheck={startRest} rest={restNode} onStart={() => start(null)} onResume={saved ? () => start(saved) : undefined} />

  const left = s.totalDays - s.doneCount
  const status = `${s.cur.focus}, day ${s.day}. ${s.p.name}: ${s.stats.exercises} exercises, ${s.stats.sets} sets, ${left} training ${left === 1 ? 'day' : 'days'} left.`

  return (
    <>
      <PageHeaderSlot
        status={status}
        action={
          /* Workout mode, on this page (it used to hand the day's lifts to
             Strength's logger through a one-shot handoff, deleted 2026-12-22). */
          <div className="flex flex-wrap gap-2">
            {saved && <Button size="lg" onClick={() => start(saved)}>Resume workout</Button>}
            <Button size="lg" onClick={() => start(null)}>Start workout</Button>
          </div>
        }
      />
      <PageLayout
        tier={1180}
        zone2={
          <div className="flex flex-col gap-5">
            <Card
              hideInfo
              title={`${s.unit} ${s.week} of ${s.p.weeks.length}`}
              right={s.curWeek.label && <span className="text-body text-fg-2">{s.curWeek.label.replace(/^Phase \d+ · /, '')}</span>}
            >
              <WeekTiles s={s} />
              <button type="button" aria-expanded={allDays} onClick={() => setAllDays((o) => !o)}
                className="mt-3 inline-flex min-h-11 items-center gap-2 text-body font-semibold text-sec-text underline-offset-2 hover:underline">
                <Icon as={ListBullets} size="md" />
                {allDays ? 'Hide the full program' : `See all ${s.totalDays} days`}
              </button>
              {allDays && <div className="mt-3"><ProgramMap s={s} /></div>}
            </Card>
            <Card hideInfo title="What it works"><DayAnatomy day={s.cur} /></Card>
            {s.p.note && (
              <Card hideInfo title={s.p.restRule ? 'Rest and cardio' : 'Notes'}>
                <NoteRows notes={s.p.note} />
              </Card>
            )}
          </div>
        }
        zone3={<ExerciseList s={s} onSet={startRest} rest={restNode} />}
      />
    </>
  )
}

/** "12 reps or more: rest 30 seconds" as a row: the case left, the answer right. */
function NoteRows({ notes }: { notes: string[] }) {
  return (
    <ul className="divide-y divide-line">
      {notes.map((n) => {
        const at = n.indexOf(': ')
        return (
          <li key={n} className="flex flex-wrap justify-between gap-x-4 py-2.5 text-body">
            {at < 0 ? <span className="text-fg-1">{n}</span> : <>
              <span className="text-fg-1">{n.slice(0, at)}</span>
              <span className="text-fg-2">{n.slice(at + 2)}</span>
            </>}
          </li>
        )
      })}
    </ul>
  )
}
