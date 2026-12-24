import type { ReactNode } from 'react'
import { Flame } from '@/components/icons'
import { BackupNudge } from '../components/BackupNudge'
import { Icon } from '@/components/Icon'
import { useJournal } from '../store'
import { isFutureDay, todayISO } from '../lib/date'
import { Card } from '../components/ui'
import { Page, useCursor } from '../components/shell/Page'
import { FastingCard } from '../components/FastingCard'
import { PenaltyCard } from '../components/PenaltyCard'
import { TodayPlanCard } from '../components/TodayPlanCard'
import { TodayHabits } from '../components/TodayHabits'
import { CoachCard } from '../components/CoachCard'
import { habitTarget, habitValueOn, habitDoneOn, isNumericHabit, onThisDay } from '../lib/stats'
import { isScheduledOn } from '../lib/schedule'
import { atRiskHabits, weeklyGoalProgress } from '../lib/streak'
import { cat, washStyle } from '../lib/colors'
import { DayHeader, DayLogCard } from './today/cards'
import { TodayHeader } from './today/TodayHeader'
import { HabitLinkOffer } from '../components/today/HabitLinkOffer'
import { LogCard } from './today/LogCard'
import { CheckInCard } from './today/CheckInCard'
import { OneLineCard } from './today/OneLineCard'
import { HabitsSurface } from '../components/today/HabitsSurface'
import { useDevice } from '../components/shell/device'
import { FinishDay, FinishDayButton } from './today/FinishDay'
import { isViewShown } from '../lib/trackChoices'
import type { ViewId } from '../components/shell/viewChrome'

/** A card is drawn only while the page it belongs to is on (Settings › What
 *  to track): the habits are `insights-habits`, the check-in `today-checkin`,
 *  the log `today-tasks`, the fast `nutrition`, make-up work `fitness`. */
function useShown() {
  const { data } = useJournal()
  return (v: ViewId) => isViewShown(v, data.settings)
}

/**
 * TODAY · two shapes, one set of cards.
 *
 * `settings.layout` picks between them; both are maintained.
 *
 * - **focused** — four header tabs (`sections.ts`), each one screen with no
 *   scroll at a desktop window (owner, 2026-12-22: "i dont want to scroll in
 *   the today page"). One component; `tab` comes from the view id
 *   (`App.tsx`), the day from the cursor, so a tab switch keeps the date.
 * - **classic** — every card on one page, the way it was. Its tab row is
 *   hidden (the `focused` gate), and a tab address draws the same page.
 *
 * The date comes from the route in both. No card keeps a copy of it: the day is
 * `useCursor().day`, seeded from `?day=` and written back on every change, so a
 * day can be linked, bookmarked and walked with the back button.
 */
export type TodayTab = 'day' | 'checkin' | 'tasks' | 'notes' | 'trends'

export function Today({ tab = 'day' }: { tab?: TodayTab }) {
  const { data } = useJournal()
  // Finish the day is one flow for both shapes (`today/FinishDay.tsx`).
  return (
    <>
      {(data.settings.layout ?? 'focused') === 'focused' ? <TodayFocused tab={tab} /> : <TodayClassic />}
      <FinishDay />
    </>
  )
}

/**
 * THE FOCUSED SHAPE · one tab, two columns where two fit.
 *
 * | Tab | Fluid column | 380px column |
 * |---|---|---|
 * | Day | Habits | How are you? |
 * | Check-in (phone) | How are you? (a phone's Day is Habits only) | |
 * | Tasks | Today's log (`#today-log`) | Today's plan |
 * | Notes | One line | Fasting |
 * | Trends (desktop) | the habit review: stat bar, trend charts, month grid and archive | |
 *
 * The colored header above (`today/TodayHeader`) says the date, where the
 * day stands and the one next step, on every tab, so no card repeats them.
 *
 * **DOM order is the phone order**: the fluid column first. The columns are a
 * container query on a wrapper (an element cannot query itself), because the
 * page column, not the window, decides whether 380px fits beside it.
 *
 * The phone column is spelled out (`grid-cols-1`) rather than left implicit:
 * an implicit `auto` track sizes to the widest item's min-content and drags
 * every sibling with it (CLAUDE.md).
 */
function TodayFocused({ tab }: { tab: TodayTab }) {
  const { day: date } = useCursor()
  const future = isFutureDay(date)
  // A phone draws no charts (CLAUDE.md), so it has no Trends tab; an address
  // that still says Trends draws the Day tab. A phone splits Day in two so
  // neither half scrolls; a desktop's Day holds both, so Check-in draws Day.
  const phone = useDevice() === 'mobile'
  const shown = phone ? (tab === 'trends' ? 'day' : tab) : tab === 'checkin' ? 'day' : tab
  const on = useShown()

  return (
    <Page width="wide">
      {/* The backup ask is TodayHeader's Next up here, not a row. */}
      <TodayHeader />
      {shown === 'day' && on('insights-habits') && <HabitLinkOffer />}
      {shown === 'day' && (
        <TwoColumns
          left={on('insights-habits') && <HabitsSurface slot="capture" />}
          right={!phone && on('today-checkin') && <CheckInCard key={`w-${date}`} date={date} />}
        />
      )}
      {shown === 'checkin' && <CheckInCard key={`w-${date}`} date={date} />}
      {shown === 'tasks' && (
        <TwoColumns
          // `#today-log`: Next up's "See the log" opens this tab.
          left={<div id="today-log" className="contents"><LogCard date={date} /></div>}
          right={<TodayPlanCard date={date} />}
        />
      )}
      {shown === 'notes' && (
        <TwoColumns
          left={<OneLineCard date={date} />}
          // A future day has no fast to run.
          right={!future && on('nutrition') && <FastingCard date={date} />}
        />
      )}
      {shown === 'trends' && <HabitsSurface slot="review" />}
    </Page>
  )
}

// `gap-4` below `sm` (a phone) so each tab fits 390x844; a right column
// with nothing in it draws no box, or the grid gap stays behind it.
function TwoColumns({ left: l, right: r }: { left: ReactNode; right: ReactNode }) {
  // A left card that is off (What to track) gives its place to the right one.
  const left = l || r
  const right = l ? r : null
  return (
    <div className="@container/today">
      <div className="grid grid-cols-1 items-start gap-4 sm:gap-5 @min-[52rem]/today:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex min-w-0 flex-col gap-4 sm:gap-5">{left}</div>
        {right && <div className="flex min-w-0 flex-col gap-4 sm:gap-5">{right}</div>}
      </div>
    </div>
  )
}


function TodayClassic() {
  const { data } = useJournal()
  const { day: date } = useCursor()
  const flashbacks = onThisDay(data, date)
  const hidden = data.settings.hideToday ?? []
  const hasFlash = flashbacks.entries.length + flashbacks.memories.length > 0
  const isToday = date === todayISO()
  const on = useShown()

  /**
   * WHICH SIDE A CARD GOES ON
   *
   * One rule, applied to every card on this page: **the left column is the
   * journal entry you are writing; the right rail is everything that reports
   * on it or sits beside it.** Weights below are how strongly each card earns
   * its place, and they also set the order within each column.
   *
   * | Card                | Weight | Side  | Why |
   * |---------------------|--------|-------|-----|
   * | Day log + capture   | 10     | left  | The page exists for this |
   * | Today's habits      | 9      | left  | The other thing you tick every day |
   * | Wellbeing           | 8      | left  | Four ratings, part of the entry |
   * | Write one line      | 6      | left  | The day's prompt |
   * | Today's plan        | 7      | right | Orientation, but read-only |
   * | Your coach          | 6      | right | Advice derived from your data |
   * | Make-up work        | 4      | right | Status, conditional, read-only |
   * | Intermittent fasting| 4      | right | A timer widget, not a journal entry |
   * | Weekly goals        | 3      | right | Collapsed, derived |
   * | On this day         | 3      | right | Read-only, from past journals |
   *
   * Undefined on any day but today, so Page falls back to its single-column
   * `read` tier rather than rendering an empty rail.
   */
  const rail = isToday ? (
    <>
      {!hidden.includes('plan') && <TodayPlanCard date={date} />}
      <CoachCard />
      {!hidden.includes('penalty') && on('fitness') && <PenaltyCard />}
      {on('nutrition') && <FastingCard date={date} />}
      {on('insights-habits') && <WeeklyGoalRings date={date} />}
      {hasFlash && !hidden.includes('onThisDay') && (
        <Card band title="On this day" subtitle="From earlier in your journal" hideInfo collapsible>
          <ul className="space-y-2 text-body">
            {flashbacks.memories.map((m) => (
              <li key={m.date} className="text-fg-1">
                <span className="text-fg-2">{m.date}</span> · ▲ {m.text}
              </li>
            ))}
            {flashbacks.entries.slice(0, 5).map((e) => (
              <li key={e.id} className="text-fg-1">
                <span className="text-fg-2">{e.date}</span> · {e.text}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  ) : undefined

  return (
    // `asideFirst` stays off: on phones the rail drops *below* the log, so the
    // capture box is the first thing on the screen at every width.
    // Only the *columns'* internal gaps go to zero — the bands inside each one
    // are divided by their own rules. The grid keeps its column gutter, or the
    // rail's rules would run straight into the log's.
    <Page aside={rail} className="[&>aside]:gap-0 [&>div]:gap-0">
      {/* Same dateline as the focused layout, and for the same reason: the day
          is the page's subject, so it heads the page rather than titling one
          card on it. The rail's first card therefore starts level with the
          dateline rather than with the log — deliberate, and the alternative
          (a prop on `DayLogCard` toggling its own header) is two shapes of the
          same page. */}
      <DayHeader date={date} />
      {/* Its own row: a `right` on the masthead swaps it to the band shape,
          which drops the desktop's date stepper. */}
      <div className="empty:hidden"><FinishDayButton date={date} /></div>
      <BackupNudge />

      {/* Capture first. This is a bullet journal; writing a line is the point
          of the page, so the log leads and everything that summarises it
          follows. */}
      {on('today-tasks') && <DayLogCard date={date} />}

      {/* Daily actions: one unified habit block — boolean check-offs,
          count/timer steppers, and at-risk streak chips sit together. */}
      <section className="flex flex-col gap-3">
        {!hidden.includes('habits') && on('insights-habits') && <TodayHabits date={date} />}
        {!hidden.includes('habits') && on('insights-habits') && <TodayCountHabits date={date} />}
        {on('insights-habits') && <AtRiskNudge date={date} />}
      </section>

      {on('today-checkin') && <CheckInCard key={date} date={date} />}
      <OneLineCard date={date} />
    </Page>
  )
}

/**
 * The habits Today could not tick: the ones whose answer is a NUMBER.
 *
 * `TodayHabits` renders a checkbox, so it filters to `check` habits — which is
 * correct for a checkbox and meant that count, timer and **rating** habits
 * were not on Today at all unless you happened to be on the Day surface,
 * where this card sat in the rail. The Evening close-out, the one screen whose
 * whole job is "walk the list once", silently omitted them.
 *
 * `rating` was missing from here too, so a 1–5 habit was unreachable from
 * Today on every surface. Included now, stepping 0–5 like the rest.
 *
 * Still excludes `avoid` habits: a tally is not what "did you slip" asks for,
 * and those are ticked in the checklist above.
 */
function TodayCountHabits({ date }: { date: string }) {
  const { data, setHabitValue } = useJournal()
  const habits = data.habits.filter(
    (h) => !h.archived && !h.avoid && isNumericHabit(h) && isScheduledOn(h, date),
  )
  if (habits.length === 0) return null
  return (
    <Card band title="Habits with a number" subtitle="Tap −/+ to log today's tally" hideInfo>
      <ul className="space-y-2">
        {habits.map((h) => {
          const target = habitTarget(h)
          const val = habitValueOn(data, h, date)
          const met = habitDoneOn(data, h, date)
          const step = h.type === 'timer' ? (target >= 20 ? 5 : 1) : 1
          // A rating is 1–5 and cannot be "more" than 5; a count can.
          // A limit can be exceeded — that is the state the card exists to show.
          const ceiling = h.type === 'rating' ? 5 : Infinity
          return (
            <li key={h.id} className="flex items-center gap-3 border-t border-line py-2">
              <span className="min-w-0 flex-1 truncate text-body text-fg-1">
                {h.emoji ? `${h.emoji} ` : ''}{h.name}
                {h.unit && <span className="text-fg-2"> ({h.unit})</span>}
              </span>
              <span className="text-label tabular-nums" style={{ color: met ? cat('green') : cat('overlay1') }}>
                {val}/{target}{h.type === 'timer' ? 'm' : h.type === 'limit' ? ' max' : ''}{met ? ' ✓' : ''}
              </span>
              {/* 44px targets (WCAG 2.5.5): the glyph stays small, the box
                  around it does the work. These were 28px. */}
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setHabitValue(date, h.id, Math.max(0, val - step))}
                  disabled={val <= 0}
                  aria-label={`Decrease ${h.name}`}
                  className="grid size-11 place-items-center rounded-control bg-ink-2 text-fg-1 shadow-raise transition-colors hover:bg-ink-3 disabled:opacity-30"
                >−</button>
                <button
                  onClick={() => setHabitValue(date, h.id, Math.min(ceiling, val + step))}
                  aria-label={`Increase ${h.name}`}
                  className="grid size-11 place-items-center rounded-control shadow-raise transition-colors"
                  style={washStyle(cat(h.color))}
                >+</button>
                {step > 1 && (
                  <button
                    onClick={() => setHabitValue(date, h.id, Math.min(ceiling, val + step))}
                    aria-label={`Add ${step} to ${h.name}`}
                    className="min-h-11 rounded-pill border border-line-strong px-2 text-caption text-fg-1 transition-colors hover:text-fg-1"
                  >+{step}</button>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}

/** A small "keep your N-day streak — not logged yet" nudge for build habits. */
function AtRiskNudge({ date }: { date: string }) {
  const { data } = useJournal()
  const atRisk = atRiskHabits(data, date)
  if (atRisk.length === 0) return null
  return (
    <Card band title="Keep your streaks" subtitle="Scheduled today, streak alive, not logged yet" hideInfo>
      <ul className="flex flex-wrap gap-2">
        {atRisk.map(({ habit, streak }) => (
          <li
            key={habit.id}
            className="inline-flex items-center gap-2 rounded-pill px-2 py-1 text-label"
            style={washStyle('peach')}
          >
            <Icon as={Flame} size="sm" />
            {habit.emoji ? `${habit.emoji} ` : ''}{habit.name}
            <span>· keep your {streak}-day streak</span>
          </li>
        ))}
      </ul>
    </Card>
  )
}

/** Weekly-goal completion rings for habits that set a weeklyGoal. */
function WeeklyGoalRings({ date }: { date: string }) {
  const { data } = useJournal()
  // A GOAL HERE IS A FLOOR, SO ONLY HABITS WITH A FLOOR BELONG.
  //
  // `weeklyGoal` is offered on every habit, including the ones you are trying
  // NOT to do — the demo sets it on Caffeine (5) and Sugar (2), both `avoid`.
  // An arc filling toward a target says "keep going": Caffeine drew **4/5 in
  // peach, 80% full**, which is the picture of a good week when it is in fact
  // the fourth coffee against a cap of five. A limit needs the opposite
  // reading and a different mark; until there is one, a ring is the wrong
  // instrument and this card does not draw it.
  const habits = data.habits.filter((h) => !h.archived && !h.avoid && h.type !== 'limit' && h.weeklyGoal && h.weeklyGoal > 0)
  if (habits.length === 0) return null
  // 64px of ring, against 48 before. The old size was set when this card lived
  // in `TodayClassic`'s 380px rail among nine others; it now leads a 340px
  // column of its own, and a 16px radius under a 10px label read as decoration
  // rather than as the week's score — reported as "very very low". The arc is
  // the number here, so it gets the size: 26px radius at 6px stroke, which is
  // also what lets the done/goal pair inside it be `text-label` instead of
  // `text-caption`.
  const R = 26
  const C = 2 * Math.PI * R
  return (
    <Card band title="Weekly goals" subtitle="This week's completions vs your goal" hideInfo collapsible>
      <div className="flex flex-wrap gap-x-2 gap-y-4">
        {habits.map((h) => {
          const { done, goal, pct } = weeklyGoalProgress(data, h, date, data.settings.weekStart ?? 0)
          const hit = done >= goal
          return (
            <div key={h.id} className="flex min-w-0 max-w-28 flex-1 basis-20 flex-col items-center gap-2">
              <span className="relative grid h-16 w-16 place-items-center">
                <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden>
                  {/* `surface0`, not `surface1`: the track is the part of the
                      week you have not done yet, and at 6px it is a wide band.
                      One step quieter keeps the arc the thing you see first. */}
                  <circle cx="32" cy="32" r={R} fill="none" stroke={cat('surface0')} strokeWidth="6" />
                  <circle
                    cx="32" cy="32" r={R} fill="none"
                    stroke={cat(hit ? 'green' : h.color)} strokeWidth="6" strokeLinecap="round"
                    strokeDasharray={C} strokeDashoffset={C * (1 - pct / 100)}
                    transform="rotate(-90 32 32)" style={{ transition: 'stroke-dashoffset var(--dur-slow) var(--ease-standard)' }}
                  />
                </svg>
                <span className="absolute text-label font-medium tabular-nums" style={{ color: hit ? cat('green') : cat('subtext1') }}>{done}/{goal}</span>
              </span>
              <span className="max-w-full truncate text-center text-caption text-fg-2" title={h.name}>{h.emoji ? `${h.emoji} ` : ''}{h.name}</span>
            </div>
          )
        })}
      </div>
    </Card>
  )
}
