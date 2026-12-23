import { useMemo } from 'react'
import { useDevice } from '../components/shell/device'
import { useState, type ReactNode } from 'react'
import { useGuideArrival } from '../lib/useGuideArrival'
import { useJournal } from '../store'
import { useConfirm } from '../components/ConfirmDialog'
import { todayISO } from '../lib/date'
import { streakStats, urgesByType, moneySaved } from '../lib/streak'
import { streakVsBest, comebackStatus, urgeHourHistogram, peakUrgeHour, relapseWeekdayPattern, peakRelapseWeekday, urgeConversion, paceToRecord, urgeFrequencyTrend, streaksSaved, intensityStats, cleanRollup, timeReclaimed, recordApproach, urgeQuietStretch, urgesLabelled, urgeLabelCoverage } from '../lib/urge'
import { lapseCountOn, hasLapseQuantity, lapseByWeekday, peakLapseWeekday, lapseTrend, lapseProfile } from '../lib/lapse'
import { PageLayout } from '../components/page'
import { DisclosureRow } from '../components/page/DisclosureRow'
import { PageHeaderSlot } from '../components/shell/PageHeaderSlot'
import { Button } from '../components/ui/button'
import { Card } from '../components/ui'
import { Switch } from '../components/ui/switch'
import { isDiscreet, discreetly } from '../lib/discreet'
import { notify } from '../lib/notify'
import { formatAmount } from '../lib/addictionUnits'
import { MomentCard } from '../components/recovery/MomentCard'
import { RecentCard, WhatWorksCard } from '../components/recovery/RecoverySide'
import { StreakRingCard } from '../components/recovery/StreakRingCard'
import { useStickyState } from '../lib/useStickyState'
import { GROUPS, DEFAULT_GROUP, type Group } from '../lib/recoveryCards'
import { feedbackLedger } from '../lib/recoveryFeedback'
import { RecoveryReview } from '../components/recovery/Review'
import { RecoveryPhone } from '../components/recovery/RecoveryPhone'
import { CopingChapter, LapseTruthCard } from '../components/recovery/CopingChapter'
import {
  FeedbackLedgerCard,
  LogResetCard,
  StreakVsBestCard,
  SelfEfficacyCard,
  StreaksSavedCard,
  TimeReclaimedCard,
  MoneySavedCard,
  CalmStretchCard,
  UrgeTrendCard,
  UrgeIntensityCard,
  CleanRollupCard,
  HighRiskHoursCard,
  RiskiestDaysCard,
  TriggerPatternsCard,
  DayTallyCard,
  LapseCountCard,
  AddictionBreakdownCard,
  UrgeMixCard,
  AddictionStreaksCard,
  UrgeHistoryCard,
  BreathingCard,
  ResetCostCard,
  CommitmentCard,
  TriggerPlansCard,
  TechniquesBlock,
  LadderBlock,
  ResetHistoryBlock,
  type DayTallyRow,
} from '../components/recovery'

/**
 * Streak (abstinence) hub. Desktop since round two (2026-12-22): the streak
 * in the colored header with Breathe now as its action, Log a moment on the
 * left, Progress, What works and Recent on the right, and the twenty panels
 * behind one link (the same rail as before). A phone keeps `RecoveryPhone`.
 * Private, local-only.
 *
 * **Zone 3 was three folds and all three shipped shut** — "Setup", "Deep
 * analytics", "Reference". `npm run space -- nofap` measured **1.9 shipped
 * against 4.8 open** on desktop and 4.8 against 8.2 on a phone: nearly three
 * screens of content on a page that was not showing it, which is what the report
 * "the right-hand side looks like it's not modernised" was describing.
 * `lib/recoveryCards.ts` is the registry now and the rail renders from it, so the
 * four groups the reader is offered and the four groups the page has are the same
 * four words. `views/NoFap.test.tsx` asserts that in both directions.
 *
 * What is NOT here any more: every panel body, and both zone-2 forms. They live
 * in `components/recovery/` — see its README for the change → file table. This
 * file derives the numbers, owns the rail state, and wires the three zones. It
 * was **929 lines**; the ceiling in `CLAUDE.md` is 500 and the target ~300.
 */
export function NoFap() {
  const { data, logLapseDay, setStreakCost, removeRelapse, setSettings, undo } = useJournal()
  const confirm = useConfirm()
  const currency = data.settings.currencySymbol || '$'
  const [hoursPerDay, setHoursPerDay] = useState(1) // #344 reclaimed-time rate (view-local)
  const [q, setQ] = useState('')
  /* The desktop's breathing card, opened from the header, and the review's link. */
  const [breathe, setBreathe] = useState(false)
  /* Open on arrival from a History row (`?guide=1`), at the group it remembered. */
  const [details, setDetails] = useState(useGuideArrival('recovery-details'))
  /* The full urge list, opened from Recent's "See all and edit". */
  const [allOpen, setAllOpen] = useState(false)
  /* Sticky, because the three folds this replaces each carried a `stickyKey`
     (`recovery.setup`, `recovery.analytics`, `recovery.reference`) — dropping
     the persistence would be a regression dressed as a redesign. One key now
     instead of three, because the rail is single-select where three folds were
     three independent booleans. */
  const [group, setGroup] = useStickyState<Group>('recovery.group', DEFAULT_GROUP, GROUPS)
  // A phone logs, a desktop reads: it gets `RecoveryPhone`, returned below
  // after every hook.
  const phone = useDevice() === 'mobile'

  const s = data.nofap
  const plans = s.plans ?? []
  const today = todayISO()
  const stats = streakStats(data, today)
  /** Both sides of each addiction, signed. See lib/recoveryFeedback.ts. */
  const ledger = useMemo(() => feedbackLedger(data), [data])
  const vsBest = streakVsBest(stats.current, stats.best)
  const comeback = comebackStatus(s.relapses, s.startedOn, today)
  const byType = urgesByType(data)
  const relapsedToday = s.relapses.some((r) => r.date === today)
  const nextBenefit = stats.next
  // #114 high-risk hour heatmap · #263 weekday relapse pattern · #76 conversion · #298 pace
  const hourHist = urgeHourHistogram(s.urgeLog ?? [])
  const peakHour = peakUrgeHour(s.urgeLog ?? [])
  const weekdayPattern = relapseWeekdayPattern(s.relapses)
  const peakWeekday = peakRelapseWeekday(s.relapses)
  const conversion = urgeConversion(s.urgeLog ?? [], s.relapses, s.urgesResisted ?? 0)
  const pace = paceToRecord(stats.current, stats.best, today)
  // #348 urge frequency trend · #334 streaks saved · #74 intensity · #322 clean rollup
  const urgeTrend = urgeFrequencyTrend(s.urgeLog ?? [], 8, today)
  const saved = streaksSaved(s.urgeLog ?? [], s.urgesResisted ?? 0, today)
  const intensity9 = intensityStats(s.urgeLog ?? [])
  const rollup = cleanRollup(s.relapses, s.startedOn, today)
  // #344 time reclaimed · #321 record-approach · urge-quiet stretch
  const reclaimed = timeReclaimed(stats.totalClean, hoursPerDay)
  const approach = recordApproach(stats.current, stats.best)
  const quiet = urgeQuietStretch(s.urgeLog ?? [], today)
  const APPROACH_COPY: Record<typeof approach.tier, { color: string; text: string } | null> = {
    record: null, far: null,
    near: { color: 'peach', text: `Closing in · ${approach.daysToBeat} day${approach.daysToBeat === 1 ? '' : 's'} from your all-time best. Hold the line.` },
    close: { color: 'peach', text: `So close · just ${approach.daysToBeat} day${approach.daysToBeat === 1 ? '' : 's'} from a new personal record. Don't trade it away now.` },
    edge: { color: 'red', text: `One day from your record. Whatever the urge offers, it isn't worth your best streak ever. Ride it out.` },
  }
  const approachCopy = APPROACH_COPY[approach.tier]
  // #123 money saved · clean days × the primary streak's cost/day
  const savedMoney = moneySaved(stats.totalClean, s.costPerDay)
  // Day log · one tally row per tracked thing, "how many times today".
  const addictions = s.addictions ?? []
  // Names through the private-label swap: these rows are on screen.
  const label = discreetly(data.settings)
  const tallyRows: DayTallyRow[] = [
    { id: null, name: 'Main streak', count: lapseCountOn(s.relapses, today) },
    ...addictions.map((a) => ({ id: a.id, name: label(a.name), count: lapseCountOn(a.relapses, today), unit: a.unit })),
  ]
  /* Every − / + says what it did, with Undo (sub-screen review, Recovery
     item 3). One `logLapseDay` is one undo step: no coalesce key. */
  const stepTally = (id: string | null, step: number) => {
    const r = tallyRows.find((x) => x.id === id)
    const next = Math.max(0, (r?.count ?? 0) + step)
    logLapseDay(id, step)
    notify.undo(`${r?.name ?? 'Today'}: ${next > 0 ? `${formatAmount(next, r?.unit)} today` : 'clean today'}`, undo)
  }
  /**
   * Only the streaks where a quantity was actually recorded get a "how many"
   * card. A streak whose every lapse day is a bare `count ?? 1` would draw
   * seven bars of 1 — a picture of the default value, not of anything the user
   * did — and `hasLapseQuantity` is the one gate that keeps it off the page.
   * `flatMap` rather than `filter`, so `peak` narrows instead of being asserted.
   */
  // The − at "1 today" removes the day, after asking (COD-518).
  const clearToday = async (id: string | null) => {
    const a = id == null ? undefined : addictions.find((x) => x.id === id)
    const r = (a ?? s).relapses.find((x) => x.date === today)
    if (!r || !(await confirm({
      title: 'Remove today’s slip?',
      description: `Today comes off your history and the ${a?.name ?? 'main'} streak runs from the reset before it.`,
      confirmLabel: 'Remove it', destructive: true,
    }))) return
    removeRelapse(r.id, id ?? undefined)
  }
  const countedStreaks = [
    // Keyed by id, not name: nothing stops an addiction being called "Main
    // streak", and two cards under one React key is a silent render bug.
    { key: 'primary', name: 'Main streak', relapses: s.relapses },
    ...addictions.map((a) => ({ key: a.id, name: a.name, relapses: a.relapses })),
  ].flatMap((t) => {
    const peak = hasLapseQuantity(t.relapses) ? peakLapseWeekday(t.relapses) : undefined
    return peak
      ? [{ key: t.key, name: t.name, peak, byWeekday: lapseByWeekday(t.relapses), trend: lapseTrend(t.relapses, 8, today) }]
      : []
  })

  /**
   * "How much · on what days · at what times", per tracked addiction.
   *
   * One row per entry in `s.addictions` — NOT the primary streak, which has no
   * name for the urge log to match and is already what every pooled card on
   * this page measures. The three questions were each answered pooled before
   * this, or not at all, and a pooled weekday peak is the average of two
   * different problems.
   *
   * The clock is the **urge** log filtered by label, because `Relapse` has a
   * date and no time — `urgesLabelled` is the only join `types.ts` offers and
   * `coverage` is the denominator the card prints. See COD-251.
   */
  const urgeLog = s.urgeLog ?? []
  const labelCoverage = urgeLabelCoverage(urgeLog, addictions.map((a) => a.name))
  const breakdowns = addictions.map((a) => {
    const mine = urgesLabelled(urgeLog, a.name)
    return {
      key: a.id,
      profile: lapseProfile(a.name, a.relapses, today),
      hourHist: urgeHourHistogram(mine),
      peakHour: peakUrgeHour(mine),
      urges: mine.length,
    }
  })

  /**
   * Every panel in zone 3, by the id the registry knows it under.
   *
   * A panel whose data cannot support it is `false` here rather than an empty
   * box; the renderer below skips those, so an absent panel never leaves a group
   * heading over nothing — and the rail's count never promises one.
   */
  const all: Record<string, ReactNode> = {
    feedback: <FeedbackLedgerCard ledger={ledger} />,
    streakvsbest: <StreakVsBestCard vsBest={vsBest} comeback={comeback} pace={pace} approachCopy={approachCopy} />,
    selfefficacy: conversion.total > 0 && <SelfEfficacyCard conversion={conversion} />,
    streakssaved: saved.saved > 0 && <StreaksSavedCard saved={saved} />,
    timereclaimed: stats.totalClean > 0 && (
      <TimeReclaimedCard reclaimed={reclaimed} totalClean={stats.totalClean} hoursPerDay={hoursPerDay} onHoursPerDayChange={setHoursPerDay} />
    ),
    moneysaved: <MoneySavedCard currency={currency} costPerDay={s.costPerDay} savedMoney={savedMoney} totalClean={stats.totalClean} onCostChange={setStreakCost} />,
    calmstretch: !quiet.empty && quiet.days >= 1 && <CalmStretchCard quiet={quiet} />,
    addictions: <AddictionStreaksCard />,
    urgehistory: <UrgeHistoryCard />,
    coping: <CopingChapter />,
    breathing: <BreathingCard />,
    lapse: <LapseTruthCard />,
    resetcost: <ResetCostCard current={stats.current} best={stats.best} totalClean={stats.totalClean} />,

    urgetrend: urgeTrend.total > 0 && <UrgeTrendCard urgeTrend={urgeTrend} relapses={s.relapses} />,
    intensity: intensity9.rated > 0 && <UrgeIntensityCard intensity9={intensity9} />,
    cleanrollup: rollup.totalWeeks > 0 && <CleanRollupCard rollup={rollup} />,
    riskhours: peakHour && <HighRiskHoursCard hourHist={hourHist} peakHour={peakHour} />,
    riskdays: peakWeekday && <RiskiestDaysCard weekdayPattern={weekdayPattern} peakWeekday={peakWeekday} />,
    /* "How many", beside "how often" · the same weekday chart answering a
       different question, so they read as one pair rather than two variants.
       One registry id for the whole set: how many counted streaks there are is
       the user's data, not the registry's. */
    lapsecounts: countedStreaks.length > 0 && (
      <>{countedStreaks.map((t) => (
        <LapseCountCard key={t.key} name={t.name} byWeekday={t.byWeekday} peak={t.peak} trend={t.trend} />
      ))}</>
    ),
    /* Each tracked addiction on its own, answering all three questions. Gated
       on there being one: with no separate addiction the page's pooled cards
       already are the per-addiction view, and a heading over nothing is the
       failure mode of grouping. */
    addictionbreakdown: breakdowns.length > 0 && (
      <>{breakdowns.map((b) => (
        <AddictionBreakdownCard key={b.key} profile={b.profile} hourHist={b.hourHist} peakHour={b.peakHour} urges={b.urges} coverage={labelCoverage} />
      ))}</>
    ),
    triggers: stats.topTriggers.length > 0 && (
      <TriggerPatternsCard topTriggers={stats.topTriggers} relapseCount={stats.relapseCount} avgGap={stats.avgGap} />
    ),
    urgemix: byType.length > 0 && <UrgeMixCard byType={byType} />,

    commitment: <CommitmentCard />,
    triggerplans: <TriggerPlansCard />,

    techniques: <TechniquesBlock plans={plans} next={nextBenefit} daysToNext={stats.daysToNext} />,
    ladder: <LadderBlock current={stats.current} next={nextBenefit} />,
    resets: <ResetHistoryBlock relapses={s.relapses} />,
  }


  // A phone gets its own drawing (`RecoveryPhone`): one line of days clean,
  // your frequent urges as one-tap Held / Gave in rows, today's counts. The
  // urge write is shared with the desktop form (`useUrgeDraft`).
  if (phone) {
    return (
      <RecoveryPhone
        current={stats.current}
        best={stats.best}
        tally={tallyRows}
        onStep={stepTally}
        resetForm={<LogResetCard current={stats.current} best={stats.best} totalClean={stats.totalClean} bare />}
        review={<RecoveryReview group={group} onGroup={setGroup} q={q} onQ={setQ} cards={all} />}
      />
    )
  }

  /* THE DESKTOP, round two (2026-12-22). Calm, privacy and speed before
     statistics: the streak and the next milestone in the colored header,
     breathing as the header's one action (help comes before logging), one
     "Log a moment" card on the left, and progress, what works and the last
     three moments on the right. The twenty-odd panels moved behind one link,
     "Patterns and reference", which opens the same rail in place. */
  const daysWord = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`
  const bestLine = stats.current > 0 && stats.current === stats.prevBest
    ? 'Level with your best.'
    : stats.current > stats.prevBest && stats.prevBest > 0 ? 'A new best.' : `Your best is ${stats.best}.`
  const status = relapsedToday
    ? `Logged today. A new run starts now. Your best is ${stats.best}.`
    : `${daysWord(stats.current)} clean.${stats.next ? ` ${daysWord(stats.daysToNext)} to ${stats.next.label.toLowerCase()}.` : ''} ${bestLine}`
  const seeAll = () => {
    setAllOpen(true)
    requestAnimationFrame(() => document.getElementById('recovery-all')?.scrollIntoView({ block: 'start' }))
  }
  return (<>
    <PageHeaderSlot
      status={status}
      action={<Button variant="secondary" size="lg" onClick={() => setBreathe((b) => !b)} aria-expanded={breathe}>{breathe ? 'Close breathing' : 'Breathe now'}</Button>}
    />
    <PageLayout
      tier={1180}
      stacked
      zone1={
        <div className="@container/rec">
          <div className="grid grid-cols-[minmax(0,1fr)] gap-5 @min-[52rem]/rec:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <div className="flex min-w-0 flex-col gap-5">
              {breathe && <BreathingCard />}
              <MomentCard />
              {/* One urge form, "Log a moment" (owner, 2026-12-22: "drop the urge
                  mode"; sub-screen review, Recovery items 1 and 2). The two
                  other jobs are a row each. */}
              <DisclosureRow label="Count what happened">
                <Card hideInfo>
                  <DayTallyCard rows={tallyRows} onStep={stepTally} onClear={clearToday} bare />
                </Card>
              </DisclosureRow>
              <DisclosureRow label="Restart my streak">
                <Card hideInfo>
                  <LogResetCard current={stats.current} best={stats.best} totalClean={stats.totalClean} bare />
                </Card>
              </DisclosureRow>
            </div>
            <div className="flex min-w-0 flex-col gap-5">
              {/* The ring: days clean against the next milestone, with the best
                  beside it. It replaced a plain progress bar saying the same. */}
              <StreakRingCard stats={stats} relapsedToday={relapsedToday} startedOn={s.startedOn} />
              <WhatWorksCard log={urgeLog} />
              <RecentCard log={urgeLog} onSeeAll={seeAll} />
              {/* The switch on the page itself, not only in Settings (sub-screen
                  review, Recovery item 9). Display only: the journal keeps
                  the real names (`lib/discreet.ts`). */}
              <div className="flex flex-col gap-1 px-1">
                <label className="flex min-h-11 items-center justify-between gap-3 text-body text-fg-1">
                  <span>Private labels</span>
                  <Switch checked={isDiscreet(data.settings)} onCheckedChange={(on) => setSettings({ discreetRecovery: on })} />
                </label>
                <p className="text-body text-fg-2">Stored on this device only. Private labels hide the names on screen; the journal keeps them.</p>
              </div>
            </div>
          </div>
        </div>
      }
      zone3={
        <div className="mt-2 flex flex-col gap-5">
        {/* THE ONE FULL LIST (sub-screen review, Recovery item 6): Recent
            shows three, its "See all and edit" opens this, and the Win or
            loss panel keeps only the summary. */}
        <div id="recovery-all" className="scroll-mt-24">
          <DisclosureRow label="All moments you logged" count={`${urgeLog.length} logged`} open={allOpen} onOpenChange={setAllOpen}>
            <Card hideInfo><UrgeHistoryCard part="list" /></Card>
          </DisclosureRow>
        </div>
        <div id="recovery-details" className="scroll-mt-24">
          <DisclosureRow label="Patterns and reference" count={`${Object.values(all).filter(Boolean).length} panels`} open={details} onOpenChange={setDetails}>
            <RecoveryReview group={group} onGroup={setGroup} q={q} onQ={setQ} cards={all} />
          </DisclosureRow>
        </div>
        </div>
      }
    />
  </>)
}
