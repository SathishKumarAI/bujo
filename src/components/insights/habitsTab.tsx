import type { ReactNode } from 'react'
import { CalendarBlank, Shield, Target } from '@/components/icons'
import { Card } from '../ui'
import { CheckinTimes, Glance, MoodRows, ShowedUp } from './HabitsCards'
import { onRaised } from '../../lib/colors'
import { MONTHS, WEEKDAY_NAMES, WEEKDAYS } from '../../lib/date'
import { monthlyCompletion, weekdayConsistency } from '../../lib/stats'
import { consistency, CONSISTENCY_LINE } from '../../lib/habitStats'
import { isLimitHabit, moodImpactSplit, streakLeaderboard } from '../../lib/correlations'
import { habitWord } from '../../lib/insightsHabits'
import { completionByHour, totalCheckins } from '../../lib/checkin'
import type { JournalData } from '../../lib/types'

/**
 * INSIGHTS, HABITS TAB (sub-screen review, December 22): eleven panels
 * become seven cards, answer first.
 *
 * | Card id | What it says |
 * |---|---|
 * | `habitglance` | At a glance: this month, perfect days, best weekday, one consistency score for all habits |
 * | `consistency` | Each habit: one bar colour, the percent and Steady, Okay or Low |
 * | `streaks` | "3 days now · best 17", in words |
 * | `activity` | Every day you showed up: four steps of the section colour, a key in words |
 * | `weekday` | By weekday, with the months as one line under it |
 * | `moodhabits` / `moodlimits` | Mood beside the habits you do, and beside the limits you keep |
 * | `checkin` | When you check in; hidden until a check-in has a time |
 *
 * Folded in: Consistency score, Month over month and Perfect days (the glance
 * tiles), Monthly trend (the line under the weekday chart), the 13-week
 * completion heatmap (the activity grid, which now draws habit completion).
 *
 * Owns: what each card says and draws. Does NOT own the arithmetic (`lib/`)
 * or where a card sits (`views/Insights.tsx`, ids in `lib/insightsFilter.ts`).
 * A card with no data is `null`, so the page leaves it out (rule 6).
 * One colour: the section's steps; amber plus a word for what needs care.
 */
export function habitsCards(data: JournalData, today: string): Record<string, ReactNode> {
  const active = data.habits.filter((h) => !h.archived)
  if (active.length === 0) return {}
  const does = active.filter((h) => !isLimitHabit(h))
  const wd = weekdayConsistency(data, 90, today)
  const best = wd.reduce<number | null>((b, r, i) => (r == null ? b : b == null || r > (wd[b] ?? 0) ? i : b), null)
  const months = monthlyCompletion(data, 4, today).filter((m): m is { ym: string; ratio: number } => m.ratio != null)
  const mood = moodImpactSplit(data)
  const hours = completionByHour(data)

  const each = does
    .flatMap((h) => { const pct = consistency(data, [h], today); return pct == null ? [] : [{ h, r: { pct } }] })
    .sort((a, b) => b.r.pct - a.r.pct)
  const streaks = streakLeaderboard(data, today).slice(0, 8)
  const checks = active.some((h) => (h.type ?? 'check') === 'check')

  return {
    habitglance: <Glance data={data} today={today} best={best} wd={wd} />,
    consistency: each.length === 0 ? null : (
      <Card icon={Target} band hideInfo className="h-full" title="Each habit" subtitle={CONSISTENCY_LINE}>
        <ul className="space-y-3">
          {each.map(({ h, r }) => {
            const word = habitWord(r.pct)
            const care = word === 'Low'
            return (
              <li key={h.id} className="grid grid-cols-[minmax(0,8rem)_minmax(0,1fr)_6.5rem] items-center gap-3 text-body">
                <span className="truncate text-fg-1" title={h.name}>{h.name}</span>
                <span className="h-2 overflow-hidden rounded-pill bg-ink-2" aria-hidden="true">
                  <span className={`block h-full rounded-pill ${care ? '' : 'bg-sec-fill'}`} style={{ width: `${r.pct}%`, ...(care ? { background: onRaised('peach') } : null) }} />
                </span>
                <span className="text-right">
                  <span className="num font-medium text-fg-1">{r.pct}%</span>{' '}
                  <span className={care ? '' : 'text-fg-2'} style={care ? { color: onRaised('peach') } : undefined}>{word}</span>
                </span>
              </li>
            )
          })}
        </ul>
      </Card>
    ),
    streaks: streaks.length === 0 ? null : (
      <Card icon={Shield} band hideInfo className="h-full" title="Streaks" subtitle="Days in a row, now and your best">
        <ul className="divide-y divide-line">
          {streaks.map((s) => (
            <li key={s.habitId} className="flex items-center justify-between gap-3 py-3 text-body">
              <span className="min-w-0 truncate text-fg-1">{s.name}</span>
              <span className="shrink-0 text-fg-2">
                <span className="num font-medium text-fg-1">{s.current} {s.current === 1 ? 'day' : 'days'}</span> now · best <span className="num">{s.best}</span>
              </span>
            </li>
          ))}
        </ul>
      </Card>
    ),
    activity: checks ? <ShowedUp data={data} today={today} /> : null,
    weekday: best == null ? null : (
      <Card icon={CalendarBlank} band hideInfo className="h-full" title="By weekday" subtitle={`Last 90 days, best on ${WEEKDAY_NAMES[best]}`}>
        <ul className="flex h-36 items-stretch justify-between gap-2" aria-label="Share of habits done by weekday, last 90 days">
          {wd.map((r, i) => (
            <li key={i} className="flex flex-1 flex-col items-center gap-1">
              <span className="num text-label text-fg-2">{r == null ? 'None' : `${Math.round(r * 100)}%`}</span>
              <span className="flex w-full flex-1 items-end" aria-hidden="true">
                <span
                  className={`w-full rounded-control ${r == null ? 'bg-ink-2' : i === best ? 'bg-sec-fill' : 'bg-sec-mid'}`}
                  style={{ height: r == null ? '100%' : `${Math.max(4, r * 100)}%` }}
                />
              </span>
              <span className={`text-label ${i === best ? 'font-semibold text-fg-1' : 'text-fg-2'}`}>
                {WEEKDAYS[i]}{i === best && <span className="sr-only">, your best day</span>}
              </span>
            </li>
          ))}
        </ul>
        {months.length > 0 && (
          <p className="mt-4 text-body text-fg-2">
            Monthly: {months.map((m) => `${MONTHS[Number(m.ym.slice(5)) - 1]} ${Math.round(m.ratio * 100)}%`).join(', ')}.
          </p>
        )}
      </Card>
    ),
    moodhabits: mood.does.length === 0 ? null : (
      <MoodRows title="Habits you do, and mood" subtitle="Mood on days you did it, against days you did not" rows={mood.does} />
    ),
    moodlimits: mood.limits.length === 0 ? null : (
      <MoodRows title="Limits you keep, and mood" subtitle="Mood on days you stayed under, against days you did not" rows={mood.limits} />
    ),
    checkin: totalCheckins(hours) === 0 ? null : <CheckinTimes hours={hours} />,
  }
}
