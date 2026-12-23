import { isOpenStatus } from '../../lib/bullets'
import { NotePencil } from '@/components/icons'
import { type ReactNode } from 'react'
import { DateNav } from '../../components/shell/topbar/DateNav'
import { useJournal } from '../../store'
import { addDays, fromISODay, isFutureDay, todayISO } from '../../lib/date'
import { Card, Empty } from '../../components/ui'
import { Button } from '../../components/ui/button'
import { CaptureBar } from '../../components/CaptureBar'
import { EntryRow } from '../../components/EntryRow'
import { useDevice } from '../../components/shell/device'
import { currentStreak } from '../../lib/stats'
import { dayHabitSummary } from '../../lib/streak'
import { onRaised } from '../../lib/colors'

/**
 * The dateline and the rapid-log card of Today's CLASSIC layout. The focused
 * layout's cards live beside this file, one per file (`TodayHeader`,
 * `LogCard`, `CheckInCard`, `OneLineCard`); `CheckInCard` and `OneLineCard`
 * serve both layouts.
 *
 * Nothing here holds day state: every one takes `date` from the route cursor.
 */

// ─────────────────────────────────────────────────────────────────────────────

/**
 * DAY MASTHEAD · the dateline at the top of the daily log.
 *
 * A paper bullet journal opens every daily log by writing the date at the top
 * of the page. That is the artifact this app is a version of, and it was
 * rendered as a small card title — so the page read as a widget rather than as
 * a dated page you are about to write on.
 *
 * The one flourish is **№ 214**: bullet journals number and index their pages,
 * so the day-of-year is a real page number in the method's own vocabulary. It
 * is set in the mono face, kept small, and appears exactly once.
 *
 * **It is one band, not four stacked ones.** Measured on the rendered page, the
 * dateline was 112px and the surface tabs below it another 68px — 180px, a
 * fifth of a 900px viewport, spent before a single word of the day. The weekday
 * keeps the display face and everything else folds around it: the date sits on
 * its baseline, `right` (the surface tabs) sits opposite, and the status
 * sentence shares the second line with the page number.
 */
export function DayMasthead({
  date, isToday, weather, entryCount, openTasks, taskCount, right, habits,
}: {
  date: string
  isToday: boolean
  weather?: { icon: string; label: string; tempC: number }
  entryCount: number
  openTasks: number
  taskCount: number
  /** Controls that belong to the day rather than to a card — the surface tabs. */
  right?: ReactNode
  /** The day's habit standing, rendered beside the page number. */
  habits?: ReactNode
}) {
  const d = fromISODay(date)
  const weekday = d.toLocaleDateString(undefined, { weekday: 'long' })
  const dayMonth = d.toLocaleDateString(undefined, { month: 'long', day: 'numeric' })
  // Day of the year — the journal's page number for this day. `round`, not
  // `floor`: across a spring-forward boundary the span is 213.96 days, and
  // flooring that printed Aug 2 as № 213 instead of 214.
  const pageNo = Math.round((d.getTime() - new Date(d.getFullYear(), 0, 0).getTime()) / 86_400_000)
  const phone = useDevice() === 'mobile'

  // One sentence about where the day stands. An empty page is an invitation,
  // not a report of nothing.
  let line: string
  if (isFutureDay(date)) line = 'Not here yet. Plan it if you like.'
  else if (entryCount === 0) line = 'Blank page. Start with anything.'
  else if (taskCount > 0 && openTasks === 0) line = `${entryCount} ${entryCount === 1 ? 'line' : 'lines'} today, every task closed.`
  else if (openTasks > 0) line = `${entryCount} ${entryCount === 1 ? 'line' : 'lines'} today, ${openTasks} still open.`
  else line = `${entryCount} ${entryCount === 1 ? 'line' : 'lines'} today.`

  const heading = (
    <h2 className="day-masthead-date font-display text-title leading-tight font-medium text-fg-1 sm:text-display">
      {weekday}
      <span className="ml-3 font-sans text-body font-normal text-fg-2">
        {dayMonth}
        {isToday && ', today'}
        {weather && <span title={weather.label}>, {weather.icon} {weather.tempC}°C</span>}
      </span>
    </h2>
  )
  const status = (
    <>
      <p className="min-w-0 truncate text-body text-fg-1">{line}</p>
      <span className="flex shrink-0 items-baseline gap-3">
        {habits}
        <span className="font-mono text-caption tabular-nums text-fg-2" title={`Day ${pageNo} of the year`}>
          № {pageNo}
        </span>
      </span>
    </>
  )

  // ONE ROW AT THE TOP OF THE CARDS ON A DESKTOP: the date stepper, then
  // where the day stands. It was a page-header bar holding only the stepper
  // and the status line (#573), and before that two bands; the owner,
  // 2026-11-15: "add this to the top of the cards for Today only, why one
  // more bar". `PageHeader` draws no bar for Today, so this is the only date.
  // A phone has no stepper here (it logs today), and `right` needs the band.
  if (!phone && !right) {
    return (
      <header className="day-masthead mb-4 flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-line pb-2">
        {heading}
        <DateNav view="today" mode="day" />
        <div className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-3 gap-y-1">{status}</div>
      </header>
    )
  }

  return (
    <header className="day-masthead mb-4 border-b-2 border-line pb-3">
      {/* `items-baseline` so the date sits on the weekday's baseline rather than
          in the middle of a 40px display line, and `flex-wrap` so the tabs drop
          to their own row on a phone instead of squeezing the dateline. */}
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-3">
        {heading}
        {right}
      </div>
      <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-line pt-2">
        {status}
      </div>
    </header>
  )
}

/**
 * The masthead with its counts read for it, so a page can date itself without
 * knowing how an entry is shaped.
 *
 * It sits above the surface tabs rather than inside `DayLogCard`, because only
 * the Day surface renders that card: Morning and Evening printed no date at all
 * and the day cursor could be walked with nothing on screen acknowledging it.
 */
export function DayHeader({ date, right }: { date: string; right?: ReactNode }) {
  const { data } = useJournal()
  const dayEntries = data.entries.filter((e) => e.date === date && !e.collection)
  const doneCount = dayEntries.filter((e) => e.type === 'task' && e.status === 'done').length
  const taskCount = dayEntries.filter((e) => e.type === 'task' && e.status !== 'dropped').length
  return (
    <DayMasthead
      date={date}
      isToday={date === todayISO()}
      weather={data.metrics.find((m) => m.date === date)?.weather}
      entryCount={dayEntries.length}
      openTasks={taskCount - doneCount}
      taskCount={taskCount}
      right={right}
      habits={<DayHabitLine date={date} />}
    />
  )
}

/**
 * "3 streaks at risk", beside the page number — and only that. The habit
 * count ("4 of 8 done") is the Habits card's own header, a few hundred pixels
 * below, so the masthead no longer repeats it (owner, 2026-11-14: "remove the
 * duplicated things"). Nothing at zero: "0 at risk" is a warning that
 * resolves to nothing.
 *
 * `onRaised('peach')` rather than a faded token — a warning that recedes is one
 * no contrast gate can check, and this sits on the page ground, not a card.
 */
function DayHabitLine({ date }: { date: string }) {
  const { data } = useJournal()
  const { atRisk } = dayHabitSummary(data, date)
  if (atRisk === 0) return null
  return (
    <span className="text-label tabular-nums text-fg-2">
      <span style={{ color: onRaised('peach') }}>
        {atRisk} streak{atRisk === 1 ? '' : 's'} at risk
      </span>
    </span>
  )
}

// ─────────────────────────────────────────────────────────────────────────────

/**
 * THE DAY LOG · capture box, carry-forward, the day's entries.
 *
 * The dateline is `DayHeader`, one level up — see its note.
 *
 * The empty state is the one that mattered most. It used to read "Nothing
 * logged for this day" above five empty inputs and a 0/6 counter — a status
 * report on a person who has done nothing yet, which is the least useful thing
 * to hand someone at 6am. It now offers the two things that are *real* on an
 * empty day: yesterday's unfinished tasks, and the streak you are keeping.
 */
export function DayLogCard({ date, sticky = false }: { date: string; sticky?: boolean }) {
  const { data, migrateEntry } = useJournal()
  const dayEntries = data.entries.filter((e) => e.date === date && !e.collection)
  const carryover = data.entries.filter(
    (e) => e.date === addDays(date, -1) && e.type === 'task' && isOpenStatus(e.status) && !e.collection,
  )
  const streak = currentStreak(data)
  const future = isFutureDay(date)

  return (
    <Card band hideInfo>
      {/* Future days keep the input in place and disabled rather than hiding
          it. Hiding moves everything below it up, so stepping forward a day
          makes the page jump — and the disabled field explains itself, which
          an absent one cannot. */}
      {future ? (
        <div className="mb-3 border border-dashed border-line px-3 py-3 text-body text-fg-2">
          Nothing to log yet
        </div>
      ) : (
        <div className={sticky ? 'sticky top-[var(--header-h,3.25rem)] z-10 -mx-4 mb-3 bg-card px-4 py-2 md:static md:mx-0 md:px-0 md:py-0' : 'mb-3'}>
          <CaptureBar date={date} />
        </div>
      )}
      {carryover.length > 0 && (
        <div className="mb-3 flex items-center justify-between gap-3 border-y border-line px-3 py-2 text-body">
          <span className="text-fg-1">{carryover.length} unfinished task{carryover.length === 1 ? '' : 's'} from yesterday</span>
          <Button variant="secondary" onClick={() => carryover.forEach((e) => migrateEntry(e.id, date))} className="press-3d shrink-0">Carry forward</Button>
        </div>
      )}
      {dayEntries.length === 0 ? (
        <Empty
          icon={NotePencil}
          hint={
            streak > 0
              ? `${streak}-day streak. Rapid-log it: • task, ○ event, – note — “gym 7am”, “call mum”.`
              : 'Rapid-log it: • task, ○ event, – note. Type it the way you’d say it — “gym 7am”, “call mum”.'
          }
          action={
            future
              ? undefined
              : {
                  label: 'Start writing',
                  onClick: () =>
                    document.querySelector<HTMLInputElement>('input[aria-label="Smart capture"]')?.focus(),
                }
          }
        >
          {future ? 'This day has not happened yet' : 'A blank page'}
        </Empty>
      ) : (
        <ul>
          {dayEntries.map((e) => (
            <EntryRow key={e.id} entry={e} />
          ))}
        </ul>
      )}
    </Card>
  )
}
