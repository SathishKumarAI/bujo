import { useMemo, useState } from 'react'
import { useJournal } from '../store'
import { addDays, todayISO } from '../lib/date'
import { PageLayout } from '../components/page'
import { DisclosureRow } from '../components/page/DisclosureRow'
import { PageHeaderSlot } from '../components/shell/PageHeaderSlot'
import { useDevice } from '../components/shell/device'
import { FlatCards } from '../components/ui/flatCards'
import { readDeepLink } from '../lib/deepLink'
import { useConfirm } from '../components/ConfirmDialog'
import { avgCycleLength, calendarEstimates, avgPeriodLength, cycleDay, cycleHistory, periodStarts } from '../lib/cycleInsights'
import { analyseCycles, predict, type OvulationResult } from '../lib/ovulation'
import { CYCLE_CAUTION_VERSION, CYCLE_DOCTOR, CYCLE_DOCTOR_CLOSE } from '../lib/cycleGuide'
import { FEELINGS, bleedOf, dayWords, defaultTrack, feltSomething, helpedSummary, longDay, monthDay, rangeText, type Track } from '../lib/cycleDay'
import { comingUp, compareRows } from '../lib/cycleCompare'
import { CautionGate, CautionLine } from '../components/cycle/CycleCaution'
import { CyclePrivacyLine } from '../components/cycle/CyclePrivacyLine'
import { TrackPicker } from '../components/cycle/TrackPicker'
import { DayEditor } from '../components/cycle/DayEditor'
import { CycleMonth } from '../components/cycle/CycleMonth'
import { CycleDetails } from '../components/cycle/CycleDetails'
import { TempChart, type TempPoint } from '../components/cycle/TempChart'
import { CompareCycles } from '../components/cycle/CompareCycles'
import { DoctorPrint } from '../components/cycle/DoctorPrint'
import { ComingUp } from '../components/cycle/ComingUp'
import { DoctorQuestions } from '../components/cycle/DoctorQuestions'
import { CycleCover, HidePage } from '../components/cycle/CycleCover'
import { COVER_TITLE } from '../components/shell/sections'
import { Button } from '../components/ui/button'
import { useNav } from '../components/shell/nav'
import { openView } from '../lib/deepLink'
import { lateDays, lateSentence, periodTodayPatch } from '../lib/cycleLate'

/**
 * CYCLE · one page, top to bottom, as docs/handoff/Cadence-Cycle-Page-for-Claude-Code.md
 * Part 2 lists it.
 *
 * 1. One sentence: "Day 22. Your next period is likely between December 30
 *    and January 1." Always a range. It replaces the four-part phase bar.
 * 2. "I am tracking": My period, Getting pregnant, Changes near menopause.
 * 3. Today on the left (`DayEditor`), with arrows between days.
 * 4. The calendar on the right (`CycleMonth`), five marks only; pressing a
 *    day shows its entry in words below it.
 * 5. Temperature this cycle, for Getting pregnant only.
 * 6. Compare your cycles.
 * 7. When to talk to a doctor.
 *
 * Before any of it, the caution (`CycleCaution.tsx`) is drawn in place of the
 * page until it is accepted. The panels that have no place above yet stay in
 * "Cycle details" at the bottom (`CycleDetails.tsx` says which).
 *
 * A phone draws the same page in one column without the month grid and
 * without charts ("a phone logs, a desktop reads", and no month on a phone):
 * the arrows move between days and the day's words are under the form.
 */
export function Cycle() {
  const { data, setCycle, removeCycleDay, setSettings, encrypted, checkPasscode } = useJournal()
  const nav = useNav()
  const unit = data.settings.tempUnit === 'C' ? 'C' : 'F'
  const today = todayISO()
  const log = data.cycle
  const phone = useDevice() === 'mobile'
  const track: Track = data.settings.cycleTrack ?? defaultTrack(log, data.settings.cycleGoal)
  const [rereading, setRereading] = useState(false)
  const [details, setDetails] = useState(false)
  /** The day in the form, and in words under the calendar. Never a day to come. */
  const [sel, setSel] = useState(() => {
    const on = readDeepLink().on
    return on && on <= today ? on : today
  })
  const [month, setMonth] = useState(sel.slice(0, 7))
  const show = (d: string) => { const day = d > today ? today : d; setSel(day); setMonth(day.slice(0, 7)) }

  const starts = useMemo(() => periodStarts(log), [log])
  const analysis = useMemo(() => analyseCycles(log, starts, unit), [log, starts, unit])
  const prediction = useMemo(() => predict(analysis.cycleLengths, analysis.lastStart, analysis.lutealLengths), [analysis])
  const history = useMemo(() => cycleHistory(log, today), [log, today])
  const length = avgCycleLength(log)
  const day = cycleDay(log, today)
  const periodLen = avgPeriodLength(history)
  const { fertileFrom, fertileTo } = analysis.current
  const estimates = useMemo(
    () => calendarEstimates(log, today, { periodLen, fertileFrom, fertileTo }),
    [log, today, periodLen, fertileFrom, fertileTo],
  )
  const byDate = useMemo(() => new Map(log.map((e) => [e.date, e])), [log])
  const rows = useMemo(() => compareRows(log, starts, today), [log, starts, today])
  const leftOut = data.settings.cycleLeftOut ?? []
  const questions = data.settings.cycleQuestions ?? []
  const entry = byDate.get(sel)

  const confirm = useConfirm()
  async function clearDay(date: string) {
    if (await confirm({
      title: `Clear ${longDay(date)}?`,
      description: 'Everything written on that day comes off the log. You can undo for ten seconds after.',
      confirmLabel: 'Clear day',
      destructive: true,
    })) removeCycleDay(date)
  }

  // Hide this page (`CycleCover.tsx`): before the caution, so nothing of the
  // page draws, and the header title is plain too.
  if (data.settings.cycleHidden) {
    return (
      <>
        <PageHeaderSlot title={COVER_TITLE} />
        <PageLayout tier={1180} zone1={<CycleCover hasPasscode={encrypted} check={checkPasscode} onOpen={() => setSettings({ cycleHidden: undefined })} />} />
      </>
    )
  }

  if (data.settings.cycleCaution?.version !== CYCLE_CAUTION_VERSION || rereading) {
    return (
      <PageLayout
        tier={1180}
        zone1={<CautionGate again={rereading} onAccept={() => {
          if (!rereading) setSettings({ cycleCaution: { version: CYCLE_CAUTION_VERSION, on: today } })
          setRereading(false)
          // The gate unmounts with the button that had focus: put focus on the
          // caution line at the top of the page, not on <body>.
          requestAnimationFrame(() => document.getElementById('cycle-caution-read')?.focus())
        }} />}
      />
    )
  }

  const estimated = track !== 'menopause' && prediction.from != null && prediction.to != null
  // Days past the last day of the range with no period since (`lib/cycleLate.ts`).
  const late = estimated ? lateDays(today, prediction.to) : null
  const lead = late != null ? lateSentence(late) : day == null
    ? 'Log a period to start. The next period can be estimated after two.'
    : track === 'menopause'
      ? `Day ${day}. Near menopause, cycles often change, so there is no estimate of the next period here.`
      : !estimated
        ? `Day ${day}. The next period can be estimated after two logged periods.`
        : `Day ${day}. Your next period ${today > prediction.to! ? 'was' : 'is'} likely between ${monthDay(prediction.from!)} and ${monthDay(prediction.to!)}.`

  const marks = (d: string) => {
    const e = byDate.get(d)
    const b = bleedOf(e)
    const period = b === 'light' || b === 'medium' || b === 'heavy' || b === 'bleeding'
    return {
      period,
      expected: estimated && !period && d >= today && d >= prediction.from! && d <= prediction.to!,
      fertile: track === 'fertility' && estimates.get(d) === 'fertile',
      felt: feltSomething(e),
    }
  }

  const words = dayWords(entry, unit, track)
  const summary = (
    <div aria-live="polite" className="mt-5 border-t border-line pt-4">
      <h3 className="text-body font-bold text-fg-1">{longDay(sel)}</h3>
      {words.length ? (
        <ul className="mt-1 space-y-1 text-body text-fg-1">{words.map((w) => <li key={w}>{w}</li>)}</ul>
      ) : <p className="mt-1 text-body text-fg-1">Nothing written down yet.</p>}
    </div>
  )

  // The running cycle's temperatures, by cycle day.
  const running = history[history.length - 1]
  const temps: TempPoint[] = running ? Array.from({ length: Math.max(running.length, length ?? 28) }, (_, i) => {
    const date = addDays(running.start, i)
    const c = byDate.get(date)
    return { day: i + 1, date, temp: c?.temp, disturbed: c?.tempDisturbed, lh: c?.lh }
  }) : []
  const fertile = fertileFrom != null && fertileTo != null ? { from: fertileFrom, to: fertileTo } : null

  return (
    <FlatCards.Provider value={phone}>
      <PageHeaderSlot status={lead} action={late != null ? (
        <Button size="lg" onClick={() => { setCycle(today, periodTodayPatch(byDate.get(today))); show(today) }}>Log my period for today</Button>
      ) : undefined} />
      <PageLayout
        tier={1180}
        stacked
        zone1={
          <div className="cyc-page flex flex-col gap-6">
            <div>
              <CautionLine onRead={() => setRereading(true)} />
              <CyclePrivacyLine />
              <HidePage hasPasscode={encrypted} onHide={() => setSettings({ cycleHidden: true })}
                onSetPasscode={() => openView(nav, 'settings', { tab: 'sync' })} />
            </div>
            <TrackPicker value={track} onChange={(t) => setSettings({ cycleTrack: t })} />

            <div className="@container/cyc">
              <div className="grid grid-cols-[minmax(0,1fr)] gap-x-14 gap-y-8 @min-[60rem]/cyc:grid-cols-[minmax(0,1fr)_minmax(0,31rem)]">
                <div className="min-w-0">
                  <DayEditor
                    date={sel}
                    today={today}
                    entry={entry}
                    track={track}
                    unit={unit}
                    onPatch={(p) => setCycle(sel, p)}
                    onPrev={() => show(addDays(sel, -1))}
                    onNext={() => show(addDays(sel, 1))}
                    onClear={() => clearDay(sel)}
                    helpedNote={helpedSummary(log)}
                  />
                  {phone && summary}
                </div>
                {!phone && (
                  <section aria-labelledby="cycle-month" className="min-w-0 border-t-[3px] border-fg-1 pt-4">
                    <CycleMonth ym={month} today={today} shown={sel} weekStart={data.settings.weekStart}
                      marks={marks} onShow={show} onMonth={setMonth}
                      keyFor={{ expected: track !== 'menopause', fertile: track === 'fertility' }} />
                    {summary}
                  </section>
                )}
              </div>
            </div>

            {track !== 'menopause' && (() => {
              const next = comingUp(rows, FEELINGS[track], leftOut, today, estimated ? { from: prediction.from!, to: prediction.to! } : null)
              return <ComingUp items={next.items} full={next.full} />
            })()}

            {track === 'fertility' && (
              <section aria-labelledby="cycle-temp-title" className="border-t-[3px] border-fg-1 pt-4">
                <h2 id="cycle-temp-title" className="text-title font-bold text-fg-1">Temperature this cycle</h2>
                <p className="mt-3 max-w-[48ch] text-heading font-bold text-fg-1">{ovulationSentence(analysis.current)}</p>
                {running && fertile && (
                  <p className="mt-1 text-body text-fg-1">Fertile days, estimate: {rangeText(addDays(running.start, fertile.from - 1), addDays(running.start, fertile.to - 1))}.</p>
                )}
                <div className="mt-4">
                  <TempChart points={temps} unit={unit} fertile={fertile} coverline={analysis.current.coverline} phone={phone} />
                </div>
              </section>
            )}

            <CompareCycles rows={rows} feelings={FEELINGS[track]} leftOut={leftOut} phone={phone}
              onLeaveOut={(start, out) => setSettings({ cycleLeftOut: out ? [...leftOut, start] : leftOut.filter((x) => x !== start) })}>
              <DoctorPrint rows={rows} questions={questions.map((q) => q.text)} />
            </CompareCycles>

            <DoctorQuestions questions={questions} onChange={(q) => setSettings({ cycleQuestions: q })} />

            <section aria-labelledby="cycle-doctor" className="border-t-[3px] border-fg-1 pt-4">
              <h2 id="cycle-doctor" className="text-title font-bold text-fg-1">When to talk to a doctor</h2>
              <ul className="mt-3 max-w-[70ch] list-disc space-y-1 pl-6 text-body text-fg-1">
                {CYCLE_DOCTOR.map((p) => <li key={p}>{p}</li>)}
              </ul>
              <p className="mt-3 text-body text-fg-2">
                {CYCLE_DOCTOR_CLOSE.rest} <span className="font-bold text-fg-1">{CYCLE_DOCTOR_CLOSE.strong}</span>
              </p>
            </section>
          </div>
        }
        zone3={
          <div className="mt-2">
            <DisclosureRow label="Cycle details" open={details} onOpenChange={setDetails}>
              <CycleDetails log={log} unit={unit} today={today} track={track} phone={phone} analysis={analysis}
                history={history} length={length} day={day} goal={data.settings.cycleGoal ?? 'understand'}
                onPickDay={(d) => { show(d); requestAnimationFrame(() => document.getElementById('cycle-day')?.scrollIntoView?.({ block: 'start' })) }} />
            </DisclosureRow>
          </div>
        }
      />
    </FlatCards.Provider>
  )
}

/**
 * The finding above the temperature chart, from the one detection result the
 * calendar and the chart also use (`lib/ovulation.ts`).
 */
function ovulationSentence(r: OvulationResult): string {
  if (r.earliestDate && r.latestDate) {
    const when = r.earliestDate === r.latestDate
      ? `on ${monthDay(r.earliestDate)}`
      : r.latestDate === addDays(r.earliestDate, 1)
        ? `on ${monthDay(r.earliestDate)} or ${monthDay(r.latestDate).replace(/^\w+ /, '')}`
        : `between ${monthDay(r.earliestDate)} and ${monthDay(r.latestDate)}`
    const gap = r.earliestDate !== r.latestDate ? ' Some mornings have no reading or were left out, so the exact day is not known.' : ''
    return `You probably ovulated ${when}.${gap}${r.note ? ` ${r.note}` : ''}`
  }
  return r.note ?? 'No rise in temperature yet this cycle.'
}
