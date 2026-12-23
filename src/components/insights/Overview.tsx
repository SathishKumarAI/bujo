import { ArrowRight, CalendarBlank, ChartBars } from '@/components/icons'
import { useJournal } from '../../store'
import { Card } from '../ui'
import { Button } from '../ui/button'
import { useNav } from '../shell/nav'
import { VIEW_CHROME, type ViewId } from '../shell/viewChrome'
import { currentStreak, loggedWeek, taskCompletion } from '../../lib/stats'
import { momentumIndicator } from '../../lib/correlations'
import { coachTips } from '../../lib/coach'
import { biggestHabitChange, findings } from '../../lib/insightsWeek'
import { fromISODay, prettyDay, todayISO, WEEKDAYS } from '../../lib/date'

/**
 * INSIGHTS · OVERVIEW CARDS (round two redesign): the three findings, This
 * week and Do next. The weekly chart is `JournalVolumeCard` (`NewCharts.tsx`).
 *
 * Owns: what each card says and its one link. Does NOT own: the arithmetic
 * (`lib/insightsWeek.ts`, `lib/stats.ts`, `lib/coach.ts`) or where the cards
 * sit (`views/Insights.tsx`).
 *
 * The Weekly digest and Coach digest cards are merged here: their streak,
 * tasks and biggest habit move are This week's rows, and their tips are Do
 * next's one suggestion. "Coach digest, Next up and Check in said the same
 * thing three ways" (brief).
 */

/** "What your data says": up to three sentences, strongest first. */
export function FindingsRow() {
  const { data } = useJournal()
  const nav = useNav()
  const found = findings(data)
  if (found.length === 0) {
    return (
      <Card icon={ChartBars} band hideInfo title="What your data says">
        <p className="text-body text-fg-2">Rate mood, sleep and stress for a week and the links between them appear here.</p>
      </Card>
    )
  }
  return (
    <section aria-label="What your data says" className="grid gap-5 @min-[52rem]:grid-cols-3">
      {found.map((f) => (
        <Card key={f.id} band hideInfo>
          {/* The strength in words, so colour is never the only sign. */}
          <p className="mb-2 inline-flex rounded-pill bg-sec-soft px-2.5 py-0.5 text-label font-medium text-sec-text">
            {f.strength === 'strong' ? 'Strong link' : 'Moderate link'}
          </p>
          <h2 className="text-title leading-snug font-semibold text-fg-1">{f.text}</h2>
          <p className="mt-1 text-label text-fg-2">Over {f.days} days with both rated. It goes with, it does not cause.</p>
          <Button variant="ghost" className="mt-2 min-h-11 px-0 text-sec-text" onClick={() => nav('insights-mood')}>See the days</Button>
        </Card>
      ))}
    </section>
  )
}

/** Streak, the week's squares, tasks, and the habit that moved most. */
export function ThisWeekCard() {
  const { data } = useJournal()
  const nav = useNav()
  const today = todayISO()
  const week = loggedWeek(data, today, data.settings.weekStart ?? 0)
  const streak = currentStreak(data, today)
  const tasks = taskCompletion(data)
  const change = biggestHabitChange(data, today)
  const logged = week.filter((d) => d.logged).length
  const rows: [string, string][] = [
    ['Logging streak', streak === 1 ? '1 day' : `${streak} days`],
    ['Tasks done', `${tasks.done} of ${tasks.total}`],
  ]
  if (change) {
    const n = Math.abs(change.delta)
    rows.push([change.name, `${n} ${change.delta < 0 ? 'fewer' : 'more'}, ${change.good ? 'good' : 'worse'}`])
  }
  return (
    <Card icon={CalendarBlank} band hideInfo title="This week">
      {/* The week squares and streak from the old sidebar (brief: "Week
          squares and streak, Move, Insights, This week"). A table, so a
          screen reader gets the days rather than seven boxes. */}
      <table className="w-full table-fixed border-separate" style={{ borderSpacing: 4 }}>
        <caption className="mb-1 text-left text-label text-fg-2">{logged} of 7 days logged</caption>
        <tbody>
          <tr>
            {week.map(({ date, logged: on, future }) => (
              <td key={date} className="p-0 text-center">
                <span
                  className={`mx-auto block h-7 w-full max-w-9 rounded-control border ${on ? 'border-sec-text bg-sec-text' : 'border-line-strong'}`}
                  aria-hidden="true"
                />
                <span aria-hidden="true" className="mt-1 block text-label text-fg-2">{WEEKDAYS[fromISODay(date).getDay()].slice(0, 1)}</span>
                <span className="sr-only">{prettyDay(date)}: {on ? 'logged' : future ? 'still to come' : 'nothing logged'}</span>
              </td>
            ))}
          </tr>
        </tbody>
      </table>
      <dl className="mt-3 divide-y divide-line text-body">
        {rows.map(([k, v]) => (
          <div key={k} className="flex items-center justify-between gap-3 py-2.5">
            <dt className="min-w-0 truncate text-fg-1">{k}</dt>
            <dd className="num shrink-0 text-fg-2">{v}</dd>
          </div>
        ))}
      </dl>
      <Button variant="ghost" className="mt-1 min-h-11 px-0 text-sec-text" onClick={() => nav('insights-mood')}>See the full comparison table</Button>
    </Card>
  )
}

/**
 * One suggestion and one link. Momentum needs four rated days on both sides
 * of its comparison, and its card is hidden until then, so this says so
 * rather than leaving the reader to wonder where it went.
 */
export function DoNextCard() {
  const { data } = useJournal()
  const nav = useNav()
  const ready = momentumIndicator(data).length > 0
  // `coachTips` never suggests more of a habit you limit: limit habits only
  // produce "under" or "over" your cap, never a "do" tip.
  const tip = ready ? coachTips(data).find((t) => t.tone === 'do') ?? null : null
  const say = !ready
    ? { text: 'Rate today’s mood and sleep. Trends need four rated days.', label: 'Check in', to: 'today' as ViewId }
    : tip
      ? { text: `${tip.title}. ${tip.detail}`, label: `Open ${VIEW_CHROME[tip.to as ViewId]?.title ?? 'it'}`, to: tip.to as ViewId }
      : null
  return (
    <Card icon={ArrowRight} band hideInfo title="Do next">
      {say ? (
        <>
          <p className="text-body text-fg-1">{say.text}</p>
          <Button variant="secondary" className="mt-3 min-h-11 w-full" onClick={() => nav(say.to)}>{say.label}</Button>
        </>
      ) : (
        <p className="text-body text-fg-2">Nothing needs doing. You are on track this week.</p>
      )}
    </Card>
  )
}
