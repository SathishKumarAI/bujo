import { useEffect, useState } from 'react'
import { isScheduledOn } from '../lib/schedule'
import { useJournal } from '../store'
import { fromISODay, monthDays, prettyDay, prettyMonth, todayISO, weekColumn, weekdayLabels } from '../lib/date'
import { Card } from '../components/ui'
import { Button } from '../components/ui/button'
import { Page, useCursor } from '../components/shell/Page'
import { PageHeaderSlot } from '../components/shell/PageHeaderSlot'
import { useNav } from '../components/shell/nav'
import { DisclosureRow } from '../components/page/DisclosureRow'
import { useDevice } from '../components/shell/device'
import { AboutMonth } from '../components/monthly/AboutMonth'
import { cat, onRaised } from '../lib/colors'
import { bulletTypeBreakdown, entriesPerDay, journalingStreak, monthlyEntryCounts, taskCompletion, weekdayActivity } from '../lib/bullets'
import { habitDoneOn } from '../lib/stats'

const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

/** Mood said in a word, so the tint is never the only sign (round two brief). */
function moodWord(mood: number | null | undefined) {
  return mood == null ? null : mood >= 7 ? 'Good' : mood >= 4 ? 'Okay' : 'Low'
}

/** No month on a phone (owner, 2026-11-14, COD-590): a phone that lands here goes to Plan. */
export function Monthly() {
  const phone = useDevice() === 'mobile'
  const nav = useNav()
  useEffect(() => { if (phone) nav('plan') }, [phone, nav])
  return phone ? null : <MonthlyPage />
}

/**
 * PLAN · MONTH (round two redesign): look back at a month at a glance.
 *
 * OWNS: the month's status line (in the colored header), the calendar, the
 * picked day's details, and the folded month analytics.
 * DOES NOT OWN: place, goals and photo (`monthly/AboutMonth.tsx`).
 *
 * The summary strip of five colored numbers and three tags is one status
 * line; tags live in Collections. A day cell writes its mood (Good, Okay,
 * Low) and one entry count, so its meaning no longer rests on color; the
 * colored dots and the habit bar went (habits stay in the cell's name and the
 * day card). A tap picks the day; "Open this day" opens it.
 */
function MonthlyPage() {
  const { data } = useJournal()
  const { month: ym, setDay } = useCursor()
  const nav = useNav()
  const today = todayISO()
  const [picked, setPicked] = useState<string | null>(null)
  const days = monthDays(ym)
  const weekStart = data.settings.weekStart ?? 0
  const firstWeekday = weekColumn(days[0], weekStart)
  // The day beside the calendar: the one you picked, else today when it is in
  // this month, else the first of the month.
  const shown = picked && picked.startsWith(ym) ? picked : today.startsWith(ym) ? today : days[0]

  function dayEvents(d: string) {
    return data.entries.filter((e) => e.date === d)
  }
  const moodOn = (d: string) => data.metrics.find((m) => m.date === d)?.mood

  // Habit progress for a day: done / scheduled, using the shared habitDoneOn
  // helper so numeric (count/timer/rating) habits — which log to habitValues,
  // not habitLog — count toward completion and can reach 100% (BUJO-207).
  function habitProgress(d: string): { done: number; total: number } {
    const scheduled = data.habits.filter(
      (h) => !h.archived && isScheduledOn(h, d),
    )
    const done = scheduled.filter((h) => habitDoneOn(data, h, d)).length
    return { done, total: scheduled.length }
  }

  // ── This month, said once in the header ─────────────────────────────
  const monthEntries = data.entries.filter((e) => e.date.startsWith(ym) && !e.collection)
  const tasks = monthEntries.filter((e) => e.type === 'task' && e.status !== 'dropped')
  const tasksDone = tasks.filter((e) => e.status === 'done').length
  const monthMetrics = data.metrics.filter((m) => m.date.startsWith(ym))
  const moods = monthMetrics.map((m) => m.mood).filter((v): v is number => v != null)
  const moodAvg = moods.length ? Math.round(moods.reduce((a, b) => a + b, 0) / moods.length) : null
  const status = [
    `${monthEntries.length} ${monthEntries.length === 1 ? 'entry' : 'entries'}`,
    `${tasksDone} of ${tasks.length} tasks done`,
    moodAvg == null ? 'no mood rated' : `average mood ${moodAvg} of 10`,
  ].join(', ') + '.'

  // ── Month analytics, folded at the foot (the brief moves it to Insights) ──
  const perDay = entriesPerDay(monthEntries, days[0], days[days.length - 1])
  const maxPerDay = Math.max(1, ...perDay.map((p) => p.count))
  const mix = bulletTypeBreakdown(monthEntries)
  const completion = taskCompletion(monthEntries)
  const weekdays = weekdayActivity(monthEntries)
  const maxWeekday = Math.max(1, ...weekdays.map((w) => w.count))
  const busiestWeekday = weekdays.reduce((a, b) => (b.count > a.count ? b : a))
  const streak = journalingStreak(data.entries, today)
  const monthlyCounts = monthlyEntryCounts(data.entries, ym, 12)
  const maxMonthly = Math.max(1, ...monthlyCounts.map((m) => m.count))
  const monthlyTotal = monthlyCounts.reduce((a, b) => a + b.count, 0)
  const TYPE_META = [
    { key: 'task' as const, label: 'tasks', glyph: '·', color: 'green', n: mix.task },
    { key: 'event' as const, label: 'events', glyph: '○', color: 'blue', n: mix.event },
    { key: 'note' as const, label: 'notes', glyph: '–', color: 'sec', n: mix.note },
  ]

  const shownItems = dayEvents(shown)
  const shownMood = moodOn(shown)
  const shownHabits = habitProgress(shown)
  const dt = fromISODay(shown)

  return (
    <Page width="wide" className="gap-5 sm:gap-5">
      <PageHeaderSlot status={status} />

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card hideInfo title="Calendar">
          <p className="mb-3 text-label text-fg-2">Mood is written as Good, Okay or Low. The number is how many entries the day has.</p>
          <div className="grid grid-cols-7 gap-1.5 text-label">
            {weekdayLabels(weekStart).map((w) => <div key={w} className="pb-1 text-center text-fg-2">{w}</div>)}
            {Array.from({ length: firstWeekday }).map((_, i) => <div key={`pad${i}`} />)}
            {days.map((d) => {
              const n = dayEvents(d).length
              const isToday = d === today
              const mood = moodOn(d)
              const word = moodWord(mood)
              const h = habitProgress(d)
              const label = [
                prettyDay(d),
                isToday ? 'today' : null,
                `${n} ${n === 1 ? 'entry' : 'entries'}`,
                mood != null ? `mood ${word}, ${mood} of 10` : null,
                h.total > 0 && d <= today ? `${h.done} of ${h.total} habits` : null,
              ].filter(Boolean).join(', ')
              const ring = isToday ? 'outline-2 -outline-offset-2 outline-sec-text' : d === shown ? 'outline-2 -outline-offset-2 outline-fg-2' : ''
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => setPicked(d)}
                  aria-label={label}
                  aria-current={isToday ? 'date' : undefined}
                  aria-pressed={d === shown}
                  className={`flex min-h-20 flex-col rounded-[0.75rem] p-2 text-left ${ring} ${mood == null ? 'bg-ink-2' : ''}`}
                  // The calibrated 13% wash ('22'); the text on it is fg-1, never the accent.
                  style={mood == null ? undefined : { background: `${cat(mood >= 7 ? 'green' : mood >= 4 ? 'yellow' : 'red')}22` }}
                >
                  <span className="flex flex-wrap items-baseline justify-between gap-x-1">
                    <span className="text-body font-semibold text-fg-1">{Number(d.slice(8))}</span>
                    {word && <span className="text-label text-fg-1">{word}</span>}
                  </span>
                  {n > 0 && <span className="mt-auto text-label text-fg-2">{n}</span>}
                </button>
              )
            })}
          </div>
        </Card>

        <div className="grid gap-5">
          <Card hideInfo title={`${WEEKDAY_NAMES[dt.getDay()]} ${dt.getDate()}`} right={shown === today ? <span className="text-body text-fg-2">Today</span> : undefined}>
            <ul className="space-y-1 text-body text-fg-1">
              <li>{shownItems.length} {shownItems.length === 1 ? 'entry' : 'entries'}. {shownMood == null ? 'Mood not rated.' : `Mood ${moodWord(shownMood)}, ${shownMood} of 10.`}</li>
              {shownHabits.total > 0 && shown <= today && <li>{shownHabits.done} of {shownHabits.total} habits done.</li>}
            </ul>
            {shownItems.length > 0 && (
              <ul className="mt-2 space-y-1">
                {shownItems.slice(0, 5).map((e) => (
                  <li key={e.id} className={`text-body ${e.status === 'done' || e.status === 'dropped' ? 'text-fg-2 line-through' : 'text-fg-1'}`}>{e.text}</li>
                ))}
                {shownItems.length > 5 && <li className="text-label text-fg-2">{shownItems.length - 5} more</li>}
              </ul>
            )}
            <Button className="mt-4 w-full" size="lg" onClick={() => { setDay(shown); nav('today') }}>Open this day</Button>
          </Card>
          <AboutMonth ym={ym} />
        </div>
      </div>

      {/* Month analytics · deep charts, closed on every visit (sub-screen
          review: it was found open, and it is read, not used every day) */}
      {(monthEntries.length > 0 || monthlyTotal > 0) && (
        <DisclosureRow className="mt-6" label="Month analytics" count="Month pulse and the last 12 months">
            <>
      {/* Month pulse · entry rhythm, bullet-type mix, task completion */}
      {monthEntries.length > 0 && (
        <Card band title="Month pulse" subtitle="The shape of this month — when you logged, what you logged, what got done"
          help="A read-only snapshot of the current month. The sparkline is entries per day (taller = busier). The mix is your task/event/note balance, and the bar is the share of this month's tasks you've completed.">
          <div className="grid gap-5 sm:grid-cols-[2fr_1fr]">
            {/* Entries-per-day sparkline */}
            <div>
              <div className="mb-1.5 flex items-baseline justify-between text-label text-fg-2">
                <span>Entries per day</span>
                <span>peak <b style={{ color: onRaised('sec') }}>{maxPerDay}</b></span>
              </div>
              <div className="flex h-16 items-end gap-px" role="img" aria-label={`Entries per day across ${prettyMonth(ym)}: peak ${maxPerDay}`}>
                {perDay.map((p) => (
                  <div
                    key={p.date}
                    className="flex-1 rounded-t-sm"
                    title={`${p.date}: ${p.count} entr${p.count === 1 ? 'y' : 'ies'}`}
                    style={{
                      height: `${Math.max(p.count ? 8 : 2, (p.count / maxPerDay) * 100)}%`,
                      background: p.date === today ? cat('sec') : p.count ? cat('blue') : cat('surface0'),
                    }}
                  />
                ))}
              </div>
            </div>
            {/* Bullet-type mix + completion */}
            <div className="space-y-3">
              <div>
                <div className="mb-1 text-label text-fg-2">Bullet mix</div>
                <div className="flex flex-wrap gap-3 text-body">
                  {TYPE_META.map((t) => (
                    <span key={t.key} className="inline-flex items-baseline gap-1">
                      <span style={{ color: onRaised(t.color) }}>{t.glyph}</span>
                      <b style={{ color: onRaised(t.color) }}>{t.n}</b>
                      <span className="text-fg-2">{t.label}</span>
                    </span>
                  ))}
                </div>
              </div>
              <div>
                <div className="mb-1 flex items-baseline justify-between text-label text-fg-2">
                  <span>Tasks done</span>
                  <span><b style={{ color: onRaised('green') }}>{completion.done}/{completion.total}</b>{completion.total > 0 && ` · ${Math.round(completion.rate * 100)}%`}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-pill bg-ink-2">
                  <div className="h-full rounded-pill" style={{ width: `${Math.round(completion.rate * 100)}%`, background: cat('green') }} />
                </div>
              </div>
            </div>
          </div>

          {/* Logging rhythm by weekday + journaling streak */}
          <div className="mt-5 grid gap-5 border-t border-line pt-4 sm:grid-cols-[2fr_1fr]">
            <div>
              <div className="mb-1.5 flex items-baseline justify-between text-label text-fg-2">
                <span>By weekday</span>
                <span>busiest <b style={{ color: onRaised('sapphire') }}>{busiestWeekday.count > 0 ? busiestWeekday.label : '—'}</b></span>
              </div>
              <div className="flex items-end gap-1.5" role="img" aria-label={`Entries by weekday this month; busiest is ${busiestWeekday.label}`}>
                {weekdays.map((w) => (
                  <div key={w.weekday} className="flex flex-1 flex-col items-center gap-1">
                    <div className="flex h-12 w-full items-end">
                      <div
                        className="w-full rounded-t-sm"
                        title={`${w.label}: ${w.count} entr${w.count === 1 ? 'y' : 'ies'}`}
                        style={{
                          height: `${Math.max(w.count ? 8 : 2, (w.count / maxWeekday) * 100)}%`,
                          background: w.count ? cat(w.weekday === 0 || w.weekday === 6 ? 'peach' : 'sapphire') : cat('surface0'),
                        }}
                      />
                    </div>
                    <span className="text-micro text-fg-2">{w.label[0]}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="flex flex-col justify-center gap-2">
              <div>
                <div className="text-label text-fg-2">Current streak</div>
                <div className="text-heading font-medium" style={{ color: onRaised(streak.current > 0 ? 'green' : 'overlay0') }}>
                  {streak.current} day{streak.current === 1 ? '' : 's'}
                </div>
              </div>
              <div>
                <div className="text-label text-fg-2">Longest streak</div>
                <div className="text-heading font-medium" style={{ color: onRaised('sec') }}>
                  {streak.longest} day{streak.longest === 1 ? '' : 's'}
                </div>
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Trailing year · entries per month over the last 12 months */}
      {monthlyTotal > 0 && (
        <Card band title="Entries per month" subtitle="Your journaling rhythm over the last 12 months"
          help="Each bar is one month's total entries, ending with the month you're viewing. Use it to spot busy seasons and quiet stretches across the year.">
          <div className="mb-1.5 flex items-baseline justify-between text-label text-fg-2">
            <span>Last 12 months</span>
            <span><b style={{ color: onRaised('sec') }}>{monthlyTotal}</b> entries</span>
          </div>
          <div className="flex items-end gap-1.5" role="img" aria-label={`Entries per month over the last 12 months, ${monthlyTotal} total`}>
            {monthlyCounts.map((m) => (
              <div key={m.ym} className="flex flex-1 flex-col items-center gap-1">
                <div className="flex h-20 w-full items-end">
                  <div
                    className="w-full rounded-t-sm"
                    title={`${m.label}: ${m.count} entr${m.count === 1 ? 'y' : 'ies'}`}
                    style={{
                      height: `${Math.max(m.count ? 6 : 2, (m.count / maxMonthly) * 100)}%`,
                      background: m.ym === ym ? cat('sec') : m.count ? cat('blue') : cat('surface0'),
                    }}
                  />
                </div>
                <span className="text-micro text-fg-2">{m.label[0]}</span>
              </div>
            ))}
          </div>
        </Card>
      )}
            </>
        </DisclosureRow>
      )}
    </Page>
  )
}

