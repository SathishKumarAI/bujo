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
import { DayHeader, DayLogCard, WellbeingCard, WritingCard } from './today/cards'
import { HabitsSurface } from '../components/today/HabitsSurface'
import { CollapsibleSection } from '../components/CollapsibleSection'
import { useDevice } from '../components/shell/device'

/**
 * TODAY · two shapes, one set of cards.
 *
 * `settings.layout` picks between them; both are maintained.
 *
 * - **focused** — the day split by time of day into Morning / Day / Evening.
 *   Ten cards were never needed simultaneously: at 6am seven of them are empty,
 *   and at 10pm the capture box is the only one that matters. Each surface is a
 *   *filter over the same day record* — no surface owns state, and a card that
 *   appears on two of them is the same component both times.
 * - **classic** — every card on one page, the way it was.
 *
 * The date comes from the route in both. No card keeps a copy of it: the day is
 * `useCursor().day`, seeded from `?day=` and written back on every change, so a
 * day can be linked, bookmarked and walked with the back button.
 */
export function Today() {
  const { data } = useJournal()
  return (data.settings.layout ?? 'focused') === 'focused' ? <TodayFocused /> : <TodayClassic />
}

/**
 * THE DESKTOP SHAPE · three zones, spelled out, so the day fits one screen.
 *
 * This was `CardGrid` auto-packing six cards, and the note it replaced argued
 * for that: *"two columns that fill themselves cannot strand a column, because
 * nothing is promised to either one."* True, and it optimises the wrong thing.
 * A grid that packs decides placement from card HEIGHT, so what you get is
 * whatever tessellates — the capture box and the check-in could land in either
 * column on any given day, and the page had no stable shape to learn. At 1440
 * it ran past the fold with the day's two primary actions in different places
 * from one visit to the next.
 *
 * Three columns, assigned by ROLE instead:
 *
 * | Column | Holds | Why |
 * |---|---|---|
 * | 340px | Capture, then One line | What you write, in the order you write it |
 * | fluid | Habits | The only thing whose width is content-driven |
 * | 380px | Check-in, then Fasting | What you answer, then the timer |
 *
 * The cost is real and accepted: on a future day `FastingCard` is absent, so
 * the right column is short and nothing flows up to fill it. That is the price
 * of a page whose shape does not move, and it is paid in whitespace at the
 * bottom of one column rather than in the reader re-finding the capture box.
 *
 * **DOM order is the phone order** — capture, habits, check-in, one line,
 * fasting — and the desktop columns are `col-start`/`row-start` placements over
 * it. Ordering the DOM by column instead would put "one line" above habits on a
 * phone, which is the wrong thing second on a small screen.
 *
 * The phone column is spelled out (`grid-cols-1`) rather than left implicit:
 * a grid with no `grid-template-columns` gets one implicit `auto` track sized
 * to the widest item's min-content, and a grid track is shared, so one wide
 * card drags every sibling off the right edge. See the trap in CLAUDE.md.
 */
function TodayFocused() {
  const { day: date } = useCursor()
  const future = isFutureDay(date)
  // A phone logs (CLAUDE.md, COD-468): the goal rings and the review fold's
  // trend cards are charts, so a phone draws neither — the plan stays.
  const phone = useDevice() === 'mobile'

  return (
    // `wide`, not `read`: with a rail beside it the reading column still lands
    // at ~808px, which is the measure `read` was protecting — the extra width
    // goes to the rail rather than to the prose.
    //
    // `gap-0 sm:gap-0`: the bands are divided by their own 2px rules, and
    // `Page`'s responsive `sm:gap-5` survives a base-only override (see the
    // note in views/Mindset.tsx).
    <Page width="wide" className="gap-0 sm:gap-0">
      {/* ONE DATE. The page heads itself with the day, and the shell's top
          bar already carries the day stepper (desktop) — the dateline is
          drawn for screen readers only (`.day-masthead-date`). A phone logs
          TODAY (owner, 2026-11-14: "I don't think we need the calendar in
          mobile"): the bar's "Today" pill beside a page titled "Today" said
          one word twice. Backfilling a day lives on Plan and the log pages. */}
      <DayHeader date={date} />
      <BackupNudge />

      {/* CONTAINER, NOT VIEWPORT. `lg:` fired at a 1024 viewport, where the
          content column under a 208px rail is 768px: 340 + 380 + two 20px
          gaps is 760, so Habits, the fluid middle column, got 8px and its
          heading drew one letter per line (`clipped` at laptop width:
          "Habits" 8px of 48px). The grid now asks the column it is in, which
          is the rule in CLAUDE.md for any breakpoint under the rail. Two
          columns from a 48rem container (writing on the left, answering on
          the right), three from 70rem, which is 340 + 380 + 40 of gaps and
          360 for the habit rows. The wrapper carries the container name; an
          element cannot query itself. Measured after: 1024 viewport two
          columns, 1440 three. */}
      <div className="@container/today">
      <div className="mt-4 grid grid-cols-1 items-start gap-4 sm:mt-5 sm:gap-5 md:mt-0 @min-[48rem]/today:grid-cols-[minmax(0,1fr)_380px] @min-[70rem]/today:grid-cols-[340px_minmax(0,1fr)_380px]">
        {/* THREE ROWS, so each side column stacks with no hole. Row 1 holds
            only the log, so it is the log's height; the check-in spans 1–2
            and "one line" spans 2–3, so writing starts right under the log
            and fasting right under the check-in, whatever their heights.
            With two rows, row 1 took the check-in's height and left 278px of
            nothing under the log — once filled by weekly-goal rings, which
            drew the week every habit row already draws as squares. */}
        <div className="@min-[48rem]/today:col-start-1 @min-[48rem]/today:row-start-1">
          <DayLogCard date={date} />
        </div>

        {/* Habits spans every row: it is the tallest card and the one whose
            width the week squares actually care about. */}
        <div className="@min-[48rem]/today:col-start-1 @min-[48rem]/today:row-start-2 @min-[70rem]/today:col-start-2 @min-[70rem]/today:row-span-3 @min-[70rem]/today:row-start-1">
          <HabitsSurface slot="capture" />
        </div>

        <div className="@min-[48rem]/today:col-start-2 @min-[48rem]/today:row-span-2 @min-[48rem]/today:row-start-1 @min-[70rem]/today:col-start-3">
          <WellbeingCard key={`w-${date}`} date={date} />
        </div>

        <div className="@min-[48rem]/today:col-start-1 @min-[48rem]/today:row-start-3 @min-[70rem]/today:row-span-2 @min-[70rem]/today:row-start-2">
          <WritingCard key={`x-${date}`} date={date} />
        </div>

        {/* A future day has no fast to run, and the column simply ends. No
            status strip under it: "No fast running" was this card's own state
            and "1 session logged" is the plan's, each said twice. */}
        <div className="@min-[48rem]/today:col-start-2 @min-[48rem]/today:row-start-3 @min-[70rem]/today:col-start-3">
          {!future && <FastingCard date={date} />}
        </div>
      </div>
      </div>

      {/* EVERYTHING THAT REPORTS, behind one fold.
          The four charts and the plan card are not capture — they are what the
          capture adds up to, and they were the difference between a Today that
          fits a 1440 viewport and one that does not.

          `CollapsibleSection`, specifically, and not a `SectionRail`: a rail is
          a nav of single-select buttons with no `aria-expanded`, so
          `openFolds()` in the a11y gate cannot find it and would quietly scan
          one group of these instead of all of them (COD-237). A section folds a
          whole titled region and announces itself, so the gate reaches inside.

          `defaultOpen={false}` with a `stickyKey`: shut on a first visit, and
          remembered for anyone who wants it open. */}
      {phone ? (
        /* A phone has no trend cards to fold away, so the plan stands on its
           own — a fold titled "Today's plan" around a card titled "Today's
           plan" says the same thing twice. */
        <div className="mt-4"><TodayPlanCard date={date} /></div>
      ) : (
      <CollapsibleSection
        title="How the day adds up"
        subtitle="plan, trends and the month — none of it needs answering"
        defaultOpen={false}
        stickyKey="today.review"
        className="mt-4 sm:mt-5"
      >
        <div className="flex flex-col gap-4 sm:gap-5">
          <TodayPlanCard date={date} />
          <HabitsSurface slot="review" />
        </div>
      </CollapsibleSection>
      )}
    </Page>
  )
}


function TodayClassic() {
  const { data } = useJournal()
  const { day: date } = useCursor()
  const flashbacks = onThisDay(data, date)
  const hidden = data.settings.hideToday ?? []
  const hasFlash = flashbacks.entries.length + flashbacks.memories.length > 0
  const isToday = date === todayISO()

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
      {!hidden.includes('penalty') && <PenaltyCard />}
      <FastingCard date={date} />
      <WeeklyGoalRings date={date} />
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
      <BackupNudge />

      {/* Capture first. This is a bullet journal; writing a line is the point
          of the page, so the log leads and everything that summarises it
          follows. */}
      <DayLogCard date={date} />

      {/* Daily actions: one unified habit block — boolean check-offs,
          count/timer steppers, and at-risk streak chips sit together. */}
      <section className="flex flex-col gap-3">
        {!hidden.includes('habits') && <TodayHabits date={date} />}
        {!hidden.includes('habits') && <TodayCountHabits date={date} />}
        <AtRiskNudge date={date} />
      </section>

      <WellbeingCard key={date} date={date} />
      <WritingCard key={date} date={date} />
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
            className="inline-flex items-center gap-1.5 rounded-pill px-2.5 py-1 text-label"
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
            <div key={h.id} className="flex min-w-0 max-w-28 flex-1 basis-20 flex-col items-center gap-1.5">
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
                    transform="rotate(-90 32 32)" style={{ transition: 'stroke-dashoffset 0.3s' }}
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
