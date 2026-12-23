import { useEffect, useState } from 'react'
import { useGuideArrival } from '../lib/useGuideArrival'
import { useJournal } from '../store'
import { notify } from '../lib/notify'
import { prettyDay, todayISO, dayDiff } from '../lib/date'
import { Button } from '../components/ui/button'
import { ActivityForm, draftOf, emptyDraft, workoutOf, draftIsEmpty, type ActivityDraft } from '../components/page'
import { RevealLink, TrainGrid } from '../components/page/TrainCard'
import { useReveal } from '../components/page/useReveal'
import { PageHeaderSlot } from '../components/shell/PageHeaderSlot'
import { fullLabelOf, isActivityKey, LOGGABLE_MODES, modeOf, OWN_PAGE, type Mode } from '../domain/activities'
import { openView, readDeepLink } from '../lib/deepLink'
import { useNav } from '../components/shell/nav'
import { VIEW_CHROME, type ViewId } from '../components/shell/viewChrome'
import { sessionsInMode } from '../domain/sessions'
import { weeklyActiveMinutes } from '../lib/fitness'
import { cadence } from '../lib/fitnessReview'
import { FITNESS_PANELS } from '../components/fitness/panels'
import { FitnessReview } from '../components/fitness/Review'
import { HistoryCard, MixCard, WeekCard } from '../components/fitness/Standing'
import { useStickyState } from '../lib/useStickyState'
import { useDevice } from '../components/shell/device'
import { FitnessPhone } from '../components/fitness/phone/FitnessPhone'
import { DayStrip } from '../components/ui/dayStrip'

/**
 * CARDIO (view `fitness`) · log a session, see the week against its target.
 *
 * Round two (desktop): one logging card on the left, where you stand on the
 * right (`components/fitness/Standing.tsx`), and the full record
 * (`FitnessReview`: volume, sessions, bests, mix) opening in place under the
 * page from the History card's one link. The header says when you last trained
 * and the week's minutes, with Repeat last session as its one action.
 *
 * **The mode follows the activity.** Desktop has no Cardio/Sport toggle: the
 * tiles offer both modes' activities and picking one of the other mode moves
 * the mode (`patch`), so the review and the day marks still read one mode's
 * sessions. A phone keeps its own page (`FitnessPhone`) with its toggle.
 *
 * **A link for an activity with its own logger goes there** (`OWN_PAGE`, and
 * strength to `gym`), rather than preselecting something this form cannot hold.
 */
export function Fitness() {
  const { data, addWorkout } = useJournal()
  // Arriving with `?activity=` (including via a retired /pullups-style link)
  // preselects that activity and takes the mode from it — never the other way
  // round, because the activity is the fact and the mode is derived from it.
  const nav = useNav()
  const linked = readDeepLink().activity
  const linkedKey = linked && isActivityKey(linked) ? linked : null
  const dest = linkedKey == null ? null
    : OWN_PAGE[linkedKey] ?? (modeOf(linkedKey) === 'strength' ? 'gym' : null)
  /* Resolved against `VIEW_CHROME`, the one list of real view ids, so a typo
     redirects NOWHERE instead of to a dead view (`activities.test.ts`). */
  const elsewhere = dest && dest in VIEW_CHROME ? (dest as ViewId) : null
  useEffect(() => { if (elsewhere) nav(elsewhere) }, [elsewhere, nav])
  const initialActivity = elsewhere ? null : linkedKey
  // `useStickyState` reads localStorage FIRST, so the link's mode is held
  // apart and wins until a mode is chosen by hand, which clears it.
  const [stickyMode, setStickyMode] = useStickyState<Mode>('fitness.mode', 'cardio', LOGGABLE_MODES)
  const [linkMode, setLinkMode] = useState<Mode | null>(initialActivity ? modeOf(initialActivity) : null)
  const mode = linkMode ?? stickyMode
  const [draft, setDraft] = useState<ActivityDraft>(() => {
    const base = emptyDraft(initialActivity ? modeOf(initialActivity) : mode)
    if (initialActivity) return { ...base, activity: initialActivity }
    // "Starts on the last activity used" in this mode.
    const lastUsed = sessionsInMode(data, mode).sort((a, b) => (a.date < b.date ? 1 : -1))[0]?.activity
    return lastUsed && isActivityKey(lastUsed) ? { ...base, activity: lastUsed } : base
  })

  const unit = data.settings.distanceUnit
  const today = todayISO()
  const patch = (p: Partial<ActivityDraft>) => {
    // Picking an activity of the other mode moves the mode with it.
    if (p.activity && modeOf(p.activity) !== mode) {
      setLinkMode(null)
      setStickyMode(modeOf(p.activity))
    }
    setDraft((cur) => ({ ...cur, ...p }))
  }

  // Switching mode resets the activity to that mode's first entry — an
  // activity from the other mode would render the wrong fields.
  function switchMode(next: Mode) {
    setLinkMode(null)
    setStickyMode(next)
    setDraft((cur) => ({ ...emptyDraft(next), date: cur.date }))
  }

  const sessions = sessionsInMode(data, mode).sort((a, b) => (a.date < b.date ? 1 : -1))
  /* Tile order: the activities you used last, across both modes. */
  const recentActivities = LOGGABLE_MODES.flatMap((m) => sessionsInMode(data, m))
    .sort((a, b) => (a.date < b.date ? 1 : -1)).map((s) => s.activity)

  /* Which review row is open. Sticky, and owned here. */
  const [panel, setPanel] = useStickyState<string>(
    'fitness.group', 'sessions', FITNESS_PANELS.map((p) => p.id),
  )
  const phone = useDevice() === 'mobile'

  const goal = data.settings.fitnessGoalMin ?? 150
  // Every activity, lifting and games included: that is what the weekly
  // target means in Goals and in `lib/coach.ts` (the card says so).
  const minutes = weeklyActiveMinutes(data)
  const last = sessions[0]
  const pace = cadence(sessions, 8, today)
  /* The full record (Volume, Sessions, Bests, Mix), opened in place only on
     arrival from Guides or from History (`?guide=1`). */
  const record = useReveal(useGuideArrival())

  function submit() {
    // An untouched form must not write an empty workout that then counts as a
    // session you did, and the guard SAYS so.
    if (draftIsEmpty(draft)) {
      notify.info('Nothing to log yet', 'Add minutes or a distance first.')
      return false
    }
    addWorkout(workoutOf(draft, unit))
    // Stays on the strip's day, and on the activity just logged: the form
    // "starts on the last activity used".
    setDraft({ ...emptyDraft(mode), activity: draft.activity, date: draft.date })
  }

  function repeatLast() {
    if (!last) return
    setDraft({ ...draftOf(last, unit), date: draft.date, rpe: '', notes: '' })
  }

  /* THE DAY TO LOG, one picker on both devices. Each chip says the minutes
     logged that day in THIS mode. */
  const markDay = (d: string) => {
    const min = sessions.filter((s) => s.date === d).reduce((n, s) => n + (s.durationMin ?? 0), 0)
    const n = sessions.filter((s) => s.date === d).length
    return min ? <>{min}<span className="sr-only"> minutes</span></> : n ? <><span aria-hidden>✓</span><span className="sr-only">logged</span></> : null
  }

  /* A PHONE GETS ITS OWN PAGE (COD-459): the log first, the week as three
     numbers, recent sessions as rows — no charts. Every hook is above this
     line. */
  if (phone) return <FitnessPhone key={mode} mode={mode} onMode={switchMode} sessions={sessions} unit={unit} day={draft.date} onDay={(d) => patch({ date: d })} mark={markDay} />

  const gap = last ? dayDiff(last.date, today) : null
  const lastLine = last
    ? `Your last session was ${gap === 0 ? 'today' : gap === 1 ? 'yesterday' : `${gap} days ago`}: ${fullLabelOf(last.activity, last.subActivity).toLowerCase()}.`
    : 'Nothing logged yet. Your first session starts the record.'

  /* ROUND TWO: one logging card, where you stand beside it, the record one
     link away. The Cardio/Sport toggle is gone from desktop: the activity
     tiles offer both, and the mode follows the activity picked (`patch`). */
  return (
    <>
      <PageHeaderSlot
        status={`${lastLine} ${minutes} of ${goal} minutes this week.`}
        action={last ? <Button onClick={repeatLast}>Repeat last session</Button> : undefined}
      />
      <TrainGrid
        main={
          <div className="rounded-card bg-card p-6">
            <ActivityForm
              mode={mode}
              modes={LOGGABLE_MODES}
              draft={draft}
              onChange={patch}
              onSubmit={submit}
              unit={unit}
              heading="Log a session"
              right={draft.date === today ? 'Today' : prettyDay(draft.date)}
              recent={recentActivities}
              day={<DayStrip value={draft.date} onChange={(d) => patch({ date: d })} today={today} label="Day to log" mark={markDay} />}
            />
          </div>
        }
        aside={<>
          <WeekCard minutes={minutes} goal={goal} />
          <MixCard sessions={sessions} today={today} />
          <HistoryCard avgGap={pace.avgGap} sessions={sessions}>
            {/* Every session is on History, with Cardio picked; History's
                aside opens Volume, Bests and Mix here (`?guide=1`), which is
                the only door to the record below now. */}
            <RevealLink onClick={() => openView(nav, 'history', { kind: 'cardio' })}>See all in History</RevealLink>
            {record.open && <RevealLink {...record.button} className="ml-4">Hide the record</RevealLink>}
          </HistoryCard>
        </>}
        below={record.open && (
          <div {...record.panel} className="rounded-card bg-card p-6">
            <h2 className="mb-3 text-heading font-bold text-fg-1">Training history</h2>
            <FitnessReview sessions={sessions} mode={mode} unit={unit} panel={panel} onPanel={setPanel} />
          </div>
        )}
      />
    </>
  )
}

/**
 * The contextual-door map is **gone**, and its last entry is the reason.
 *
 * It was written when Pull-ups, Pickleball, Strength tools and Coaching had
 * been collapsed OFF the tab row and lived only behind an activity. Each was
 * promoted back to a Body tab in turn, and `COMPANION` shrank to one entry:
 * Home workout, kept because that page genuinely had no tab.
 *
 * That entry had been dead for some time and nothing could say so. It was
 * keyed on the activity `homeWorkout`, which is `mode: 'strength'`; when
 * Fitness's strength segment was deleted, `LOGGABLE_MODES` dropped strength,
 * the activity stopped being selectable, and a link conditional on selecting
 * it stopped being renderable. The invariant test guarding this map asks
 * whether a companion points at something already tabbed — a good question
 * that cannot catch a companion pointing at something nobody can reach.
 *
 * Home workout is a Body tab now, so the map is empty and empty is deletable.
 * The lesson worth keeping: a link gated on state another module owns needs a
 * test that it can still *render*, not only that it is not redundant.
 */