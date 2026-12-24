import { useMemo, type ReactNode } from 'react'
import { CalendarBlank } from '@/components/icons'
import { Card } from '../ui'
import { CardDeck, SectionRail, SPAN_PANEL, StatGrid } from '../page'
import { useStickyState } from '../../lib/useStickyState'
import { addDays, dayDiff } from '../../lib/date'
import type { CyclePoint } from '../../lib/types'
import type { CycleAnalysis } from '../../lib/ovulation'
import { detectOvulation } from '../../lib/ovulation'
import { driveByPhase, drivePeak, flagPatternByDay, phaseBands, phaseOf, type CycleSpan } from '../../lib/cycleInsights'
import { insights, moodByPhase, patternGrid, type Align, type AlignedCycle } from '../../lib/cyclePatterns'
import { feelingNotes, feelingsByPhase } from '../../lib/cycleFeelings'
import {
  CYCLE_CARDS, CYCLE_GROUPS, DECK_GROUPS, DEFAULT_GROUP, GROUP_BLURB, GROUP_LABEL, panelsIn, type CycleGroup,
} from '../../lib/cycleCards'
import type { Track } from '../../lib/cycleDay'
import { CycleDataCard } from './CycleDataCard'
import { CycleHistoryChart } from './CycleHistoryChart'
import { CycleWheel } from './CycleWheel'
import { DayLog } from './DayLog'
import { DriveByPhase } from './DriveByPhase'
import { FeelingsCard } from './FeelingsCard'
import { FertileWindow } from './FertileWindow'
import { FlagLegend } from './FlagLegend'
import { FoodCard, PhasesCard } from './Guide'
import { LutealCard } from './LutealCard'
import { Manual } from './Manual'
import { MoodByPhase } from './MoodByPhase'
import { PatternGrid } from './PatternGrid'
import { PhaseFoodCard } from './PhaseFoodCard'
import { SymptomPattern } from './SymptomPattern'

/**
 * CYCLE DETAILS · the panels the new page has no place for yet.
 *
 * Owns: the rail of leftover cards under "Cycle details" at the bottom of the
 * Cycle page. Does not own the page above it (`views/Cycle.tsx`).
 *
 * The brief (docs/Cadence-Cycle-Page-for-Claude-Code.md, Part 2) removes this
 * fold "once everything useful in them has a place above" and says to ask
 * before deleting what is left. These cards have no place above, so they stay
 * here, listed for the owner: the phase ring, this phase's food, cycle
 * lengths, feelings and drive by phase, the fertile window explained, luteal
 * lengths, the pattern grid (it also aligns on ovulation), the full log, the
 * guide and the manual. The temperature chart, the symptom pattern and "What
 * you are tracking for" moved up and are no longer here.
 *
 * `lib/cycleCards.ts` is the registry and `views/Cycle.test.tsx` binds it to
 * what renders, in both directions.
 */
export function CycleDetails({ log, unit, today, track, phone, analysis, history, length, day, goal, onPickDay }: {
  log: CyclePoint[]
  unit: 'F' | 'C'
  today: string
  track: Track
  phone: boolean
  analysis: CycleAnalysis
  history: CycleSpan[]
  length: number | null
  day: number | null
  goal: 'understand' | 'conceive'
  /** A row in "Your log" shows that day in the form at the top. */
  onPickDay: (date: string) => void
}) {
  const [group, setGroup] = useStickyState<CycleGroup>('cycle.group', DEFAULT_GROUP, CYCLE_GROUPS)
  const [align, setAlign] = useStickyState<Align>('cycle.align', 'period', ['period', 'ovulation'])
  const starts = useMemo(() => history.map((c) => c.start), [history])
  const detectedDay = analysis.current.earliestDay
  const detectedTo = analysis.current.latestDay

  const alignedCycles = useMemo<AlignedCycle[]>(() => starts.map((start, i) => {
    const next = starts[i + 1]
    const slice = log.filter((e) => e.date >= start && (next ? e.date < next : true))
    return { start, end: next ?? addDays(today, 1), ovulation: detectOvulation(slice, unit, next).date }
  }), [log, starts, today, unit])
  const grid = useMemo(() => patternGrid(log, alignedCycles, align), [log, alignedCycles, align])
  const gridInsights = useMemo(() => insights(grid, length), [grid, length])
  const phaseOfDate = useMemo(() => (date: string) => {
    const start = [...starts].reverse().find((sx) => sx <= date)
    if (!start) return null
    return phaseOf(dayDiff(start, date) + 1, length, detectedDay, detectedTo).label
  }, [starts, length, detectedDay, detectedTo])
  const feelings = useMemo(() => feelingsByPhase(log, phaseOfDate, ['Menstrual', 'Follicular', 'Ovulation window', 'Luteal']), [log, phaseOfDate])
  const feelingLines = useMemo(() => feelingNotes(feelings), [feelings])
  const phaseRows = useMemo(() => moodByPhase(log, phaseOfDate), [log, phaseOfDate])
  const bands = useMemo(() => phaseBands(length, detectedDay, detectedTo), [length, detectedDay, detectedTo])
  const drive = useMemo(() => driveByPhase(log, today, length), [log, today, length])
  const peak = useMemo(() => drivePeak(drive), [drive])
  const pattern = useMemo(() => flagPatternByDay(log, today), [log, today])
  const phase = day != null ? phaseOf(day, length, detectedDay, detectedTo) : null
  const finished = history.filter((c) => !c.current)
  const cycleDayOf = (date: string) => {
    const start = [...starts].reverse().find((s) => s <= date)
    if (!start) return null
    const n = dayDiff(start, date) + 1
    return n > 0 && n <= 60 ? n : null
  }
  const avg = length ?? 28

  const cards: Record<string, ReactNode> = {
    wheel: (
      <Card band enlargeable title="Where you are" subtitle={`Your four phases, sized by your own ${avg}-day average`} hideInfo>
        <CycleWheel day={day} length={avg} bands={bands} />
      </Card>
    ),
    phasefood: (
      <Card band title="This phase" subtitle="What tends to help in each phase, and which one you are in" hideInfo>
        <PhaseFoodCard phase={phase?.label ?? null} goal={goal} />
      </Card>
    ),
    length: (
      <Card icon={CalendarBlank} band enlargeable title="Cycle length" subtitle={`Your last ${finished.length} finished ${finished.length === 1 ? 'cycle' : 'cycles'}, against the 21 to 35 day range`} hideInfo>
        <CycleHistoryChart history={history} average={length} />
      </Card>
    ),
    feelings: (
      <Card band enlargeable title="Desire, mood, energy & cravings" subtitle="Your logged mood, energy, drive and cravings, averaged by phase" hideInfo>
        {feelingLines.length > 0 && (
          <ul className="mb-4 space-y-1">{feelingLines.map((l) => <li key={l.key} className="text-body text-fg-1">{l.text}</li>)}</ul>
        )}
        <FeelingsCard series={feelings} />
      </Card>
    ),
    drivephase: (
      <Card band enlargeable title="Drive through the cycle" subtitle="Your drive ratings, averaged over each phase of every cycle" hideInfo>
        <DriveByPhase rows={drive} peak={peak} />
      </Card>
    ),
    moodphase: (
      <Card band enlargeable title="Mood & energy by phase" subtitle="Mood and energy you logged, averaged over each phase" hideInfo>
        <MoodByPhase rows={phaseRows} />
      </Card>
    ),
    fertile: (
      <Card band title="Ovulation & the fertile window" subtitle="Where the window sits, and what each of the two signs tells you" hideInfo>
        <FertileWindow bands={bands} length={avg} fertileFrom={analysis.current.fertileFrom} fertileTo={analysis.current.fertileTo} />
      </Card>
    ),
    luteal: (
      <Card band enlargeable title="Your luteal length" subtitle="Shift to period, cycle by cycle" hideInfo>
        <LutealCard lengths={analysis.lutealLengths} />
      </Card>
    ),
    grid: (
      <Card band enlargeable title="What lands on which day" subtitle="Every cycle you have logged, folded onto one axis" hideInfo>
        {gridInsights.length > 0 && (
          <ul className="mb-3 space-y-1">{gridInsights.map((i) => <li key={i.key} className="text-body text-fg-1">{i.text}</li>)}</ul>
        )}
        <PatternGrid grid={grid} onAlign={setAlign} avgLength={length} />
      </Card>
    ),
    symptoms: (
      <Card band enlargeable title="Symptom pattern" subtitle="Which cycle day each flag tends to land on" hideInfo>
        <SymptomPattern pattern={pattern} />
      </Card>
    ),
    log: (
      <Card band hideInfo>
        <p className="mb-2 text-label font-medium text-fg-1">Everything you logged</p>
        <DayLog entries={log} unit={unit} cycleDayOf={cycleDayOf} today={today} selected="" onPick={onPickDay} />
        <div className="mt-4"><FlagLegend /></div>
      </Card>
    ),
    data: <CycleDataCard />,
    phases: <PhasesCard />,
    food: <FoodCard />,
    manual: <Manual section={null} />,
  }

  /** Same predicate for what renders and what the rail counts. Fertility
   *  panels follow "I am tracking", so a period-only person never sees them. */
  const idsIn = (g: CycleGroup) => CYCLE_CARDS.filter((c) => c.group === g && cards[c.id]
    && !(phone && c.chart) && !(track !== 'fertility' && c.group === 'fertility'))
  const groups = CYCLE_GROUPS.filter((g) => idsIn(g).length > 0)
  const open = groups.includes(group) ? group : DEFAULT_GROUP
  const shown = idsIn(open)

  return (
    <div className="@container/page mt-4">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-x-8 gap-y-3 @4xl/page:grid-cols-[11rem_minmax(0,1fr)]">
        <SectionRail
          label="Cycle sections"
          groups={groups.map((g) => ({ id: g, label: GROUP_LABEL[g], count: idsIn(g).reduce((n, c) => n + panelsIn(c), 0) }))}
          value={open}
          onChange={(id) => setGroup((id as CycleGroup | null) ?? DEFAULT_GROUP)}
        />
        <div className="@container/page min-w-0">
          <section data-domain={open}>
            <div className={phone ? 'sr-only' : 'mb-3 flex flex-wrap items-baseline gap-x-3 border-b border-line pb-2'}>
              <h2 className="text-heading font-medium text-fg-1">{GROUP_LABEL[open]}</h2>
              <p className="text-label text-fg-2">{GROUP_BLURB[open]}</p>
              <span className="num ml-auto text-label text-fg-3">{shown.length}</span>
            </div>
            {DECK_GROUPS.includes(open) ? (
              <CardDeck
                label={`${GROUP_LABEL[open]} cards`}
                items={shown.map((c) => ({ key: c.id, title: c.title, node: <div data-card={c.id} className="min-w-0">{cards[c.id]}</div> }))}
              />
            ) : (
              <StatGrid steps="pair">
                {shown.map((c) => (
                  <div key={c.id} data-card={c.id} className={c.wide ? `min-w-0 ${SPAN_PANEL}` : 'min-w-0'}>{cards[c.id]}</div>
                ))}
              </StatGrid>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
