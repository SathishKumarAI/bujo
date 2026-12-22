import { Barbell, BookOpen, Brain, Heartbeat, ListChecks, Medal, ShieldPlus, ShieldWarning, Target } from '@/components/icons'
import { Icon } from '@/components/Icon'
import { useContext, useState, type CSSProperties } from 'react'
import { useJournal } from '../store'
import { Input, Pill } from '../components/ui'
import { CommitField } from '../components/CommitField'
import { ShowMore } from '../components/ShowMore'
import { useCappedList } from '../lib/useCappedList'
import { useConfirm } from '../components/ConfirmDialog'
import { Button } from '../components/ui/button'
import { PageLayout, SectionRail } from '../components/page'
import { useStickyState } from '../lib/useStickyState'
import { useDevice } from '../components/shell/device'
import { CoachingPhone } from '../components/coaching/CoachingPhone'
import { cat, onAccent, onRaised } from '../lib/colors'
import { dayDiff, prettyDay, todayISO, WEEKDAYS } from '../lib/date'
import { coachingResetPatch, coachingWeekRange, rowsInCoachingWeek, weekPlay } from '../lib/coachingWeek'
import type { PickleballSession } from '../lib/types'
import { PICKLE_FORMATS } from '../lib/pickleballPlan'
import {
  ACADEMY_LEVELS, WEEKLY_TEMPLATE, SESSION_TEMPLATE, ACADEMY_DRILLS, MINDSET,
  TWELVE_WEEK, ACADEMY_TOTAL_WEEKS, KNEE_REHAB, TECHNIQUES, DRILL_FIXES, levelForRating,
} from '../lib/pickleballAcademy'
import { COURT_INJURIES, SAFETY_DISCLAIMER, WARMUP } from '../lib/pickleballSafety'
import { SafetyChapter } from '../components/coaching/SafetyChapter'
import { PracticeTick } from '../components/coaching/PracticeTick'
import { VideoLink } from '../components/VideoLink'
import { drillQuery } from '../lib/video'
import { plain } from '../lib/plain'
import { FlatCards } from '../components/ui/flatCards'
import { Dot } from '../components/ui/dot'
import { DrillsPhone, ShotsPhone } from '../components/coaching/ManualPhone'
import { RevealLink, TrainCard, TrainGrid } from '../components/page/TrainCard'
import { useReveal } from '../components/page/useReveal'
import { PageHeaderSlot } from '../components/shell/PageHeaderSlot'
import { LibraryCard, WeekPlan } from '../components/coaching/WeekPlan'
import { todaysDrill } from '../components/pickleball/todaysDrill'

/**
 * COACHING · the 12-week pickleball program, and the manual that teaches it.
 *
 * Round two (desktop): the header says the week and its focus, with "Start
 * the 60-minute session" as its one action. Today's focus is the first card
 * (the day's shape, today's drill with Mark drilled, the session plan one link
 * away); the twelve weeks are tiles with the open week under them
 * (`components/coaching/WeekPlan.tsx`); the library is one list on the right,
 * and a chapter opens full width under both.
 *
 * A phone keeps its own drawing: the bar of sections and `CoachingPhone`, one
 * step at a time.
 *
 * **What the page records.** Twelve week ticks, a note per week
 * (`settings.coachingWeekNotes`), and the sessions played in each week, joined
 * by date from `data.pickleball` (`lib/coachingWeek.ts`, `WeekRecord` below).
 * COD-275.
 */
export function Coaching() {
  const { data, setSettings } = useJournal()
  const s = data.settings
  const today = todayISO()
  // Ignore a future start date (e.g. from an imported journal) — treat as not started.
  const start = s.coachingStart && dayDiff(s.coachingStart, today) >= 0 ? s.coachingStart : undefined
  const week = start ? Math.min(ACADEMY_TOTAL_WEEKS, Math.max(1, Math.floor(dayDiff(start, today) / 7) + 1)) : 0
  const done = s.coachingWeeksDone ?? []
  const weekNotes = s.coachingWeekNotes ?? {}
  const sessions = data.pickleball ?? []
  /** `''` deletes the key — see `Settings.coachingWeekNotes`. */
  function setWeekNote(w: number, text: string) {
    const next = { ...weekNotes }
    if (text.trim()) next[String(w)] = text.trim()
    else delete next[String(w)]
    setSettings({ coachingWeekNotes: next })
  }
  const todayDow = new Date(today + 'T00:00:00').getDay()
  const todaySlot = WEEKLY_TEMPLATE[(todayDow + 6) % 7] // Mon-first index

  const confirm = useConfirm()
  /**
   * Reset named what it destroys, and destroying ALL of it.
   *
   * It was a bare ghost button that wiped the start date and twelve week ticks
   * on the first click with no confirmation — the same shape as the Home
   * Workout history's `×` that `docs/USER-CONTROL.md` was written for. And it
   * cleared two of the three things the program stores; `coachingResetPatch`
   * owns the third, with the reason.
   */
  async function resetProgram() {
    const notes = Object.keys(weekNotes).length
    const ok = await confirm({
      title: 'Reset the 12-week program?',
      description: (
        <>
          Removes the start date ({prettyDay(start!)}), {done.length} week tick{done.length === 1 ? '' : 's'}
          {notes > 0 && ` and ${notes} week note${notes === 1 ? '' : 's'}`}. The{' '}
          {sessions.length} pickleball session{sessions.length === 1 ? '' : 's'} you logged stay — they belong to the
          days they happened on, not to the program. This cannot be undone.
        </>
      ),
      confirmLabel: 'Reset the program',
      destructive: true,
    })
    if (ok) setSettings(coachingResetPatch())
  }

  /* The 60-minute session plan, opened from Today's focus or the header. */
  const plan = useReveal(false)

  function toggleWeek(w: number) {
    setSettings({ coachingWeeksDone: done.includes(w) ? done.filter((x) => x !== w) : [...done, w] })
  }

  // Open on the calendar week, the one the header names. It used to open the
  // first UNFINISHED week, so a header reading "Week 6/12" sat above week 3
  // held open: two answers to "where am I" on one screen. An unticked earlier
  // week is still one tap away in the list below.
  const [openWeek, setOpenWeek] = useState<number | null>(start ? week : 1)
  // A phone shows ONE step of the roadmap from a select (`CoachingPhone`) —
  // twelve stacked rows were 2,222px of a 4.4-screen page (COD-468). The open
  // week, else the calendar week.
  const phone = useDevice() === 'mobile'
  const say = phone ? plain : String
  const phoneWeek = openWeek ?? (week || 1)

  /* Sticky so the section survives a reload — the seven folds this page
     started as each did, and losing that would be a regression dressed as a
     redesign. Same key as the manual's old chapter state, so a reader who
     left it on `drills` comes back to `drills`; `playsafe` is no longer in
     the allowed list and falls back to the default, which is what should
     happen to a row that no longer exists. */
  const [section, setSection] = useStickyState<string>('coaching.chapter', 'program', CHAPTERS.map((c) => c.id))

  /* The two safety sections make claims about bodies: they get the full
     points, not the one-line badge. Shared by both drawings. */
  const safety = (section === 'prep' || section === 'rehab') && (
    <div className="mt-2 mb-3 flex w-full items-start gap-2 rounded-card bg-red/10 p-2.5 text-label text-fg-2">
      <Icon as={ShieldWarning} size="sm" className="mt-0.5 shrink-0 text-red" />
      <ul className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)] gap-x-5 gap-y-0.5 @lg/page:grid-cols-2">
        {SAFETY_DISCLAIMER.long.map((t) => (
          <li key={t} className="flex gap-1.5"><Dot /><span className="min-w-0">{say(t)}</span></li>
        ))}
      </ul>
    </div>
  )
  const recordOf = (w: number) => (
    <WeekRecord week={w} start={start} played={start ? rowsInCoachingWeek(sessions, start, w) : []}
      note={weekNotes[String(w)] ?? ''} onNote={setWeekNote} />
  )

  /* A PHONE: the bar of sections, the program as one step at a time
     (`CoachingPhone`), or a chapter. Unchanged by round two. */
  if (phone) return (
    <FlatCards.Provider value>
    <PageLayout
      tier={1180}
      stacked
      zone2={
        <>
          <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
            <SectionRail
              label="Coaching sections"
              groups={CHAPTERS.map((c) => ({ id: c.id, label: c.label, count: 'count' in c ? c.count : undefined }))}
              value={section}
              onChange={(id) => setSection(id ?? 'program')}
              railAt="never"
            />
            {section !== 'prep' && section !== 'rehab' && (
              <span title={SAFETY_DISCLAIMER.short}
                className="inline-flex shrink-0 items-center gap-1 rounded-pill bg-peach/15 px-2 py-0.5 text-label text-fg-1">
                <Icon as={ShieldWarning} size="sm" className="text-peach" />
                Educational only
                <span className="sr-only">{say(SAFETY_DISCLAIMER.short)}</span>
              </span>
            )}
          </div>
          {safety}
          {section !== 'program' ? <Manual chapter={section} /> : (
            <CoachingPhone
              started={!!start}
              current={week}
              done={done}
              week={phoneWeek}
              onWeek={setOpenWeek}
              onToggle={toggleWeek}
              onStart={() => setSettings({ coachingStart: today })}
              onRestart={resetProgram}
              start={start}
              onStartDate={(d) => setSettings({ coachingStart: d })}
              today={today}
              dow={todayDow}
              record={recordOf}
            />
          )}
        </>
      }
    />
    </FlatCards.Provider>
  )

  /* ROUND TWO, desktop: today's focus first, the twelve weeks as tiles, the
     library on the right. A library chapter opens under them, full width. */
  const nowWeek = start ? TWELVE_WEEK.find((w) => w.week === week) : undefined
  const chapter = CHAPTERS.find((c) => c.id === section && c.id !== 'program')
  return (
    <>
      <PageHeaderSlot
        status={nowWeek
          ? `Week ${week} of 12: ${nowWeek.focus}. ${done.length ? `${done.length} ${done.length === 1 ? 'week' : 'weeks'} marked done.` : 'No weeks are marked done yet.'}`
          : 'Twelve weeks, from the fundamentals to match play. Not started yet.'}
        action={start
          ? <Button onClick={() => { if (!plan.open) plan.button.onClick() }}>Start the 60-minute session</Button>
          : <Button onClick={() => setSettings({ coachingStart: today })}>Start the program</Button>}
      />
      <TrainGrid
        main={<>
          <TodayFocus slot={todaySlot} dow={todayDow} plan={plan} />
          <WeekPlan
            started={!!start}
            current={week}
            done={done}
            open={openWeek}
            onOpen={(w) => setOpenWeek(openWeek === w ? null : w)}
            onToggle={toggleWeek}
            onStart={() => setSettings({ coachingStart: today })}
            playedIn={(w) => (start ? rowsInCoachingWeek(sessions, start, w).length : 0)}
            record={recordOf}
            footer={start && (
              /* The reversible control first (USER-CONTROL rule 2): fix the
                 date, and only then the button that throws it all away. */
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <label className="flex items-center gap-2 text-body text-fg-1">
                  Started
                  <Input type="date" value={start} max={today}
                    onChange={(e) => { if (e.target.value) setSettings({ coachingStart: e.target.value }) }}
                    aria-label="Program start date" className="min-h-11 w-auto" />
                </label>
                <Button variant="ghost" onClick={resetProgram} className="min-h-11 text-fg-2 hover:text-danger-text">Reset program</Button>
              </div>
            )}
          />
        </>}
        aside={
          <LibraryCard
            chapters={CHAPTERS.filter((c) => c.id !== 'program').map((c) => ({ id: c.id, label: c.label, count: 'count' in c ? c.count : undefined }))}
            value={section}
            onPick={setSection}
            disclaimer={SAFETY_DISCLAIMER.short}
          />
        }
        below={chapter && (
          <section className="@container/page rounded-card bg-card p-6" aria-label={chapter.label}>
            <div className="mb-2 flex justify-end">
              <Button variant="ghost" className="min-h-11" onClick={() => setSection('program')}>Close {chapter.label.toLowerCase()}</Button>
            </div>
            {safety}
            <Manual chapter={section} />
          </section>
        )}
      />
    </>
  )
}

/** Today's focus from the weekly shape, today's drill with Mark drilled, and
 *  the session plan one link away (the header's action opens it too). */
function TodayFocus({ slot, dow, plan }: { slot: typeof WEEKLY_TEMPLATE[number]; dow: number; plan: ReturnType<typeof useReveal> }) {
  const drill = todaysDrill()
  return (
    <TrainCard title="Today’s focus" right={WEEKDAYS[dow]}>
      <p className="text-title font-bold text-fg-1">{slot.focus}</p>
      <p className="mt-1 text-body text-fg-2">{slot.detail}</p>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-4">
        <span className="min-w-0 flex-1 text-body text-fg-1"><span className="text-fg-2">Today’s drill: </span>{drill.name}</span>
        <PracticeTick kind="drill" name={drill.name} />
        <VideoLink name={drill.name} query={drillQuery(drill.name)} label="Watch form" className="min-h-11" />
      </div>
      <RevealLink {...plan.button} className="mt-2">{plan.open ? 'Hide the session plan' : 'The 60-minute session plan'}</RevealLink>
      {plan.open && (
        <div {...plan.panel}><ol className="collapse-in mt-2 divide-y divide-line">
          {SESSION_TEMPLATE.map((b) => (
            <li key={b.mins} className="flex gap-3 py-2 text-body"><span className="num w-16 shrink-0 text-fg-2">{b.mins}</span><span className="text-fg-1">{b.activity}</span></li>
          ))}
        </ol></div>
      )}
    </TrainCard>
  )
}

/**
 * WHAT YOU ACTUALLY DID THIS WEEK — the half of a coaching week the tick could
 * not hold.
 *
 * The complaint this answers, in the user's words about the sibling page: *"you
 * only mention workout one, workout two. What kind of workout should I enter
 * here? How can I mention the workout that I did?"* Coaching had the same shape
 * and worse — twelve week toggles and **no text field anywhere on the view** —
 * while the week prescribes three to five named drills and one goal.
 *
 * Two halves, and only one of them is a new field:
 *
 * 1. **Play comes from the record that already exists.** `data.pickleball` holds
 *    every session you logged, with its score, partner, venue and its own notes.
 *    Asking you to retype that under a coaching week would have been a second
 *    record of the same fact — so it is joined by date and shown, not re-asked.
 *    A week with none says *that*, naming the days, rather than drawing an empty
 *    list: "nothing logged" is a gap in the record, not a week you played zero
 *    games in, and the two must not render the same (CLAUDE.md, COD-251).
 * 2. **Drills get the one new field**, `settings.coachingWeekNotes`, because no
 *    existing record holds them: a logged session is "doubles, 6–3, with Mara"
 *    and says nothing about whether the cross-court dink rally got to 50.
 */
function WeekRecord({ week, start, played, note, onNote }: {
  week: number
  /** Undefined until the program is started; there is no week to date then. */
  start: string | undefined
  played: PickleballSession[]
  note: string
  onNote: (week: number, text: string) => void
}) {
  const flat = useContext(FlatCards)
  // Before the program is started a week covers no actual days, so there is
  // nothing to join and nothing to note *about* — the card above this already
  // shows "Start the program" as the act.
  if (!start) return null
  const range = coachingWeekRange(start, week)
  const say = flat ? plain : String
  const play = weekPlay(played)

  return (
    <div className="space-y-2 border-t border-line pt-2.5">
      <p className="text-label font-medium text-fg-2">
        {say(`What you did · ${prettyDay(range.from)}${flat ? ' to ' : ' – '}${prettyDay(range.to)}`)}
      </p>

      {played.length > 0 ? (
        <>
          <p className="num text-label text-fg-1">
            {say(`${play.sessions} session${play.sessions === 1 ? '' : 's'} · ${play.games} games, ${play.won} won${play.minutes > 0 ? ` · ${Math.round((play.minutes / 60) * 10) / 10}h` : ''}`)}
          </p>
          <ul className="space-y-0.5">
            {played.map((p) => (
              <li key={p.id} className="text-label text-fg-2">
                <span className="num text-fg-1">{prettyDay(p.date)}</span>{say(` · ${p.format} ${p.gamesWon}–${p.gamesLost}${p.partner ? ` · with ${p.partner}` : ''}${p.location ? ` · ${p.location}` : ''}`)}
                {/* The session's OWN note, read here rather than re-asked. */}
                {p.notes && <span className="italic">{say(' · ')}“{p.notes}”</span>}
              </li>
            ))}
          </ul>
        </>
      ) : (
        /* Names the days and says where to log, because "0 sessions" reads as a
           measurement of a week you played nothing in. */
        <p className="text-label text-fg-2">
          No sessions logged for these days. They go on the <span className="text-fg-1">Pickleball</span> tab,
          and land here by date.
        </p>
      )}

      <label className="block">
        <span className="mb-1.5 block text-label text-fg-2">
          <span className="font-medium text-fg-1">Drills &amp; how it went</span>{flat ? ', which of the drills above you actually ran, and what to carry into the next step' : <> · which of the drills above you
          actually ran, and what to carry into next week</>}
        </span>
        {/* `key` is load-bearing: `CommitField` flushes its draft on unmount, so
            a re-seeded component would write the previous week's text into this
            one. One week per key. */}
        <CommitField
          key={week}
          rows={2}
          value={note}
          onCommit={(v) => onNote(week, v)}
          placeholder="Cross-court dink rally got to 38, not 50. Backhand dink still popping up."
          label={`What you drilled in ${flat ? 'step' : 'week'} ${week}`}
          className="w-full"
        />
      </label>
    </div>
  )
}

/**
 * Zone 3 · the manual, as seven chapters behind a rail.
 *
 * It was seven `CollapsibleSection`s, all shipping closed — so arriving here
 * showed seven grey titles and reading anything meant opening one, scrolling,
 * and closing it again. Measured: **2,091px shut and 12.9 screens with every
 * fold open on a phone**, for a reference manual whose chapters you read one
 * at a time by definition.
 *
 * A fold is the right primitive for one aside inside a page about something
 * else. Seven peers, each a chapter, is a table of contents — so the titles
 * become the navigation and the chapter body renders plainly, with no caret
 * and nothing to open. The `stickyKey`s are gone with the folds; the rail
 * remembers the chapter instead.
 *
 * Same `SectionRail` as Insights. No "All" row: the chapters do not overlap
 * and nobody wants all seven at once — that is the page this replaces.
 */
/**
 * THE PAGE'S ONE NAVIGATION · the program first, then the manual it teaches.
 *
 * It was two surfaces stacked: 1640px of act (today's session plus a
 * twelve-row roadmap) and then, below the fold on every viewport, a bar of
 * seven manual chapters. Reaching "Third-shot drop" meant scrolling past a
 * roadmap you were not reading — and the fault is the one
 * `docs/REUSABLE-PATTERNS.md` names: **a page has one navigation in it.** A
 * bar at the bottom of the page is a table of contents you have to reach the
 * end to use.
 *
 * So the program is a row. It is the default row, so landing on the page still
 * lands on the act, and nothing about the act changed — but the manual is now
 * one click from the top instead of 1640px down.
 *
 * **Play safe is gone as a row**, folded into `rehab`. Five physio tips and
 * twenty-three knee exercises are the same subject (0.36 screens of it), and
 * the row budget is the constraint a bar lives under: a facet goes inside the
 * row it is a facet of.
 *
 * The counts are on the chips on purpose, against this file's own older note
 * that a count here "would be a number about nothing". That was true of a
 * count of *chapters*; these are counts of items — 14 shots, 21 drills — and
 * they say where the bulk is before you open it. `program` carries none
 * because "12" would be a week number competing with the StatBar.
 */
const CHAPTERS = [
  { id: 'program', label: 'Program', title: 'Your 12-week program', blurb: 'Today, and the twelve weeks', icon: Target },
  { id: 'shots', label: 'Shots', title: 'How to play every shot', count: TECHNIQUES.length, blurb: `${TECHNIQUES.length} shots · how-to, cues & common mistakes`, icon: BookOpen },
  { id: 'drills', label: 'Drills', title: 'Drill library', count: ACADEMY_DRILLS.length, blurb: `${ACADEMY_DRILLS.length} drills by skill · pick 1–2 a session`, icon: Barbell },
  { id: 'ladder', label: 'Skill ladder', count: ACADEMY_LEVELS.length, blurb: "2.0 → 4.5+ · what to master at each level, in order", icon: ListChecks },
  { id: 'prep', label: 'Warm-up', title: 'Warm up, cool down, and what gear does', count: WARMUP.length, blurb: "Eight minutes before, three things after, and the honest half of every piece of kit", icon: ShieldPlus },
  { id: 'rehab', label: 'Injuries', title: 'Where it goes wrong, and the knee that does not', count: COURT_INJURIES.length, blurb: `${COURT_INJURIES.length} court scenarios · the moment each happens, and ${KNEE_REHAB.length} exercises against them`, icon: Heartbeat },
  { id: 'mental', label: 'Mental game', count: MINDSET.length, blurb: "The mindset that wins close games", icon: Brain },
  { id: 'formats', label: 'Formats', title: 'Format playbook', count: PICKLE_FORMATS.length, blurb: "How each league & tournament format works", icon: Medal },
] as const

/** One chapter of the manual. The bar that chooses it lives in `Coaching`. */
function Manual({ chapter }: { chapter: string }) {
  const drillSkills = [...new Set(ACADEMY_DRILLS.map((d) => d.skill))]
  const [openSkill, setOpenSkill] = useState<string | null>(drillSkills[0])
  const [openTech, setOpenTech] = useState<string | null>(null)
  /* Hover is a SECOND, weaker kind of open: it reveals, and it never survives
     the pointer leaving. Pinning is what the click is for. */
  const [hoverTech, setHoverTech] = useState<string | null>(null)
  const [hoverSkill, setHoverSkill] = useState<string | null>(null)
  /* The latest logged rating, and which rungs are behind it. `duprLog` is
     dated and unsorted on write, so take the max DATE rather than the last
     element — the array order is whatever the log happened to be written in. */
  const { data } = useJournal()
  const log = data.settings.duprLog ?? []
  const rating = log.length ? [...log].sort((a, b) => (a.date < b.date ? -1 : 1))[log.length - 1].rating : null
  const here = rating == null ? null : levelForRating(rating).id
  const hereIndex = here == null ? -1 : ACADEMY_LEVELS.findIndex((l) => l.id === here)
  const behind = hereIndex < 0 ? [] : ACADEMY_LEVELS.slice(0, hereIndex).map((l) => l.id)

  const mindset = useCappedList(MINDSET, 8)
  const flat = useContext(FlatCards)
  const say = flat ? plain : String
  const current = CHAPTERS.find((c) => c.id === chapter) ?? CHAPTERS[0]

  return (
    <section>
      <div className="@container/page">
        <div className="min-w-0">
          <div className="mb-3 flex flex-wrap items-baseline gap-x-3 border-b border-line pb-1.5">
            {/*
              ONE PAGE, NOT EIGHT COLOUR SCHEMES.

              Each chapter carried its own accent — mauve, green, sky, red,
              peach, blue, teal — so moving along the bar repainted the page
              and the colour said nothing except "this is a different tab".
              That is the six-colour stats row DESIGN.md argues against,
              reported here as looking "dumb and slop".

              Colour on this page now means exactly three things and nothing
              else: GREEN is done or prevents harm, RED is stop, and MAUVE is
              now — the current week, and the selected chip the rail already
              paints. A chapter heading is none of those, so its icon is the
              same quiet foreground as the text beside it.

              The one survivor is the skill ladder's green→peach ramp, which is
              kept because it is an ORDER: the colour is the level, and five
              rungs with no ramp lose information rather than noise.
            */}
            <h2 className="flex items-center gap-2 text-heading font-medium text-fg-1">
              <Icon as={current.icon} size="md" className="text-fg-2" />
              {'title' in current ? current.title : current.label}
            </h2>
            <p className="text-label text-fg-2">{say(current.blurb)}</p>
          </div>
          {chapter === 'shots' && flat && <ShotsPhone />}
          {chapter === 'shots' && !flat && (<>
        {[...new Set(TECHNIQUES.map((t) => t.group))].map((group) => (
          <div key={group} className="mb-2">
            <p className="mb-1 border-b border-line pb-1 text-caption font-medium tracking-wider text-fg-2 uppercase">{group}</p>
            <ul className="scroll-settle space-y-1.5">
              {TECHNIQUES.filter((t) => t.group === group).map((t) => {
                const pinned = openTech === t.name
                const open = pinned || hoverTech === t.name
                return (
                  /*
                    HOVER REVEALS, CLICK PINS.

                    Asked for directly: "why do I need to click to reveal the
                    information? I have a mouse." So pointing at a shot opens
                    it and moving away closes it again; clicking pins it open
                    so it survives the mouse leaving.

                    Done in JS rather than with `group-hover` and a `0fr` grid
                    row, which was the shorter diff: that keeps all fourteen
                    bodies in the DOM at zero height, so `aria-expanded="false"`
                    becomes a lie — a screen reader reads every one of them
                    regardless of state. Hover state that the ARIA attribute
                    agrees with is worth the extra handler.

                    `onFocus`/`onBlur` as well as the mouse, so a keyboard
                    walking the list gets the same reveal, and the hover pair
                    sits on the LI rather than the button so moving the pointer
                    down into the body does not close it under you.
                  */
                  <li
                    key={t.name}
                    className="rounded-control bg-ink-2 ring-1 ring-transparent transition-[background-color,box-shadow] hover:bg-ink-1 hover:ring-line-strong"
                    onMouseEnter={() => setHoverTech(t.name)}
                    onMouseLeave={() => setHoverTech((h) => (h === t.name ? null : h))}
                    onFocus={() => setHoverTech(t.name)}
                    onBlur={() => setHoverTech((h) => (h === t.name ? null : h))}
                  >
                    <button onClick={() => setOpenTech(pinned ? null : t.name)} aria-expanded={open} aria-label={`${pinned ? 'Unpin' : 'Pin open'} ${t.name}`} className="flex w-full items-center justify-between gap-2 p-2.5 text-left">
                      <span className="min-w-0">
                        <span className="text-body font-medium text-fg-1">{t.name}</span>
                        {/*
                          Wraps rather than truncates. `t.what` is the definition of
                          the shot and this row is the ONLY place it renders — opening
                          the fold shows the how-to steps, cues and mistakes, but never
                          this sentence. Truncated, six of them lost the end of the
                          sentence; the worst showed 436px of the 662px it needed, so a
                          third of the definition was unreachable anywhere in the app.

                          A name can survive an ellipsis because you can still tell
                          which one it is. A definition cannot: the part that explains
                          it is the part that gets cut.
                        */}
                        <span className="block text-label text-fg-2">{t.what}</span>
                      </span>
                      {/* The caret says PINNED, not open — open is what the
                          pointer is already telling you. */}
                      <span aria-hidden className="shrink-0 text-fg-2">{pinned ? '▴' : '▾'}</span>
                    </button>
                    {open && (
                      <div className="collapse-in space-y-2.5 border-t border-line px-3 py-2.5">
                        {/* WHEN, before HOW. `what` on the closed row says what
                            the shot is; the decision people at 3.0–3.5 get
                            wrong is which shot to pick, not how to swing. */}
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0 flex-1 rounded-card bg-ink-0 p-2 text-label text-fg-2">
                            <p className="font-medium text-fg-1">When to hit it</p>
                            <ul className="mt-0.5 space-y-0.5">
                              {t.when.map((x) => <li key={x} className="flex gap-1.5"><span aria-hidden>·</span><span className="min-w-0">{x}</span></li>)}
                            </ul>
                          </div>
                          <PracticeTick kind="shot" name={t.name} />
                        </div>
                        <div>
                          <p className="mb-1 text-label font-medium text-fg-1">How to do it</p>
                          <ol className="space-y-1">
                            {t.how.map((step, i) => <li key={i} className="flex gap-2 text-label text-fg-2"><span className="shrink-0 font-medium" style={{ color: onRaised('mauve') }}>{i + 1}.</span> {step}</li>)}
                          </ol>
                        </div>
                        <div className="grid gap-2 sm:grid-cols-2">
                          <div>
                            <p className="mb-1 text-label font-medium" style={{ color: onRaised('green') }}>✓ Key cues</p>
                            <ul className="space-y-0.5">{t.cues.map((c) => <li key={c} className="text-label text-fg-2">{c}</li>)}</ul>
                          </div>
                          <div>
                            <p className="mb-1 text-label font-medium" style={{ color: onRaised('red') }}>✗ Common mistakes</p>
                            <ul className="space-y-0.5">{t.mistakes.map((m) => <li key={m} className="text-label text-fg-2">{m}</li>)}</ul>
                          </div>
                        </div>
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
          </>)}
          {chapter === 'drills' && flat && <DrillsPhone />}
          {chapter === 'drills' && !flat && (<>
        <div className="space-y-2">
          {drillSkills.map((skill, i) => {
            const list = ACADEMY_DRILLS.filter((d) => d.skill === skill)
            const pinned = openSkill === skill
            const open = pinned || hoverSkill === skill
            return (
              <div
                key={skill}
                className="settle-in rounded-control bg-ink-2 ring-1 ring-transparent transition-[background-color,box-shadow] hover:bg-ink-1 hover:ring-line-strong"
                style={{ '--i': i } as CSSProperties}
                onMouseEnter={() => setHoverSkill(skill)}
                onMouseLeave={() => setHoverSkill((h) => (h === skill ? null : h))}
                onFocus={() => setHoverSkill(skill)}
                onBlur={() => setHoverSkill((h) => (h === skill ? null : h))}
              >
                {/* `aria-expanded` was missing here and nowhere else on the page,
                    so these were the only disclosures a screen reader could not
                    tell the state of — and the reason the page census counted 32
                    folds rather than 38. */}
                {/* No `aria-label`: it said "Pin open Dinking drills" over a button
                    that paints the skill AND its symptom, which is
                    `label-content-name-mismatch` (serious) on every row. The
                    painted text is the name; `aria-expanded` is the state. */}
                <button onClick={() => setOpenSkill(pinned ? null : skill)} aria-expanded={open} className="flex w-full items-start justify-between gap-2 p-2.5 text-left">
                  <span className="min-w-0">
                    <span className="block text-body font-medium text-fg-1">{skill}</span>
                    {/* The symptom, on the CLOSED row. A list of drill names
                        cannot tell you which group your problem is in, which
                        is the only question somebody arrives with. */}
                    {DRILL_FIXES[skill] && <span className="block text-label text-fg-2">{DRILL_FIXES[skill]}</span>}
                  </span>
                  <span className="shrink-0 text-label text-fg-2">{list.length}<span aria-hidden>{pinned ? ' ▴' : ' ▾'}</span></span>
                </button>
                {open && (
                  <ul className="collapse-in space-y-1 px-3 pb-3">
                    {list.map((d) => (
                      <li key={d.name} className="flex flex-wrap items-start gap-x-2 gap-y-1 text-label">
                        <span className="min-w-0 flex-1"><span className="text-fg-1">{d.name}</span> <span className="text-fg-2">· {d.how}</span></span>
                        <VideoLink name={d.name} query={drillQuery(d.name)} label="" size="sm" quiet className="min-h-6 min-w-6 justify-center" />
                        <PracticeTick kind="drill" name={d.name} />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )
          })}
        </div>
          </>)}
          {chapter === 'ladder' && (<>
        {/*
          THE LADDER KNOWS WHERE YOU ARE STANDING.

          Five rungs of advice is a poster; five rungs with YOUR rung marked is
          a position. `settings.duprLog` already held a dated rating history
          with a trend chart on Pickleball reading it, and nothing else in the
          app ever asked it a question — so the ladder asks the only one that
          matters here, and takes the LATEST rating rather than the best: a
          ladder that remembers your peak tells you to work on something you
          have already stopped being able to do.

          Same visual language as the roadmap one section over — a rail, filled
          behind you and quiet ahead, with the rung you are on ringed in mauve.
          Two devices for one idea would be two ideas.
        */}
        {rating == null && (
          <p className="mb-3 rounded-card bg-ink-2 p-2.5 text-label text-fg-2">
            No DUPR rating logged, so no rung is marked. Add one on the{' '}
            <span className="text-fg-1">Pickleball</span> tab and this ladder will say where you are standing.
          </p>
        )}
        <ol className="space-y-3">
          {ACADEMY_LEVELS.map((lvl, i) => (
            <li key={lvl.id} className="settle-in flex gap-3" style={{ '--i': i } as CSSProperties}>
              <div className="flex w-7 shrink-0 flex-col items-center">
                <span aria-hidden
                  className={`grid h-7 w-7 shrink-0 place-items-center rounded-pill text-caption font-medium ${here === lvl.id ? 'now-ring' : ''}`}
                  style={
                    here === lvl.id ? { background: cat('mauve'), color: onAccent(cat('mauve')) }
                      : behind.includes(lvl.id) ? { background: cat('green'), color: onAccent(cat('green')) }
                        : { background: cat('surface1'), color: onRaised('text') }
                  }>
                  {i + 1}
                </span>
                {i < ACADEMY_LEVELS.length - 1 && (
                  <span aria-hidden className="-mb-3 mt-1 w-0.5 flex-1 rounded-pill"
                    style={{ background: behind.includes(lvl.id) ? cat('green') : cat('surface1') }} />
                )}
              </div>
              <div className={`min-w-0 flex-1 rounded-card bg-ink-2 p-3 ring-1 transition-[transform,box-shadow] hover:-translate-y-px ${here === lvl.id ? 'ring-mauve' : 'ring-transparent hover:ring-line-strong'}`}>
              <div className="mb-1.5 flex flex-wrap items-center gap-2">
                <span className="text-body font-medium" style={{ color: onRaised(lvl.color) }}>{lvl.name}</span>
                <Pill color={lvl.color} size="micro" className="px-2">DUPR {say(lvl.dupr)}</Pill>
                {here === lvl.id && <span className="rounded-pill bg-mauve/15 px-2 py-0.5 text-micro text-fg-1">You are here{flat ? ', ' : ' · '}{rating}</span>}
              </div>
              {/* The symptoms before the syllabus. A DUPR band is a number;
                  this is what the number feels like from inside a game, and
                  it is how anybody actually places themselves. */}
              <ul className="mb-1.5 space-y-0.5 text-body text-fg-1">
                {lvl.youAreHere.map((t) => <li key={t} className="flex gap-1.5"><Dot className="text-fg-2" /><span className="min-w-0">{say(t)}</span></li>)}
              </ul>
              <p className="mb-2 rounded-card bg-ink-0 p-2 text-label text-fg-2">
                <span className="font-medium text-fg-1">The one thing that moves you up{flat ? ': ' : ' · '}</span>{say(lvl.unlock)}
              </p>
              <ul className="grid gap-1 sm:grid-cols-2">
                {lvl.skills.map((sk) => <li key={sk} className="flex gap-1.5 text-label text-fg-2">{!flat && <><span style={{ color: onRaised(lvl.color) }}>•</span> </>}{say(sk)}</li>)}
              </ul>
              </div>
            </li>
          ))}
        </ol>
          </>)}
          {chapter === 'prep' && <SafetyChapter part="prep" />}
          {chapter === 'rehab' && <SafetyChapter part="injury" />}
          {chapter === 'mental' && (<>
        {/* Capped, because each principle grew a scenario and a move: sixteen
            of them measured 4.14 phone screens, against 2.4 at eight. The
            total is in the button — a list cut to eight with an unlabelled
            affordance cannot be told from a list that only had eight. */}
        <div className="mb-2 flex justify-end"><ShowMore list={mindset} /></div>
        <ul className="scroll-settle grid gap-2 sm:grid-cols-2">
          {mindset.shown.map((m, i) => (
            /* `ring-1 ring-transparent` rather than a border that appears on
               hover: a border changes the box and shifts every card beside it,
               and a row of sixteen that twitches is worse than a flat one. */
            <li key={m.title} className="settle-in rounded-card bg-ink-2 p-2.5 ring-1 ring-transparent transition-[transform,box-shadow] hover:-translate-y-px hover:ring-line-strong" style={{ '--i': i } as CSSProperties}>
              <p className="text-body font-medium text-fg-1">{say(m.title)}</p>
              <p className="text-label text-fg-2">{say(m.why)}</p>
              {/* A principle with no scenario is a poster. The moment is what
                  makes it recallable at 9–9, and the move is what you do with
                  it — "stay calm" is neither. */}
              <p className="mt-1.5 text-label text-fg-2"><span className="font-medium text-fg-1">When{flat ? ': ' : ' · '}</span>{say(m.when)}</p>
              <p className="mt-0.5 text-label text-fg-1"><span className="font-medium" style={{ color: onRaised('green') }}>Do{flat ? ': ' : ' · '}</span>{say(m.do)}</p>
            </li>
          ))}
        </ul>
          </>)}
          {chapter === 'formats' && (<>
        <ul className="scroll-settle grid gap-3 sm:grid-cols-2">
          {PICKLE_FORMATS.map((fm, i) => (
            <li key={fm.id} className="settle-in rounded-card bg-ink-2 p-3 ring-1 ring-transparent transition-[transform,box-shadow] hover:-translate-y-px hover:ring-line-strong" style={{ '--i': i } as CSSProperties}>
              <div className="mb-1 flex items-center justify-between">
                <span className="text-body font-medium text-fg-1">{say(fm.label)}</span>
                <span className="text-micro text-fg-2">{say(fm.size)}</span>
              </div>
              <p className="text-label text-fg-2">{say(fm.how)}</p>
            </li>
          ))}
        </ul>
          </>)}
        </div>
      </div>
    </section>
  )
}
