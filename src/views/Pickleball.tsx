import { useState } from 'react'
import { useGuideArrival } from '../lib/useGuideArrival'
import { useJournal } from '../store'
import { Button } from '../components/ui/button'
import { RevealLink, TrainCard, TrainGrid } from '../components/page/TrainCard'
import { useReveal } from '../components/page/useReveal'
import { PageHeaderSlot } from '../components/shell/PageHeaderSlot'
import { todayISO, addDays, prettyDay } from '../lib/date'
import { pickleTotals, recentThenFrequent, upcomingEvents } from '../lib/pickleball'
import { PickleballReview, PickleRow } from '../components/pickleball/Review'
import { LogCard } from '../components/pickleball/LogCard'
import { carryOver, sessionPatch } from '../components/pickleball/sessionDraft'
import { TodayDrill } from '../components/pickleball/TodayDrill'
import { PB_PANELS } from '../components/pickleball/panels'
import { useDevice } from '../components/shell/device'
import { PickleballPhone } from '../components/pickleball/phone/PickleballPhone'
import { DayStrip } from '../components/ui/dayStrip'
import { useStickyState } from '../lib/useStickyState'
import { useNav } from '../components/shell/nav'
import { openView } from '../lib/deepLink'
import { notify } from '../lib/notify'

/**
 * PICKLEBALL · log games and see what to practice.
 *
 * Round two (desktop): the header says where you stand (an event today, or
 * games won and games this week) with one action; the log card asks format,
 * games won, games lost and minutes, the rest behind one link; Today's drill
 * sits beside it; three recent sessions below, each a tap to edit or delete;
 * and "See all in History" opens History with Pickleball picked. The whole
 * record (`PickleballReview`: results, sessions, activity, matchups,
 * competition) still opens in place from the header's prep checklist and on
 * arrival from History or Guides (`?guide=1`).
 *
 * The draft starts from the last session (`carryOver`: format, minutes,
 * partner, place) on both devices: "Doubles, Singles. Starts on the last
 * format." A phone keeps its own one-screen page (`PickleballPhone`).
 *
 * The form holds its numbers as STRINGS: an empty field is `''`, not `0`, and
 * `gamesWon: ''` must not log a 0-0 session.
 */
export function Pickleball() {
  const { data, addPickleball, updatePickleball, removePickleball } = useJournal()
  const today = todayISO()
  const phone = useDevice() === 'mobile'
  const nav = useNav()
  const sessions = [...(data.pickleball ?? [])].sort((a, b) => (a.date < b.date ? 1 : -1))
  const [f, setF] = useState(() => carryOver(sessions[0]))
  const set = (p: Partial<ReturnType<typeof carryOver>>) => setF((c) => ({ ...c, ...p }))

  const all = pickleTotals(data)
  const week = pickleTotals(data, 7, today)
  /* Which record panel is open. Sticky, and owned here so the header's
     action can open the competition panel. */
  const [panel, setPanel] = useStickyState<string>(
    'pickleball.group', 'sessions', PB_PANELS.map((p) => p.id),
  )
  // Open on arrival from Guides or History's questions (`?guide=1`).
  const record = useReveal(useGuideArrival())

  /* Partner and place, ordered by last used, then most used: the court you
     played at last night comes before one you stopped going to in June. */
  const allPartners = recentThenFrequent(sessions.map((x) => x.partner))
  const allVenues = recentThenFrequent(sessions.map((x) => x.location))
  const recentPartners = allPartners.slice(0, 1)
  const recentVenues = allVenues.slice(0, 1)
  const yesterday = addDays(today, -1)

  function log() {
    // A duration with no score is a real session (the voice path files
    // exactly that); nothing at all is not.
    if (!f.gamesWon && !f.gamesLost && !f.durationMin) { notify.info('Nothing to log yet', 'A session needs a score or how long you played.'); return false }
    addPickleball(sessionPatch(f) as Parameters<typeof addPickleball>[0])
    // The next draft stays on the day the strip shows.
    setF({ ...carryOver(sessionPatch(f) as Parameters<typeof carryOver>[0]), date: f.date })
  }
  function repeatLast() {
    const last = sessions[0]
    if (last) setF({ ...carryOver(last), gamesWon: String(last.gamesWon ?? ''), gamesLost: String(last.gamesLost ?? ''), date: f.date })
  }

  /* THE DAY TO LOG, one picker for both devices. Each chip says that day's
     games won and lost, or a tick for a session with no score. */
  const day = (
    <DayStrip value={f.date} onChange={(d) => set({ date: d })} today={today} label="Day to log"
      mark={(d) => {
        const on = sessions.filter((x) => x.date === d)
        if (!on.length) return null
        const w = on.reduce((n, x) => n + (x.gamesWon ?? 0), 0)
        const l = on.reduce((n, x) => n + (x.gamesLost ?? 0), 0)
        return w + l ? <>{w}–{l}<span className="sr-only"> games</span></> : <><span aria-hidden>✓</span><span className="sr-only">played</span></>
      }} />
  )

  /* ON A PHONE THE LOG IS THE PAGE (COD-452). Hooks are all above. */
  if (phone) {
    return (
      <PickleballPhone
        day={day}
        f={f}
        set={set}
        onLog={log}
        sessions={sessions}
        recentPartners={recentPartners}
        allPartners={allPartners}
        recentVenues={recentVenues}
        allVenues={allVenues}
      />
    )
  }

  /* The header: an event within two weeks comes first, with its checklist
     as the one action. Otherwise the record and Repeat last session. */
  const event = upcomingEvents(data, today).find((e) => e.daysUntil <= 14)
  const when = event && (event.daysUntil === 0 ? 'today' : event.daysUntil === 1 ? 'tomorrow' : `in ${event.daysUntil} days`)
  const standing = all.games > 0
    ? `${all.winPct}% of ${all.games} games won. ${week.games} ${week.games === 1 ? 'game' : 'games'} this week.`
    : 'No games logged yet.'
  const openRecord = (id: string) => {
    setPanel(id)
    if (!record.open) record.button.onClick()
  }

  return (
    <>
      <PageHeaderSlot
        status={event ? `${event.name} is ${when}. ${standing}` : standing}
        action={event
          ? <Button onClick={() => openRecord('competition')}>Open prep checklist</Button>
          : sessions.length > 0 ? <Button onClick={repeatLast}>Repeat last session</Button> : undefined}
      />
      <TrainGrid
        main={
          <LogCard
            f={f}
            set={set}
            onLog={log}
            day={day}
            dayLabel={f.date === today ? 'Today' : prettyDay(f.date)}
            recentPartners={recentPartners}
            allPartners={allPartners}
            recentVenues={recentVenues}
            allVenues={allVenues}
            yesterday={yesterday}
          />
        }
        aside={<TodayDrill />}
        below={<>
          <TrainCard title="Recent sessions" right={`${sessions.length} ${sessions.length === 1 ? 'session' : 'sessions'}`}>
            {sessions.length === 0 ? (
              <p className="text-body text-fg-2">Your sessions show here once you save one.</p>
            ) : (
              <ul className="divide-y divide-line">
                {sessions.slice(0, 3).map((p) => (
                  <PickleRow key={p.id} p={p} tap partnerNames={allPartners} venueNames={allVenues}
                    onSave={(patch) => updatePickleball(p.id, patch)} onDelete={() => removePickleball(p.id)} />
                ))}
              </ul>
            )}
            {/* Every session is on History, with Pickleball picked; History's
                aside opens Results, Activity, Matchups and Competition here
                (`?guide=1`), as the header's prep checklist does. */}
            <RevealLink onClick={() => openView(nav, 'history', { kind: 'pickleball' })} className="mt-3">See all in History</RevealLink>
            {record.open && <RevealLink {...record.button} className="mt-3 ml-4">Hide the record</RevealLink>}
          </TrainCard>
          {record.open && (
            <div {...record.panel} className="rounded-card bg-card p-6">
              <h2 className="mb-3 text-heading font-bold text-fg-1">Training history</h2>
              <PickleballReview panel={panel} onPanel={setPanel} />
            </div>
          )}
        </>}
      />
    </>
  )
}
