import type { Icon as IconGlyph } from '@/components/icons'
import { Barbell, CalendarBlank, CaretRight, Check, ClockCounterClockwise, Clock, ListBullets, TrendDown, TrendUp } from '@/components/icons'
import { Icon } from '@/components/Icon'
import type { ReactNode } from 'react'
import { useJournal } from '../../store'
import type { JournalData } from '../../lib/types'
import { Card } from '../ui'
import { Button } from '../ui/button'
import { useNav } from '../shell/nav'
import { overdueRows, requestSort } from '../plan/overdue'
import { workoutSplitCounts } from '../../lib/stats'
import { taskCompletionByWeek } from '../../lib/viz'
import { MONTHS, fromISODay, todayISO } from '../../lib/date'
import {
  bestWeeks, changeWord, doneSentence, fromFirstData, minutesByWeek, rankKinds, shortDate, taskParts,
} from '../../lib/insightsBodyTasks'

/**
 * INSIGHTS · TRAINING AND TASKS CARDS (sub-screen review, "Insights pages").
 *
 * OWNS: what the Training tab (`body`) and the Tasks tab draw: At a glance,
 * the weekly minutes with the best week marked, the ranked list of what you
 * train, where the tasks stand as one bar, tasks closed each week, and the
 * one action, Sort old tasks. DOES NOT OWN: the arithmetic
 * (`lib/insightsBodyTasks.ts`), which tab holds which card or where it sits
 * (`lib/insightsFilter.ts`, `views/Insights.tsx`), or the sort flow itself
 * (`plan/SortOldTasks.tsx`, opened through `requestSort`).
 *
 * The six rules: At a glance first; cards fill the row; one color (the
 * section's fill, mid and soft steps) and amber with a word for care; names
 * and dates in words; icons, no emoji; a card with no data is null in the
 * map `useBodyTasksCards` returns, so the page draws no wrapper for it and
 * the row's auto-fit grid closes up (a component returning null still left
 * an empty grid cell).
 */
export function useBodyTasksCards(): Record<string, ReactNode> {
  const { data } = useJournal()
  const today = todayISO()
  const weeks = minutesByWeek(data, today)
  const kinds = rankKinds(workoutSplitCounts(data))
  const parts = taskParts(data)
  const trend = fromFirstData(taskCompletionByWeek(data, 12, today), (w) => w.pct != null)
  const overdue = overdueRows(data.entries, today, 'date').length
  const trained = kinds.length > 0
  const hasTasks = parts.total > 0
  return {
    trainglance: trained ? <TrainingGlance data={data} today={today} weeks={weeks} kinds={kinds} /> : null,
    workoutmin: weeks.some((w) => w.minutes > 0) ? <WorkoutMinutesCard weeks={weeks} /> : null,
    workoutsplit: trained ? <WorkoutKindsCard kinds={kinds} /> : null,
    taskglance: hasTasks ? <TasksGlance parts={parts} share={closedShare(taskCompletionByWeek(data, 2, today))} /> : null,
    tasks: hasTasks ? <TaskStandCard p={parts} /> : null,
    taskstrend: trend.filter((w) => w.pct != null).length >= 2 ? <TaskTrendCard weeks={trend} /> : null,
    sortold: overdue > 0 ? <SortOldTasksCard n={overdue} /> : null,
  }
}

type Tile = { icon: IconGlyph; value: string; label: string; sub?: string; care?: boolean }

/** Three to five number tiles that answer the tab's question first. */
function Glance({ icon, tiles }: { icon: IconGlyph; tiles: Tile[] }) {
  return (
    <Card icon={icon} band hideInfo title="At a glance">
      <ul className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(min(100%,11rem),1fr))]">
        {tiles.map((t) => (
          <li key={t.label} className="flex items-start gap-3 rounded-card bg-ink-2 p-4">
            <Icon as={t.icon} size="md" className="mt-1 shrink-0 text-sec-text" />
            <div className="min-w-0">
              <p className={`text-title font-semibold tabular-nums ${t.care ? 'text-peach' : 'text-fg-1'}`}>{t.value}</p>
              <p className="text-body text-fg-1">{t.label}</p>
              {t.sub && <p className={`text-label ${t.care ? 'text-peach' : 'text-fg-2'}`}>{t.sub}</p>}
            </div>
          </li>
        ))}
      </ul>
    </Card>
  )
}

/**
 * Bars as divs, one color: the marked bars in the section's fill with their
 * value written above, the rest in its mid step. The value above is what
 * marks them for a reader who cannot tell the two steps apart.
 */
function Bars({ rows, label }: { rows: { key: string; at: string; value: number | null; marked: boolean; say: string }[]; label: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value ?? 0))
  return (
    <div role="img" aria-label={label}>
      <div className="flex h-48 items-end gap-2">
        {rows.map((r) => (
          <div key={r.key} className="flex h-full min-w-0 flex-1 flex-col justify-end">
            {r.marked && <span className="mb-1 text-center text-label font-medium tabular-nums text-fg-1">{r.say}</span>}
            <div
              className={`w-full rounded-t-control ${r.value == null ? 'bg-line' : r.marked ? 'bg-sec-fill' : 'bg-sec-mid'}`}
              style={{ height: r.value ? `${(r.value / max) * 100}%` : '2px' }}
            />
          </div>
        ))}
      </div>
      <div aria-hidden className="mt-2 flex gap-2">
        {rows.map((r) => <span key={r.key} className="min-w-0 flex-1 truncate text-center text-label text-fg-2">{r.at}</span>)}
      </div>
    </div>
  )
}

const minutes = (n: number) => `${n} min`
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

// ── Training ────────────────────────────────────────────────────────────────

type Weeks = ReturnType<typeof minutesByWeek>
type Kinds = ReturnType<typeof rankKinds>

function TrainingGlance({ data, today, weeks, kinds }: { data: JournalData; today: string; weeks: Weeks; kinds: Kinds }) {
  const sessions = kinds.reduce((n, s) => n + s.count, 0)
  const now = weeks[weeks.length - 1].minutes
  const before = weeks[weeks.length - 2].minutes
  const goal = data.settings.fitnessGoalMin ?? 150
  const first = [...data.workouts, ...(data.pickleball ?? [])].reduce((m, s) => (s.date < m ? s.date : m), today)
  const f = fromISODay(first)
  const since = `Since ${MONTHS[f.getMonth()]}${f.getFullYear() === fromISODay(today).getFullYear() ? '' : ` ${f.getFullYear()}`}`
  const change = changeWord(now, before)
  const tiles: Tile[] = [
    { icon: Clock, value: minutes(now), label: 'This week', sub: now >= goal ? `Target is ${goal}` : `Under the ${goal} target`, care: now < goal },
    { icon: Barbell, value: String(sessions), label: 'Sessions logged', sub: since },
  ]
  if (change) {
    tiles.push({
      icon: change.word === 'Down' ? TrendDown : TrendUp,
      value: change.word === 'Same' ? 'Same' : `${change.word} ${change.pct}%`,
      label: 'Against last week',
      sub: `${before} to ${now} minutes`,
      care: change.word === 'Down',
    })
  }
  return <Glance icon={Barbell} tiles={tiles} />
}

function WorkoutMinutesCard({ weeks }: { weeks: Weeks }) {
  const best = bestWeeks(weeks.map((w) => w.minutes))
  const top = weeks[best[0]].minutes
  const names = best.map((i) => shortDate(weeks[i].start))
  return (
    <Card icon={TrendUp} band hideInfo title="Workout minutes each week" right={<span className="text-label text-fg-2">Last {weeks.length} weeks</span>}>
      <Bars
        label={`Workout minutes per week: ${weeks.map((w) => `${shortDate(w.start)} ${w.minutes}`).join(', ')}`}
        rows={weeks.map((w, i) => ({ key: w.start, at: shortDate(w.start), value: w.minutes, marked: best.includes(i), say: String(w.minutes) }))}
      />
      <p className="mt-4 text-body text-fg-2">
        {best.length === 1 ? `Best week: ${names[0]}, ${top} minutes.` : `Best weeks: ${names.join(', ')}, ${top} minutes each.`}
      </p>
    </Card>
  )
}

function WorkoutKindsCard({ kinds: rows }: { kinds: Kinds }) {
  const nav = useNav()
  const total = rows.reduce((n, r) => n + r.count, 0)
  const max = Math.max(...rows.map((r) => r.count))
  return (
    <Card icon={ListBullets} band hideInfo title="What you do" right={<span className="text-label text-fg-2">{plural(total, 'session', 'sessions')}</span>}>
      <ul className="grid gap-3">
        {rows.map((r, i) => (
          <li key={r.name} className="grid grid-cols-[minmax(0,8rem)_minmax(0,1fr)_3ch] items-center gap-3 text-body">
            <span className="truncate text-fg-1">{r.name}</span>
            <span aria-hidden className="h-2 overflow-hidden rounded-pill bg-ink-2">
              <span className={`block h-full rounded-pill ${i === 0 ? 'bg-sec-fill' : 'bg-sec-mid'}`} style={{ width: `${(r.count / max) * 100}%` }} />
            </span>
            <span className="text-right tabular-nums text-fg-2">{r.count}</span>
          </li>
        ))}
      </ul>
      <Button variant="ghost" className="mt-3 min-h-11 gap-2 px-0 text-sec-text" onClick={() => nav('history')}>
        <Icon as={ClockCounterClockwise} size="sm" />See every session in History
      </Button>
    </Card>
  )
}

// ── Tasks ───────────────────────────────────────────────────────────────────

/** The last two calendar weeks of `taskCompletionByWeek`, this one last. */
function closedShare(weeks: ReturnType<typeof taskCompletionByWeek>) {
  const [prev, now] = weeks.slice(-2)
  return { now: now?.pct ?? null, prev: prev?.pct ?? null }
}

function TasksGlance({ parts: p, share }: { parts: ReturnType<typeof taskParts>; share: ReturnType<typeof closedShare> }) {
  const tiles: Tile[] = [
    { icon: Check, value: String(p.done), label: 'Done' },
    { icon: ListBullets, value: String(p.open), label: 'Open' },
    { icon: CaretRight, value: String(p.moved), label: 'Moved to a later day' },
  ]
  if (share.now != null) {
    const down = share.prev != null && share.now < share.prev
    tiles.push({
      icon: down ? TrendDown : TrendUp,
      value: `${share.now}%`,
      label: 'Closed this week',
      sub: share.prev == null ? undefined : `${share.prev}% the week before${down ? ', down' : ''}`,
      care: down,
    })
  }
  return <Glance icon={Check} tiles={tiles} />
}

/** The ring as one bar in three parts, with a key in words and counts. */
function TaskStandCard({ p }: { p: ReturnType<typeof taskParts> }) {
  const parts = [
    { name: 'Done', n: p.done, fill: 'bg-sec-fill' },
    { name: 'Open', n: p.open, fill: 'bg-sec-mid' },
    { name: 'Moved', n: p.moved, fill: 'bg-sec-soft' },
  ]
  return (
    <Card icon={ListBullets} band hideInfo title={`Where ${plural(p.total, 'task stands', 'tasks stand')}`}>
      <div role="img" aria-label={parts.map((x) => `${x.name} ${x.n}`).join(', ')} className="flex h-4 gap-1 overflow-hidden rounded-pill">
        {parts.filter((x) => x.n > 0).map((x) => <span key={x.name} className={`h-full ${x.fill}`} style={{ flexGrow: x.n }} />)}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-body">
        {parts.map((x) => (
          <li key={x.name} className="inline-flex items-center gap-2">
            <span aria-hidden className={`size-3 rounded-control border border-line-strong ${x.fill}`} />
            <span className="text-fg-1">{x.name}</span>
            <span className="tabular-nums text-fg-2">{x.n}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-body text-fg-2">
        {doneSentence(p.done, p.total)}
        {p.dropped > 0 && ` ${plural(p.dropped, 'dropped task is', 'dropped tasks are')} not counted.`}
      </p>
    </Card>
  )
}

/** From the first week with tasks: no row of empty weeks before it. */
function TaskTrendCard({ weeks }: { weeks: ReturnType<typeof taskCompletionByWeek> }) {
  const best = bestWeeks(weeks.map((w) => w.pct))
  return (
    <Card icon={TrendUp} band hideInfo title="Tasks closed each week" right={<span className="text-label text-fg-2">Share of that week's tasks</span>}>
      <Bars
        label={`Share of tasks closed per week: ${weeks.map((w) => `${shortDate(w.start)} ${w.pct == null ? 'no tasks' : `${w.pct} percent`}`).join(', ')}`}
        rows={weeks.map((w, i) => ({ key: w.start, at: shortDate(w.start), value: w.pct, marked: best.includes(i), say: `${w.pct}%` }))}
      />
    </Card>
  )
}

/** The one action that helps: opens Plan's Sort old tasks flow. */
function SortOldTasksCard({ n }: { n: number }) {
  const nav = useNav()
  return (
    <Card icon={CalendarBlank} band hideInfo title={`${plural(n, 'task is', 'tasks are')} overdue`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-body text-fg-2">Sort them one at a time. Every choice can be undone.</p>
        <Button variant="primary" className="min-h-11 gap-2" onClick={() => { requestSort(); nav('plan') }}>
          <Icon as={CaretRight} size="sm" />Sort old tasks
        </Button>
      </div>
    </Card>
  )
}
