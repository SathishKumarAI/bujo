import { useStickyState } from '../lib/useStickyState'
import { useGuideArrival } from '../lib/useGuideArrival'
import { openView } from '../lib/deepLink'
import { useNav } from '../components/shell/nav'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowCounterClockwise, Barbell, ListBullets } from '@/components/icons'
import { Icon } from '@/components/Icon'
import { useJournal } from '../store'
import { Card, Input, Segmented, Textarea } from '../components/ui'
import { Button } from '../components/ui/button'
import { StatefulButton } from '../components/ui/stateful'
import { ChipPick, Stepper, type ChipTone } from '../components/ui/quickpick'
import { ExerciseList, ProgramMap, WeekTiles, useProgram } from '../components/program'
import { VideoLink } from '../components/VideoLink'
import { useDevice } from '../components/shell/device'
import { PageHeaderSlot } from '../components/shell/PageHeaderSlot'
import { notify } from '../lib/notify'
import { PullupQuickLog } from '../components/pullups/QuickLog'
import { PullupProgramDay } from '../components/pullups/ProgramDay'
import { PullupTodayGuide } from '../components/pullups/TodayGuide'
import { logPullupDay } from '../components/pullups/logDay'
import { WorkoutMode } from '../components/workout/WorkoutMode'
import type { LoggedSet, WorkoutExercise } from '../components/workout/plan'
import { readWorkout, type SavedWorkout } from '../components/workout/resume'
import { plain } from '../lib/plain'
import { Cell, Cells } from '../components/ui/cells'
import { Sheet } from '../components/ui/sheet'
import { DayStrip } from '../components/ui/dayStrip'
import { buyingGuideUrl } from '../lib/video'
import {
  PageLayout, SummaryStrip, CalendarHeatmap, EmptyFrame, SectionRail,
  PanelGrid, PanelCard, DefList, Tag,
} from '../components/page'
import { onRaised } from '../lib/colors'
import { dayDiff, prettyDay, todayISO } from '../lib/date'
import type { Workout } from '../lib/types'
import {
  pullupAbility, ladder, pyramid, repScheme, setLines, repsOf, bestSet,
  PULLUP_ABILITY, PULLUP_WORKOUTS, PULLUP_PROGRESSIONS, PULLUP_FORM,
  PULLUP_PRINCIPLES, PULLUP_EQUIPMENT, PULLUP_METHODS, methodSteps, type PullupMethod,
} from '../lib/pullups'
import { ShowMore } from '../components/ShowMore'
import { useCappedList, type CappedList } from '../lib/useCappedList'

/**
 * PULL-UPS · the training manual, and the place a pull-up session is recorded.
 *
 * A Body tab, not a Fitness companion. The rule `shell/sections.ts` states is
 * "does the target hold anything the Fitness activity form does not", and this
 * holds the six-week program tracker, the ability calculator, the rep-scheme
 * builder and the whole guide — none of which a duration field can carry. It
 * was reachable only by selecting Pull-ups on the Fitness activity picker and
 * then finding a link, which is the same shape of hole Strength and Pickleball
 * were in.
 *
 * On the three-zone contract:
 * - ORIENT  · what to pull today, and what is left in the week.
 * - ACT     · the session recorder. One card, alone in the right-hand column.
 * - REVIEW  · one rail, eight panels, one at a time. See `Review`.
 *
 * The manual is reference and the contract says there is no zone 4, so it is
 * not a page of its own — this page *is* the manual, and a guide split from the
 * log it teaches you to fill in is a guide nobody opens. It shares the review
 * zone's rail with the history, the calendar and the program, because they are
 * peers in the sense that matters: you want one of them and you know which.
 *
 * Both rendering gates grade the panel the rail opens on, so a number quoted
 * for this page describes `history` and nothing else (COD-237). Drive the rail
 * per panel when you measure it.
 *
 * A session is stored as a plain `Workout` with `activity: 'pullups'` — the
 * scheme is written out one `Pull-up 1xN @ 0kg` line per set, so the existing
 * strength analytics, CSV export and search read it without knowing this page
 * exists. See `lib/pullups.ts` `setLines` for why one line per set.
 */
export function Pullups() {
  const { data, addWorkout, removeWorkout } = useJournal()
  const nav = useNav()
  const today = todayISO()

  const sessions = useMemo(
    () => data.workouts.filter((w) => w.activity === 'pullups').sort((a, b) => (a.date < b.date ? 1 : -1)),
    [data.workouts],
  )

  // Your max is the biggest set you have logged — a fact, not a field you have
  // to remember to update. The input below overrides it for "what if", and
  // deliberately does not persist: a typed number that outlived the session
  // would quietly outrank the real one.
  const logged = useMemo(() => bestSet(sessions), [sessions])
  const [maxInput, setMaxInput] = useState('')
  const max = maxInput === '' ? logged : Number(maxInput) || 0
  const ability = pullupAbility(max)

  const weekReps = sessions
    .filter((s) => { const d = dayDiff(s.date, today); return d >= 0 && d < 7 })
    .reduce((a, s) => a + repsOf(s.sets), 0)
  const last = sessions[0]

  /* Desktop: the program day, the in-place log and guides, the full map.
     Called before the phone's early return (hooks). The chapter is the same
     sticky key `Review` reads, so "History and calendar" can open it there. */
  const prog = useProgram('pullup-zero')
  const [logOpen, setLogOpen] = useState(false)
  // Open on arrival from Guides (`?guide=1`, `lib/guides.ts`).
  const [guides, setGuides] = useState(useGuideArrival('pullup-guides'))
  const [allDays, setAllDays] = useState(false)
  const [, setChapter] = useStickyState<string>('pullups.chapter', 'formats', PU_PANELS.map((c) => c.id))

  const totalReps = sessions.reduce((a, s) => a + repsOf(s.sets), 0)
  // Was `slice(0, 12)` with no affordance — row 13 was unreachable, and
  // nothing on screen said so (COD-303).
  const history = useCappedList(sessions)

  const heat = useMemo(
    () => sessions.map((s) => ({ date: s.date, value: repsOf(s.sets) })),
    [sessions],
  )
  const phone = useDevice() === 'mobile'
  const [free, setFree] = useState(false)
  const [sheet, setSheet] = useState<string | null>(null)
  const open = PU_PANELS.find((c) => c.id === sheet)

  /* THE DAY TO LOG, one for the page (COD-558): the program day, the free
     session and Repeat all write to it. On a phone the strip portals into the
     top bar, so it sits at PAGE level — the free session's sheet logs onto
     the bar's day rather than carrying a date chip of its own. On a desktop it
     heads the act column. The mark is that day's reps. */
  const [logDate, setLogDate] = useState(today)
  const strip = (
    <DayStrip value={logDate} onChange={setLogDate} today={today} label="Day to log"
      mark={(d) => {
        const n = sessions.filter((s) => s.date === d).reduce((a, s) => a + repsOf(s.sets), 0)
        return n ? <>{n}<span className="sr-only"> reps</span></> : null
      }} />
  )

  /* WORKOUT MODE (8.4) on the program day, both devices. Sets are one tap
     (the assessment takes its number), nothing is written until Finish or
     Leave, and both save through `logPullupDay`, the path the phone's Log
     day uses. Starting From Zero prescribes no rest, so the mode says so and
     offers a clock to start by hand instead of a countdown. */
  const [working, setWorking] = useState(false)
  const saved = readWorkout('pullups', today, prog.cur.exercises.map((e) => e.name))
  const [resume, setResume] = useState<SavedWorkout | null>(null)
  function startWorkout(again: SavedWorkout | null) {
    if (again) setLogDate((again.extra as { date: string }).date)
    setResume(again)
    setWorking(true)
  }
  const assessAt = prog.cur.exercises.findIndex((e) => /assessment/i.test(e.name))
  function saveDay(log: LoggedSet[]) {
    const counts = prog.cur.exercises.map((_, i) => log.filter((l) => l.i === i).length)
    // What you did: the assessment's number typed here, else what is stored.
    const did = (i: number) => (i === assessAt ? log.findLast((l) => l.i === i)?.reps : '') || (prog.actuals[prog.key(i)] ?? '')
    if (log.length) logPullupDay(prog, addWorkout, logDate, counts, did)
    setWorking(false)
  }
  if (working && prog.cur.exercises.length) {
    const plan: WorkoutExercise[] = prog.cur.exercises.map((e, i) => {
      const was = prog.actuals[prog.key(i)] ?? ''
      return {
        name: e.name, sets: Math.max(1, Number.parseInt(e.sets, 10) || 1), done: 0, aim: plain(e.qty), weight: '',
        reps: i === assessAt && /^\d+$/.test(was) ? was : '', input: i === assessAt ? 'reps' : 'none',
      }
    })
    const dayNo = prog.days.findIndex((d) => d.week === prog.week && d.day === prog.cur.day) + 1
    return (
      <WorkoutMode
        page="pullups"
        resume={resume}
        keep={{ date: logDate }}
        title={`${prog.cur.focus}, day ${dayNo}`}
        exercises={plan}
        unit={data.settings.weightUnit}
        settings={data.settings}
        noRest="Starting From Zero gives no rest time. Rest as long as you need."
        effort={false}
        onSet={() => undefined}
        onUndo={() => {}}
        onFinish={(_rpe, log) => saveDay(log)}
        onExit={saveDay}
      />
    )
  }
  const workoutButtons = (variant?: 'secondary') => (
    <>
      {saved && <Button variant={variant} size="lg" onClick={() => startWorkout(saved)}>Resume workout</Button>}
      <Button variant={variant} size="lg" onClick={() => startWorkout(null)}>Start workout</Button>
    </>
  )

  /* ON A PHONE THE PROGRAM IS THE PAGE (owner, 2026-10-30): Starting From
     Zero's day first (`PullupProgramDay`), a free session one row away in a
     sheet, then History & guide: one row per manual panel, each a sheet. No
     `PageLayout`, no StatBar, no act strip. */
  if (phone) {
    return (
      <div className="flex flex-col gap-6 pb-4">
        <h1 className="sr-only">Pull-ups</h1>
        {strip}
        <div className="flex flex-col gap-2 [&_button]:w-full">{workoutButtons('secondary')}</div>
        <PullupProgramDay date={logDate} />
        {/* A session outside the program — straight sets, a ladder, EMOM —
            is the second thing you log here, so it is one row away. */}
        <Cells title="Not on the program today?">
          <Cell icon={Barbell} tone="sky" title="Log a free session" subtitle="Straight, ladder, pyramid or EMOM" onPress={() => setFree(true)} />
        </Cells>
        <Sheet open={free} onOpenChange={setFree} title="Free session" description="Pull-ups outside the program">
          <LogSessionCard
            date={logDate} defaultTop={ability.trainingSet} onSave={addWorkout} last={last} onShut={() => setFree(false)}
            guide={{ group: ability.group, daily: ability.daily, weekly: `${ability.weeklyLow}–${ability.weeklyHigh}`, weekReps }}
          />
        </Sheet>
        {/* THE PLAN for today, open on the page: numbers, the four methods
            in plain steps, the form cues (owner, 2026-11-13). */}
        <PullupTodayGuide ability={ability} />
        {/* No chip rail on a phone (owner, 2026-11-13: "no more subparts"):
            the program is the page, and each part of the manual is one row
            that opens whole in a sheet. COD-585. */}
        <Cells title="History & reference">
          {/* Training set and Form are open above, so not rows here too. */}
          {PU_PANELS.filter((c) => !['program', 'ability', 'form'].includes(c.id)).map((c) => (
            <Cell key={c.id} title={c.label} subtitle={c.id === 'history' ? `${sessions.length} sessions, ${totalReps} reps` : c.blurb} opensSheet onPress={() => setSheet(c.id)} />
          ))}
        </Cells>
        {open && (
          <Sheet open onOpenChange={(o) => { if (!o) setSheet(null) }} title={open.label} description={open.blurb}>
            <div className="flex flex-col gap-3">
              <Chapter id={open.id} sessions={sessions} history={history} heat={heat} totalReps={totalReps}
                best={logged} max={max} maxInput={maxInput} onMax={setMaxInput} onRemove={removeWorkout} />
              {open.id === 'history' && <ShowMore list={history} />}
            </div>
          </Sheet>
        )}
      </div>
    )
  }

  /* DESKTOP, round two redesign: the program day is the page (`ExerciseList`,
     the same list as Program), the free-session log opens from the header,
     and "Open guides" goes to the Guides page with Pull-ups leading; the
     manual still opens in place under the page from a chapter there, from
     "History and calendar", or on any `?guide=1` arrival. */
  const status = `${prog.p.name.split(' — ')[0]}, week ${prog.week} of ${prog.p.weeks.length}. ${prog.cur.focus}, day ${prog.day}. Your training set is ${ability.trainingSet} ${ability.trainingSet === 1 ? 'rep' : 'reps'}.`
  function openGuides(id?: string) {
    if (id) setChapter(id)
    setGuides(true)
    requestAnimationFrame(() => document.getElementById('pullup-guides')?.scrollIntoView({ block: 'start' }))
  }
  function repeat() {
    if (!last) return
    addWorkout(repeatOf(last, logDate))
    notify.success(`Repeated ${repsOf(last.sets)} reps`, prettyDay(logDate))
  }

  return (
    <>
      <PageHeaderSlot
        status={status}
        action={
          <div className="flex flex-wrap gap-2">
            {workoutButtons()}
            <Button onClick={() => setLogOpen(true)} aria-expanded={logOpen}>Log a session</Button>
          </div>
        }
      />
      <PageLayout
        tier={1180}
        zone2={
          <div className="flex flex-col gap-5">
            {logOpen && (
              /* Every control in the log card at the 44px floor: its chips and
                 segments come from shared primitives that draw 28 to 31px. */
              <div className="[&_button]:min-h-11 [&_button]:min-w-11 [&_input]:min-h-11">
                {/* The act column stacks its cards flush; the strip is not a
                    card, so it gets 12px before the one below it. */}
                <div className="pb-3">{strip}</div>
                <LogSessionCard date={logDate} defaultTop={ability.trainingSet} onSave={addWorkout} last={last} onShut={() => setLogOpen(false)} />
              </div>
            )}
            <Card hideInfo title={`Week ${prog.week} of ${prog.p.weeks.length}`} right={<span className="text-body text-fg-2">{prog.curWeek.days.length} days a week</span>}>
              <WeekTiles s={prog} />
              <button type="button" aria-expanded={allDays} onClick={() => setAllDays((o) => !o)}
                className="mt-3 inline-flex min-h-11 items-center gap-2 text-body font-semibold text-sec-text underline-offset-2 hover:underline">
                <Icon as={ListBullets} size="md" />
                {allDays ? 'Hide the full program' : `See all ${prog.totalDays} days`}
              </button>
              {allDays && <div className="mt-3"><ProgramMap s={prog} /></div>}
            </Card>
            {!logOpen && (
              <Card hideInfo title="Last session" right={last && <span className="text-body text-fg-2">{prettyDay(last.date)}</span>}>
                <div className="flex flex-wrap gap-x-8 gap-y-2">
                  {last && <p><span className="num block text-title font-bold text-fg-1">{repsOf(last.sets)}</span><span className="text-body text-fg-2">reps</span></p>}
                  <p><span className="num block text-title font-bold text-fg-1">{weekReps}</span><span className="text-body text-fg-2">this week, goal {ability.weeklyLow} to {ability.weeklyHigh}</span></p>
                </div>
                {last
                  ? <Button size="lg" className="mt-4 w-full" onClick={repeat}>Repeat</Button>
                  : <p className="mt-3 text-body text-fg-2">Your first session shows here. Log one from the header.</p>}
                <button type="button" onClick={() => openGuides('history')} className="mt-2 min-h-11 text-body font-semibold text-sec-text underline-offset-2 hover:underline">
                  History and calendar
                </button>
              </Card>
            )}
            <Card hideInfo title="Guides">
              <p className="text-body text-fg-2">Formats, your training set, form, progressions, principles and equipment.</p>
              {/* Guides, with Pull-ups leading and its chapters listed; a
                  chapter opens back here, in place (`?guide=1`). Opening all
                  fourteen formats in place grew the page to 2,473 px. */}
              {guides
                ? <button type="button" onClick={() => setGuides(false)}
                    className="mt-2 min-h-11 text-body font-semibold text-sec-text underline-offset-2 hover:underline">Close guides</button>
                : <button type="button" onClick={() => openView(nav, 'guides', { topic: 'pullups' })}
                    className="mt-2 min-h-11 text-body font-semibold text-sec-text underline-offset-2 hover:underline">Open guides</button>}
            </Card>
          </div>
        }
        zone3={<ExerciseList s={prog} />}
      />
      {guides && (
        <section id="pullup-guides" aria-label="Pull-up guides" className="shell-fluid mx-auto mt-6 w-full scroll-mt-24 rounded-card bg-card p-6 [&_button]:min-h-11">
          <Review
            sessions={sessions}
            history={history}
            heat={heat}
            totalReps={totalReps}
            best={logged}
            max={max}
            maxInput={maxInput}
            onMax={setMaxInput}
            onRemove={removeWorkout}
          />
        </section>
      )}
    </>
  )
}

/** The previous session again, on `date`: the most common log, as one tap. */
function repeatOf(last: Workout, date: string) {
  return { date, activity: 'pullups' as const, durationMin: last.durationMin, rpe: last.rpe, sets: last.sets ?? [], notes: '' }
}

/**
 * The `formats` panel · fourteen session structures, laid out rather than
 * listed.
 *
 * It was fourteen `<li>`s of four grey paragraphs each — name, a
 * `'High volume · moderate intensity · 10–20 min'` string, the execution line,
 * and an `RX: … · Scale: …` run-on — which is the longest panel on the page at
 * **1.91 desktop screens and 3.68 on a phone** and the hardest to use, because
 * choosing a format means comparing three ratings across fourteen items and
 * every one of them read as the same paragraph.
 *
 * Same facts, given a shape:
 *
 * - **The duration sits beside the name**, right-aligned, because "how long
 *   have I got" is the first question asked of this list and it was the third
 *   clause of a sentence.
 * - **Volume and intensity are tags**, so the eye can run down one column and
 *   compare them. They are `PullupWorkout` fields now, not a string this view
 *   splits — see the interface for why.
 * - **RX and Scale are a labelled pair**, one per line, rather than a sentence
 *   with two colons in it. `RX` is the prescription and `Scale` is the way in;
 *   on a card that someone reads *because* they cannot yet do the prescribed
 *   version, those two lines are the point.
 *
 * Two columns, on a **container** query, and that is load-bearing. The review
 * column is 678px while the window is 1440, so `CardGrid`'s viewport `md:` and
 * `2xl:` steps would give three columns of 210px inside it; `MasonryGrid`
 * breaks at `@3xl` (768px) and would silently do nothing at all. `@lg` is
 * 512px, which this column clears and a phone does not. Both failures are
 * written up in CLAUDE.md, from either side.
 */
/**
 * Solo first, otherwise the authored order.
 *
 * `sort` is stable in every engine this ships to, so the eleven solo formats keep
 * the order `lib/pullups.ts` lists them in and the three partner ones fall to
 * the end in theirs. Sorting here rather than in the data module because the
 * data's order is editorial — Ladders and Pyramids lead because they are what
 * the guide teaches first — and this is one panel's view of it.
 */
const SOLO_FIRST = [...PULLUP_WORKOUTS].sort(
  (a, b) => Number(a.needs === 'partner') - Number(b.needs === 'partner'))

function Formats() {
  return (
    <PanelGrid>
      {SOLO_FIRST.map((w) => (
        <PanelCard key={w.name} title={w.name} right={<span className="num text-label text-fg-2">{w.minutes}</span>}>
          <div className="mb-2 flex flex-wrap gap-1">
            <Tag>{w.volume} volume</Tag>
            <Tag>{w.intensity} intensity</Tag>
            {/* Only the ones that need someone else are tagged. Tagging all
                fourteen would put a label on every card and distinguish
                nothing, which is the point of the sort doing half the work. */}
            {w.needs === 'partner' && <Tag>Needs a partner</Tag>}
          </div>
          <p className="text-label text-fg-2">{w.how}</p>
          <DefList rows={[['RX', w.rx], ['Scale', w.scale]]} />
        </PanelCard>
      ))}
    </PanelGrid>
  )
}

/**
 * The ability panel's calculator · max strict pull-ups → set, schemes, volume.
 *
 * It was a zone-2 card sitting above the log form, and it is not an act: you
 * read it, and what you do with it is type a different number to see what the
 * table would say. It also stated the same five rows the `PULLUP_ABILITY` table
 * two inches below it states for every group, so the page said "training set 3"
 * three times — once in zone 1, once here, once in the table.
 *
 * Now it is the head of the `ability` panel, directly above that table, which
 * is the one place where "your row" and "every row" belong together. Zone 2 is
 * the log form alone, and the act column is the narrow right-hand one
 * (`layout.css` places `.zone-act` at `grid-column: 2`), so the 722px review
 * column is where the table had room to begin with.
 */
function TrainingSetCalc({
  max, maxInput, onMax, logged,
}: {
  max: number
  maxInput: string
  onMax: (v: string) => void
  logged: number
}) {
  const a = pullupAbility(max)
  const set = a.trainingSet
  return (
    <div className="mb-4 rounded-card border border-line bg-ink-1 p-3">
      <label className="mb-3 flex items-center justify-between gap-3 text-body text-fg-1">
        Max strict pull-ups
        <Input
          type="number"
          min={0}
          inputMode="numeric"
          value={maxInput}
          placeholder={String(logged)}
          onChange={(e) => onMax(e.target.value)}
          className="num w-20 py-1 text-right"
        />
      </label>
      <div className="space-y-2 text-body">
        <Row label="Training set"><span style={{ color: onRaised('sec') }}>{set} rep{set === 1 ? '' : 's'}/set</span></Row>
        <Row label="Ladder"><span className="num text-fg-1">{ladder(set).join(', ')}</span></Row>
        <Row label="Pyramid"><span className="num text-fg-1">{pyramid(set).join(', ')}</span></Row>
        {/* Daily only. The weekly target is a zone-1 fact, and printing it
            twice on one screen is how a page comes to have nothing quiet on
            it. The ability-ladder panel carries both for every group. */}
        <Row label="Daily volume" divide><span className="text-fg-1">{a.daily}</span></Row>
      </div>
      {logged === 0 && maxInput === '' && (
        <p className="mt-3 text-label text-fg-2">
          Nothing logged yet, so this reads as a beginner. Type your max above, or log a set and it takes the number from your history.
        </p>
      )}
    </div>
  )
}

function Row({ label, children, divide = false }: { label: string; children: React.ReactNode; divide?: boolean }) {
  return (
    <div className={`flex justify-between gap-3 ${divide ? 'border-t border-line pt-2' : ''}`}>
      <span className="text-fg-2">{label}</span>
      {children}
    </div>
  )
}

/**
 * rpe is jargon. These are the words people actually use for the same scale,
 * and the colour is the scale rather than decoration — green through to red,
 * in the one row on the page whose options are ordered by severity.
 *
 * `Med`, not `Moderate`: the row shares the 424px act column with Duration, so
 * each has about 204px, and `Moderate` alone is 76px of it. The full word is
 * the chip's `aria-label` and the first word of its tooltip, so nothing is
 * lost to a screen reader or to a hover — only to the 8px of pill padding that
 * was costing the row a second line.
 */
const EFFORT: { value: number; label: string; name: string; hint: string; tone: ChipTone }[] = [
  { value: 6, label: 'Easy', name: 'Easy', tone: 'green', hint: 'Easy · RPE 6 — could have done many more' },
  { value: 7.5, label: 'Med', name: 'Moderate', tone: 'yellow', hint: 'Moderate · RPE 7.5 — three or four left in the tank' },
  { value: 9, label: 'Hard', name: 'Hard', tone: 'peach', hint: 'Hard · RPE 9 — one more, maybe' },
  { value: 10, label: 'Max', name: 'Max', tone: 'red', hint: 'Max · RPE 10 — nothing left' },
]

/**
 * LOG A SESSION · one tap for the usual case, typing only when it differs.
 *
 * It was seven controls, four of them empty number boxes — top set, rounds,
 * duration, effort — so the most common session in the app ("the same as last
 * time") cost four numeric keyboards on a phone. The values are not arbitrary:
 * rounds are 2–5, effort is a four-point scale, a session is 10–30 minutes.
 * A free-text box for a value with four likely answers is the most expensive
 * control on the page, and it was the default for all of them.
 *
 * What changed, in order of how much time it saves:
 *
 * 1. **Repeat last** — one tap writes the previous session on the day to log.
 *    The thing people do most often had no path at all.
 * 2. **The top set is a stepper**, pre-filled with the recommendation, so the
 *    default case is *zero* interactions rather than "type the number already
 *    printed above you in grey".
 * 3. **Effort is words.** "rpe" is jargon, and an unlabelled 1–10 box is a
 *    question most people skip — which is why it was almost always empty.
 * 4. **Rounds and duration are chips** with a typed escape hatch.
 * 5. **The date is the page's `DayStrip`** (COD-558) — it was Today /
 *    Yesterday chips with a picker behind them, a second calendar beside it.
 *
 * The rep-scheme readout was already here and was the quietest thing on the
 * card. It is the only element that tells you a ladder to 4 and a straight 4×4
 * are different sessions, so it is now the loudest.
 */
/**
 * A labelled rule between groups of a form.
 *
 * Grouping by HEADING rather than by box, deliberately: the act column's two
 * chip rows come to **378px inside a 384px card**, measured, so a
 * `rounded-card … p-3` wrapper around them would spend 26px it does not have
 * and wrap both rows — the shape that reads as a broken control. A rule costs
 * no width at all.
 */
function FormRule({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 pt-1">
      <span className="text-label text-fg-2">{children}</span>
      <span className="h-px flex-1 bg-line" />
    </div>
  )
}

function LogSessionCard({
  date, defaultTop, onSave, last, onShut, guide,
}: {
  /** The day the session is logged on — the page's `DayStrip` picks it. */
  date: string
  defaultTop: number
  /** Phone only: what the ability table says to do this day and week. */
  guide?: { group: string; daily: string; weekly: string; weekReps: number }
  /** Fold the act column to its rail. The VIEW owns it — shut, the page grid
   *  gives the act's width to the review, and a card cannot collapse a column
   *  it does not own. */
  onShut: () => void
  onSave: (w: Parameters<ReturnType<typeof useJournal>['addWorkout']>[0]) => void
  /** The previous session, for Repeat last. Absent on a fresh journal. */
  last?: Workout
}) {
  const [method, setMethod] = useState<PullupMethod>('straight')
  const [top, setTop] = useState<number | undefined>(undefined)
  const [rounds, setRounds] = useState<number | undefined>(3)
  const [duration, setDuration] = useState<number | undefined>(undefined)
  const [rpe, setRpe] = useState<number | undefined>(undefined)
  const [notes, setNotes] = useState('')
  const [justLogged, setJustLogged] = useState<string | null>(null)
  // A phone draws the same draft as Pickleball's quick log (`PullupQuickLog`).
  const phone = useDevice() === 'mobile'

  const topN = top ?? defaultTop
  const flash = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(flash.current), [])
  const reps = repScheme(method, topN, rounds ?? 0)
  const total = reps.reduce((a, r) => a + r, 0)

  function done(msg: string) {
    setJustLogged(msg)
    // Held and cleared, same as SmartInput's blur timer (COD-269). An unheld
    // 2600ms timer calling setState outlives the view if you log a set and
    // navigate away inside those 2.6 seconds — invisible in the app, because
    // React 18 swallows the update, but in a test it fires after the
    // environment is torn down and fails the whole run as an unhandled
    // `window is not defined` with every test passing.
    clearTimeout(flash.current)
    flash.current = setTimeout(() => setJustLogged(null), 2600)
  }

  /** `sets` defaults to the whole plan; the phone passes the rounds you ticked. */
  function save(sets: number[] = reps) {
    if (sets.length === 0) return false
    onSave({
      date,
      activity: 'pullups',
      durationMin: duration,
      rpe,
      sets: setLines(sets),
      notes: notes.trim(),
    })
    // Reset what describes THIS session; keep method and rounds, which are how
    // you train rather than what you did once.
    setTop(undefined)
    setDuration(undefined)
    setRpe(undefined)
    setNotes('')
    done(`${sets.reduce((a, n) => a + n, 0)} reps in ${sets.length} sets`)
  }

  /** The previous session again, on the day to log. The most common log, as one tap. */
  function repeatLast() {
    if (!last) return
    onSave(repeatOf(last, date))
    done(`Repeated ${repsOf(last.sets)} reps`)
  }

  if (phone && guide) {
    return (
      <PullupQuickLog
        method={method} setMethod={setMethod}
        top={topN} defaultTop={defaultTop} setTop={setTop} rounds={rounds} setRounds={setRounds}
        duration={duration} setDuration={setDuration} rpe={rpe} setRpe={setRpe}
        notes={notes} setNotes={setNotes} effort={EFFORT} guide={guide}
        last={last ? { reps: repsOf(last.sets), date: last.date } : undefined} onRepeat={repeatLast} onLog={save}
        justLogged={justLogged}
      />
    )
  }

  return (
    <Card
      hideInfo
      /* Opened from the header's "Log a session" (round two redesign), so it
         closes the same way: a link, not the old act-column fold. */
      right={<button type="button" onClick={onShut} className="min-h-11 px-1 text-body font-semibold text-sec-text underline-offset-2 hover:underline">Close</button>}
      title="Log a pull-up session"
      subtitle="Steps for each method are in the guides, under Training set"
    >
      <div className="space-y-4">
        {/* The previous session, as a card rather than a button with a grey
            sentence trailing off it. Same treatment the review panels use, so
            the one-tap repeat reads as a thing you have rather than a stray
            control. Nothing below this line changes width: the act column's
            geometry is measured in the comments further down and a wrapper
            around those rows would spend the 6px of margin they have. */}
        {last && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-card border border-line bg-ink-1 p-3">
            <span className="min-w-0">
              <span className="block text-body font-medium text-fg-1">{repsOf(last.sets)} reps</span>
              <span className="block text-label text-fg-2">{prettyDay(last.date)} · your last session</span>
            </span>
            <Button variant="secondary" onClick={repeatLast} className="group/rep inline-flex shrink-0 items-center gap-2">
              <Icon as={ArrowCounterClockwise} size="sm" />
              Repeat
            </Button>
          </div>
        )}

        <FormRule>What you did</FormRule>

        <div>
          <span className="mb-2 block text-body text-fg-1" id="pullup-method">Method</span>
          <div aria-labelledby="pullup-method">
            <Segmented
              value={method}
              onChange={setMethod}
              options={PULLUP_METHODS.map((m) => ({ value: m.value, label: m.label }))}
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Stepper
            label="Top set"
            value={top}
            onChange={setTop}
            min={1}
            max={50}
            suffix="reps"
            placeholder={String(defaultTop)}
            hint={top === undefined ? `Using your training set, ${defaultTop}` : undefined}
          />
          <ChipPick
            dense
            label={method === 'emom' ? 'Minutes' : 'Rounds'}
            value={rounds ?? null}
            onChange={setRounds}
            // The comment here used to say "five chips plus the escape hatch is
            // exactly one row". Measured on the built bundle at 1440 it is
            // **218px of controls in a 184px half** — four chips at the default
            // `px-3`, a `w-14` input and four 6px gaps — so it had been wrapping
            // the input onto its own line, which is the shape this file calls
            // "a broken control rather than an overflow" two comments down.
            //
            // `dense` plus the `w-10` escape input that Duration already uses:
            // **176px in 184px**, one row, 8px of margin. A comment and the code
            // disagreeing is worth more than either on its own — this one was
            // measured when the card was wider.
            options={[2, 3, 4, 5].map((n) => ({ value: n, label: String(n) }))}
            after={
              <input
                type="number"
                min={1}
                max={60}
                inputMode="numeric"
                aria-label={method === 'emom' ? 'Minutes, another number' : 'Rounds, another number'}
                value={rounds !== undefined && rounds > 5 ? rounds : ''}
                placeholder="…"
                onChange={(e) => setRounds(e.target.value === '' ? undefined : Number(e.target.value))}
                className="w-10 rounded-pill border border-line-strong bg-ink-2 px-2 py-1 text-center text-label tabular-nums text-fg-1 placeholder:text-fg-3"
              />
            }
          />
        </div>

        {/* The scheme, spelled out. A ladder to 4 and a straight 4×4 both read
            as "4" in the form and are different sessions; showing the reps is
            what makes the difference visible before it is stored. It used to be
            grey 11px under the inputs — the one element that answers "what am I
            about to save", set as the quietest thing on the card. */}
        <output
          aria-live="polite"
          className="block rounded-card border border-brand/30 bg-brand-wash/40 px-3 py-3 text-center transition-colors duration-(--dur-ui)"
        >
          {reps.length === 0 ? (
            <span className="text-body text-fg-2">Pick a top set and rounds to see the scheme.</span>
          ) : (
            <>
              <span className="num block text-heading font-medium text-fg-1">{reps.join(', ')}</span>
              {/* The method, named on the thing it produced. A ladder to 4 and
                  a straight 4×4 are different sessions that both read as "4"
                  in the form, and the scheme alone does not say which rule
                  drew it. */}
              <span className="mt-1 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-label text-fg-2">
                <span className="rounded-pill bg-ink-2 px-2 py-1 capitalize">{method}</span>
                <span>{total} reps in {reps.length} set{reps.length === 1 ? '' : 's'}</span>
              </span>
            </>
          )}
        </output>

        {/*
          Effort and Duration, side by side, one line each.

          NOT the `sm:grid-cols-2` the pair above uses. The act column is the
          narrow one — 416px at a 1440 viewport — so equal halves are 184px,
          and measured there the effort row is 216px and the duration row
          207px: both wrapped to two lines, which is the shape that reads as a
          broken control rather than an overflow. `flex` lets each take its own
          width instead. The card's inner width at a 1440 viewport is **384px**
          — not the column's 416 — and the two rows plus the gap come to
          **378px** of it, one line each; on a 324px phone column they stack to
          a line apiece rather than four separate rows. The margin is 6px, so
          a fifth duration preset or a longer effort word costs a second line.

          That is also why Duration offers 10/20/30 and not 10/15/20/30 — the
          fourth chip is the 20px that did not fit, and 15 is a keystroke away
          in the escape input beside it.

          `1fr auto`, not `flex`: under flex both fieldsets take an `auto`
          basis and the longer hint under Effort claimed the width, leaving its
          own chip row 209px for 211px of chips. The duration column is the
          `auto` track because it is the fixed one — three chips and an escape
          input — and Effort takes what is left.
        */}
        <FormRule>How it went · optional</FormRule>

        <div className="grid grid-cols-1 items-start gap-2 sm:grid-cols-[1fr_auto]">
          <ChipPick
            dense
            label="Effort"
            value={rpe ?? null}
            onChange={setRpe}
            options={EFFORT.map((e) => ({ value: e.value, label: e.label, name: e.name, hint: e.hint, tone: e.tone }))}
            hint="Optional · the last set"
          />

          {/* `min` in the legend, so the chips can be bare numbers. Four `15m`
              chips plus the escape input do not fit 204px; four `15`s do. */}
          <ChipPick
            dense
            // `shrink-0`: a flex item with a wrapping row inside it will give
            // up width before the row wraps, and the row wrapping is the thing
            // being prevented.
            className="shrink-0"
            label="Duration · min"
            value={duration ?? null}
            onChange={setDuration}
            options={[10, 20, 30].map((n) => ({ value: n, label: String(n), name: `${n} minutes` }))}
            hint="Optional."
            after={
              <input
                type="number"
                min={1}
                max={300}
                inputMode="numeric"
                aria-label="Duration in minutes, another number"
                value={duration !== undefined && ![10, 20, 30].includes(duration) ? duration : ''}
                placeholder="…"
                onChange={(e) => setDuration(e.target.value === '' ? undefined : Number(e.target.value))}
                className="w-10 rounded-pill border border-line-strong bg-ink-2 px-2 py-1 text-center text-label tabular-nums text-fg-1 placeholder:text-fg-3"
              />
            }
          />
        </div>

        <label className="block text-body text-fg-1">
          Notes
          <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Grip, how the last set felt…" className="mt-1" />
        </label>

        <StatefulButton size="lg" onClick={() => save()} disabled={reps.length === 0} className="press-3d w-full">Log session</StatefulButton>
        {/* What pressing it writes, before it is pressed. The card already had
            a confirmation AFTER the fact (`justLogged`) and nothing before —
            and the home logger's equivalent line is the thing that makes a
            form feel answered rather than submitted. */}
        {reps.length > 0 && (
          <p className="-mt-2 text-center text-label" style={{ color: onRaised('green') }}>
            {total} reps in {reps.length} set{reps.length === 1 ? '' : 's'} will be written to your journal
          </p>
        )}

        {/* Says what was written, where the button is — the receipt bar lives at
            the other end of the screen, and a form that empties itself with no
            word is indistinguishable from one that lost your input. */}
        <p aria-live="polite" className={`text-center text-label transition-opacity duration-(--dur-ui) ${justLogged ? 'opacity-100' : 'opacity-0'}`} style={{ color: onRaised('green') }}>
          {justLogged ? `Logged · ${justLogged}` : ' '}
        </p>
      </div>
    </Card>
  )
}
/**
 * Zone 3 · the whole review zone as one rail, eight panels, one at a time.
 *
 * ── Why the history and the calendar moved in here ─────────────────────────
 *
 * The rail already held the six manual chapters, and above it sat three more
 * peer sections stacked: the program tracker, the history list and an
 * "Analytics" section holding the summary strip and the heatmap. Measured as
 * shipped, at `?demo=1`: **1885px / 2.09 desktop screens and 3490px / 4.14 on
 * a phone**, of which the review zone was `859 + 47 + 375 + 385` — four
 * headings, and the rail's own table of contents was the last of them.
 *
 * That is the page the rail was introduced to fix, re-grown one section at a
 * time outside it. A rail is a table of contents for *peers*, and a session
 * list, a heatmap and a chapter about grip are peers in exactly the sense that
 * matters here: you want one of them, you know which, and you do not want to
 * scroll past the other seven to reach it. So there is now one navigation in
 * the review zone and nothing stacked beside it.
 *
 * The default panel is the program's current day — see `PU_PANELS` for the
 * whole ordering argument. The act column is always there on the right, so
 * logging never depends on which panel is open.
 *
 * ── A bar, not a side rail ────────────────────────────────────────────────
 *
 * `railAt="never"`, so the eight panels are a chip row across the top of the
 * panel at every width — the same control a phone already got, kept on the
 * desktop. A side rail spends the gutter and shows every group at once, which
 * is worth 192px plus a 32px gap when the groups are twenty-four analytics
 * cards; for eight it reads as a second sidebar beside the app's own, and it
 * takes the width from a column that has a calendar and a 14-row table in it.
 *
 * Worth knowing what was tried first, because the default is a trap here:
 * `SectionRail` defaults to `@4xl` (896px) and **zone 3 at the 1180 tier is
 * 722px**, so a rail placed there can never reach its own breakpoint and ships
 * its phone strip on a desktop by accident. `2xl` makes the side rail actually
 * appear — measured at 192px, vertical, with the panel at 678px — and that is
 * the version this replaces.
 *
 * No "All" row: the panels do not overlap, and all eight at once is the page
 * this replaces.
 */
/**
 * Ordered for someone about to train, not for someone reading about training.
 *
 * The first order here was History, Program, Form, Principles, Training set,
 * Formats, Progressions, Equipment — which is roughly the order the sections
 * happened to be written in, and it opens the page on what you have already
 * done. The bar is read left to right and the leftmost row is the default, so
 * that order decides whether arriving means *doing something* or *reading
 * about it*.
 *
 * Doing first, in the order the questions actually arrive:
 *
 * 1. **Formats** — the menu, for a session off-program.
 * 2. **Training set** — the numbers for whichever you picked.
 * 3. **Form** — the cues, which are read *while* doing it.
 *
 * Then the record, then the reference:
 *
 * 4. **History** · 5. **Progressions** · 6. **Principles** · 7. **Equipment**
 *
 * The program's day was row 1 ("Today") until the round two redesign made it
 * the page itself; this rail is now the Guides, behind "Open guides".
 *
 * Progressions sits with the reference rather than with the acts even though
 * it is a set of exercises, because it is the answer to "I cannot do one yet"
 * — a question you ask once and then work from for weeks.
 */
const PU_PANELS = [
  // No 'program' row since the round two redesign: the program day IS the
  // page on both a phone (`PullupProgramDay`) and a desktop (`ExerciseList`).
  { id: 'formats', label: 'Formats', blurb: `${PULLUP_WORKOUTS.length} session structures, solo first` },
  { id: 'ability', label: 'Training set', blurb: 'Your set, the methods and your volume' },
  { id: 'form', label: 'Form', blurb: 'Set-up & execution' },
  { id: 'history', label: 'History', blurb: 'Sessions, volume and the calendar' },
  { id: 'progressions', label: 'Progressions', blurb: 'Building toward a first strict rep' },
  { id: 'principles', label: 'Principles', blurb: 'How the program is meant to be run' },
  { id: 'equipment', label: 'Equipment', blurb: 'Bar heights and what is worth buying' },
] as const

type ChapterProps = {
  sessions: Workout[]
  history: CappedList<Workout>
  heat: { date: string; value: number }[]
  totalReps: number
  best: number
  max: number
  maxInput: string
  onMax: (v: string) => void
  onRemove: (id: string) => void
}

function Review(rest: ChapterProps) {
  const { history } = rest
  const [stored, setChapter] = useStickyState<string>(
    'pullups.chapter', 'formats', PU_PANELS.map((c) => c.id),
  )
  const panels = PU_PANELS
  const current = panels.find((c) => c.id === stored) ?? panels[0]
  const chapter = current.id

  return (
    <section>
      {/* Container on the outer div, grid on the inner: an element cannot
          query itself. Phone column spelled out, or the chip row's
          min-content sizes the only implicit track and the page scrolls
          sideways. Both in docs/design/PAGE-SHAPE.md. */}
      <div className="@container/page">
      {/* One column: the bar is a row of the grid, not a column of it. */}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-y-3">
        <SectionRail
          label="Pull-up sections"
          railAt="never"
          groups={panels.map((c) => ({ id: c.id, label: c.label }))}
          value={chapter}
          onChange={(id: string | null) => setChapter(id ?? panels[0].id)}
        />
        <div className="min-w-0">
          <div className="mb-3 flex flex-wrap items-baseline gap-x-3 border-b border-line pb-2">
            <h2 className="text-heading font-medium text-fg-1">{current.label}</h2>
            <p className="text-label text-fg-2">{current.blurb}</p>
            {chapter === 'history' && <span className="ml-auto"><ShowMore list={history} /></span>}
          </div>
          <Chapter id={chapter} {...rest} />
        </div>
      </div>
      </div>
    </section>
  )
}

/** One review panel's body — a rail panel on a desktop, a sheet on a phone. */
function Chapter({
  id: chapter, sessions, history, heat, totalReps, best, max, maxInput, onMax, onRemove,
}: ChapterProps & { id: string }) {
  const phone = useDevice() === 'mobile'
  const [openId, setOpenId] = useState<string | null>(null)
  return (<>
          {chapter === 'history' && (<>
        {/* A phone reads the sessions, not a calendar (owner, 2026-11-13: no
            week or month on a phone) — Home workout's History does the same. */}
        {!phone && <>
        <SummaryStrip items={[
    { label: 'Sessions', value: sessions.length, empty: sessions.length === 0 },
    { label: 'Total reps', value: totalReps, empty: sessions.length === 0 },
    { label: 'Best set', value: best, empty: best === 0 },
        ]} />
        {/* Same stranded grid as Fitness — measured at 188px in a 708px
      column — and the same fix. See `DayGrid`'s `fluid`. */}
        <div className="mt-3">
    <CalendarHeatmap ranges storageKey="pullups" fluid data={heat} unit="reps" label="Pull-up reps per day" />
        </div>
        </>}
        {sessions.length === 0 ? (
    <div className="mt-3"><EmptyFrame>Log a session and it appears here, newest first.</EmptyFrame></div>
        ) : (
    <ul className="mt-3">
      {history.shown.map((w) => (
        <li key={w.id} className="border-b border-line last:border-b-0">
          {/* Tap a session to open it; Delete is inside (round two redesign:
              no bare × per row). The store's delete offers Undo. */}
          <button type="button" aria-expanded={openId === w.id} onClick={() => setOpenId(openId === w.id ? null : w.id)}
            className="flex min-h-11 w-full items-center justify-between gap-2 py-2 text-left">
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="flex min-w-0 items-baseline gap-2">
                <span className="truncate font-medium text-fg-1">{w.notes.split('\n')[0] || 'Pull-ups'}</span>
                <span className="shrink-0 text-label text-fg-2">{prettyDay(w.date)}</span>
              </span>
              {/* A program day's lines: what you did, timer results included. */}
              {w.notes.split('\n').slice(1).filter(Boolean).map((l) => <span key={l} className="text-label text-fg-2">{l}</span>)}
            </span>
            <span className="num flex shrink-0 items-center gap-2 text-label text-fg-2">
              <span>{repsOf(w.sets)} reps</span>
              {w.durationMin != null && <span>{w.durationMin} min</span>}
            </span>
          </button>
          {openId === w.id && (
            <Button variant="danger" size="lg" className="mb-2" aria-label={`Delete session, pull-ups on ${prettyDay(w.date)}`}
              onClick={() => { setOpenId(null); onRemove(w.id) }}>
              Delete session
            </Button>
          )}
        </li>
      ))}
    </ul>
        )}
    </>)}
    {chapter === 'form' && (
      <PanelGrid>
        {PULLUP_FORM.map((f, i) => (
          <PanelCard key={f.phase} title={f.phase} right={<span className="num text-label text-fg-2">{i + 1}</span>}>
            <ul className="space-y-1 text-label text-fg-2">
              {f.cues.map((c) => <li key={c} className="pl-3 -indent-3">· {c}</li>)}
            </ul>
          </PanelCard>
        ))}
      </PanelGrid>
    )}
    {chapter === 'principles' && (
      <PanelGrid>
        {PULLUP_PRINCIPLES.map((p) => (
          /* The per-principle accent stays, and moves from a run-on
             `<strong>Name:</strong> body` to the card's title — same
             colour, same meaning, and the body is no longer a sentence
             that starts with a colon. */
          <PanelCard key={p.name} title={p.name} titleColor={onRaised(p.color)}>
            <p className="text-label text-fg-2">{p.body}</p>
          </PanelCard>
        ))}
      </PanelGrid>
    )}
    {chapter === 'ability' && (<>
        <TrainingSetCalc max={max} maxInput={maxInput} onMax={onMax} logged={best} />
        <table className="w-full text-left text-label">
    <caption className="sr-only">Ability group by max strict pull-ups, with the training set and daily and weekly volume targets for each.</caption>
    <thead>
      <tr className="text-fg-2">
        <th scope="col" className="py-1 pr-2 font-normal">Group</th>
        <th scope="col" className="py-1 pr-2 font-normal">Max</th>
        <th scope="col" className="py-1 pr-2 font-normal">Set</th>
        <th scope="col" className="py-1 pr-2 font-normal">Daily</th>
        <th scope="col" className="py-1 font-normal">Weekly</th>
      </tr>
    </thead>
    <tbody>
      {PULLUP_ABILITY.map((a) => (
        <tr key={a.group} className="border-t border-line">
          <th scope="row" className="py-1 pr-2 text-left font-normal text-fg-1">{a.group}</th>
          <td className="num py-1 pr-2 text-fg-2">{a.range}</td>
          <td className="num py-1 pr-2" style={{ color: onRaised('sec') }}>{a.trainingSet}</td>
          <td className="py-1 pr-2 text-fg-2">{a.daily}</td>
          <td className="py-1 text-fg-2">{a.weekly}</td>
        </tr>
      ))}
    </tbody>
        </table>
        {/* The same four methods the phone's plan spells out, with your set. */}
        <h3 className="mt-4 mb-2 text-label font-semibold text-fg-1">How to do each method</h3>
        <PanelGrid>
          {PULLUP_METHODS.map((m) => (
            <PanelCard key={m.value} title={m.label}>
              <ol className="list-decimal space-y-1 pl-5 text-label text-fg-2">
                {methodSteps(m.value, pullupAbility(max).trainingSet).map((t) => <li key={t}>{t}</li>)}
              </ol>
            </PanelCard>
          ))}
        </PanelGrid>
    </>)}
    {chapter === 'formats' && <Formats />}
    {chapter === 'progressions' && (
      <PanelGrid>
        {PULLUP_PROGRESSIONS.map((p) => (
          <PanelCard key={p.name} title={p.name} right={<VideoLink name={p.name} size="sm" />}>
            <DefList rows={[['Why', p.why], ['How', p.how]]} />
          </PanelCard>
        ))}
      </PanelGrid>
    )}
    {chapter === 'equipment' && (
      <PanelGrid>
        {/* Every row, not the one that happened to carry a pinned URL.
            Measured: of these seven, exactly ONE had a `url`, so six
            rendered no link at all — the same count as Home Workout's
            seven of eight, and the same report ("the URLs in equipment
            are somewhat not working") was about both pages. The fault was
            never a dead link: both pinned URLs answer 200. */}
        {PULLUP_EQUIPMENT.map((e) => (
          <PanelCard key={e.item} title={e.item}>
            <p className="text-label text-fg-2">{e.spec}</p>
            {!e.noBuy && (
              <p className="mt-2 text-label">
                <a href={buyingGuideUrl(e.item, e.url)} target="_blank" rel="noreferrer">How to choose one</a>
              </p>
            )}
          </PanelCard>
        ))}
      </PanelGrid>
    )}
  </>)
}
