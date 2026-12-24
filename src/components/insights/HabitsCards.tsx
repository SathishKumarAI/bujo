import { useState } from 'react'
import { CalendarBlank, Clock, Shield, Smiley, Target, TrendUp } from '@/components/icons'
import { Card } from '../ui'
import { Seg } from '../ui/seg'
import { DayGrid, type DayCell } from '../ui/day-grid'
import { GlanceTiles, type GlanceTile } from './GlanceTiles'
import { onRaised } from '../../lib/colors'
import { addDays, fromISODay, MONTHS, prettyDay, WEEKDAY_NAMES } from '../../lib/date'
import { dayCompletion, monthlyCompletion } from '../../lib/stats'
import { consistency, CONSISTENCY_LINE, perfectDayStats } from '../../lib/habitStats'
import type { MoodImpact } from '../../lib/correlations'
import { DAY_STEPS, dayStep } from '../../lib/insightsHabits'
import { fmtHour, peakHour } from '../../lib/checkin'
import type { JournalData } from '../../lib/types'

/** The Habits tab's cards that hold state or take their rows as props; `habitsTab.tsx` decides which are drawn. */
export function Glance({ data, today, best, wd }: { data: JournalData; today: string; best: number | null; wd: (number | null)[] }) {
  const [prev, cur] = monthlyCompletion(data, 2, today)
  const perfect = perfectDayStats(data, today)
  const score = consistency(data, data.habits.filter((h) => !h.archived), today)
  const tiles: GlanceTile[] = []
  if (cur.ratio != null) {
    const pct = Math.round(cur.ratio * 100)
    const was = prev.ratio == null ? null : Math.round(prev.ratio * 100)
    const last = MONTHS[Number(prev.ym.slice(5)) - 1]
    const d = was == null ? 0 : pct - was
    tiles.push({
      key: 'done', icon: TrendUp, value: `${pct}%`, label: 'Habits done this month',
      detail: was == null ? `So far in ${MONTHS[Number(cur.ym.slice(5)) - 1]}` : d === 0 ? `Same as ${last}` : `${d > 0 ? 'Up' : 'Down'} ${Math.abs(d)} ${Math.abs(d) === 1 ? 'point' : 'points'} on ${last}`,
      care: d < 0,
    })
  }
  tiles.push({
    key: 'perfect', icon: Shield, value: String(perfect.total), label: 'Perfect days',
    detail: `In the last 90 days${perfect.streak > 0 ? `, ${perfect.streak} in a row now` : ''}`,
  })
  if (best != null) tiles.push({ key: 'best', icon: CalendarBlank, value: WEEKDAY_NAMES[best], label: 'Your best day', detail: `${Math.round((wd[best] ?? 0) * 100)}% done` })
  if (score != null) tiles.push({ key: 'score', icon: Target, value: `${score}%`, label: 'Consistency', detail: CONSISTENCY_LINE })
  return (
    <Card icon={TrendUp} band hideInfo title="At a glance">
      <GlanceTiles row label="Habits at a glance" tiles={tiles} />
    </Card>
  )
}

/* The four steps of the section colour: the empty ground, the mid step mixed
   into the card, the mid step, and the fill step (deep on light themes, the
   light tint on dark ones, so All is always the strongest). */
const STEP_BG = [
  'var(--color-ink-2)',
  'color-mix(in oklab, var(--color-sec-mid) 45%, var(--color-card))',
  'var(--color-sec-mid)',
  'var(--color-sec-fill)',
]

const RANGES = [{ value: 13, label: '3 months' }, { value: 26, label: '6 months' }, { value: 52, label: '1 year' }] as const

/** Every day you showed up: share of habits done each day, in four steps. */
export function ShowedUp({ data, today }: { data: JournalData; today: string }) {
  const [weeks, setWeeks] = useState<number>(26)
  const start = addDays(today, -(weeks * 7 - 1))
  const first = addDays(start, -fromISODay(start).getDay())
  const days: DayCell[] = []
  for (let d = first; d <= today; d = addDays(d, 1)) {
    const c = dayCompletion(data, d, today)
    const step = dayStep(c.ratio)
    days.push({
      date: d,
      level: step,
      title: `${prettyDay(d)}: ${c.ratio == null ? 'nothing scheduled' : `${c.done} of ${c.total} habits`}`,
    })
  }
  const names = [...new Set(days.map((d) => d.date.slice(0, 7)))].map((ym) => MONTHS[Number(ym.slice(5)) - 1])
  const short = weeks > 26
  return (
    <Card
      icon={CalendarBlank}
      band
      hideInfo
      className="h-full"
      title="Every day you showed up"
      subtitle="Share of your habits done each day"
      right={<Seg label="Range" value={weeks} onChange={(v) => { if (v != null) setWeeks(v) }} options={RANGES} />}
    >
      <DayGrid days={days} fluid colorFor={(c) => STEP_BG[c.level] ?? STEP_BG[3]} label={`Habits done each day, ${days.length} days`} />
      <div className="mt-2 flex justify-between gap-1 text-label text-fg-2" aria-hidden="true">
        {names.map((n, i) => <span key={i}>{short ? n.slice(0, 3) : n}</span>)}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-label text-fg-2" aria-label="Key">
        {DAY_STEPS.map((s, i) => (
          <li key={s} className="flex items-center gap-2">
            <span aria-hidden="true" className="size-3 rounded-[2px]" style={{ background: STEP_BG[i] }} />
            {s}
          </li>
        ))}
      </ul>
    </Card>
  )
}

export function MoodRows({ title, subtitle, rows }: { title: string; subtitle: string; rows: MoodImpact[] }) {
  return (
    <Card icon={Smiley} band hideInfo className="h-full" title={title} subtitle={subtitle}>
      <ul className="divide-y divide-line">
        {rows.map((r) => (
          <li key={r.habitId} className="flex items-center justify-between gap-3 py-3 text-body">
            <span className="min-w-0 truncate">
              <span className="font-medium text-fg-1">{r.name}</span> <span className="num text-fg-2">{r.doneDays} days</span>
            </span>
            <span className="num shrink-0 font-medium" style={r.lift < 0 ? { color: onRaised('peach') } : undefined}>
              {r.lift === 0 ? 'Same' : `${r.lift > 0 ? 'Up' : 'Down'} ${Math.abs(r.lift)}`}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-label text-fg-2">These go together. One does not prove the other.</p>
    </Card>
  )
}

/** Habit check-ins by hour of day, the peak hour in the fill step. */
export function CheckinTimes({ hours }: { hours: number[] }) {
  const peak = peakHour(hours)
  const max = Math.max(1, ...hours)
  return (
    <Card icon={Clock} band hideInfo className="h-full" title="When you check in" subtitle={peak != null ? `Most often around ${fmtHour(peak)}` : 'Habit check-ins by hour of day'}>
      <div className="flex h-28 items-end gap-px" role="img" aria-label={`Bar chart of habit check-ins by hour of day${peak != null ? `, most around ${fmtHour(peak)}` : ''}`}>
        {hours.map((c, h) => (
          <div key={h} className="flex h-full flex-1 flex-col items-center justify-end" title={`${fmtHour(h)}, ${c} check-in${c === 1 ? '' : 's'}`}>
            <div className={`w-full rounded-sm ${h === peak ? 'bg-sec-fill' : c ? 'bg-sec-mid' : 'bg-ink-2'}`} style={{ height: `${Math.max(c ? 6 : 2, (c / max) * 100)}%` }} />
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-label text-fg-2">
        <span>12am</span><span>6am</span><span>12pm</span><span>6pm</span><span>11pm</span>
      </div>
    </Card>
  )
}
