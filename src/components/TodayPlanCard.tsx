import { isOpenStatus } from '../lib/bullets'
import { Icon as AppIcon } from '@/components/Icon'
import { ArrowLineUp, Barbell, CheckSquare, ListChecks, Timer, Flame } from '@/components/icons'
import { useJournal } from '../store'
import { useNav } from './shell/nav'
import { cardSurface, cat, onRaised, over } from '../lib/colors'
import { todayISO, prettyDay, WEEKDAYS } from '../lib/date'
import { atRiskHabits, dayHabitSummary } from '../lib/streak'
import { weekCoverage } from '../lib/coverage'
import { PROGRAMS } from '../lib/programs'
import { Card } from './ui'
import { useDevice } from './shell/device'
import { isViewShown } from '../lib/trackChoices'

/**
 * "Today's plan" · a compact daily command-centre. It *summarises and links*
 * (habits left · workout status · tasks due · pull-up program day) instead of
 * re-rendering those views, so the day is actionable from one screen without
 * duplicating the dedicated views (see DECISIONS D-34). Tap a chip to jump in.
 *
 * **It takes the day from the route.** Every figure on it used to be computed
 * against `todayISO()` regardless of where the cursor was, so stepping back a
 * day on Today's Morning surface left this card reporting *today's* habits,
 * tasks, workout and at-risk streaks under a header that said otherwise. The
 * default keeps the two call sites that genuinely mean "now" unchanged.
 */
export function TodayPlanCard({ date: day = todayISO() }: { date?: string }) {
  const { data } = useJournal()
  const navigate = useNav()
  const isToday = day === todayISO()

  // `dayHabitSummary`, the reader the Habits card and the masthead use — not
  // `dayCompletion`, which counts AVOID habits too (kept or slipped), so this
  // card said "9 habits left" under a Habits card saying "0 of 8 done".
  const cov = dayHabitSummary(data, day, { includeArchived: data.settings.trackerShowArchived })
  const habitsLeft = cov.due - cov.done

  // Streaks at risk that day: `atRiskHabits`, not a second opinion of it.
  //
  // This was four lines of inline predicate, and it had drifted from the
  // shared one in three ways:
  //
  // 1. **It omitted `h.avoid`**, so a quit habit could be "at risk" — the
  //    card printed “Your 3-day Alcohol streak is at risk · tap to keep them
  //    alive”, which is the app asking you to drink.
  // 2. **`log.includes(h.id)` is only a correct done-test for `check`
  //    habits**, which is why it also had to filter the other types out. So a
  //    count, timer or limit habit could never appear here at all.
  //    `habitDoneOn` handles every type, so that filter goes with it.
  // 3. It read `habitLog` directly, which `habitSkips` does not appear in.
  //
  // The threshold stays 3 (the shared helper returns ≥ 2) because this card
  // says "your N-day streak" in a band at the top of Today, and two days is
  // not yet a streak worth interrupting someone over.
  const atRisk = atRiskHabits(data, day).filter((r) => r.streak >= 3)
  // `trackers` redirects to Today, so navigating there only jumped to the top
  // (COD-500). The habits are on Today's Day tab: bring their card into
  // view there, or open the tab (this card sits on Tasks, 2026-12-22).
  const toHabits = () => {
    const card = document.querySelector('#today-habits > *')
    if (card) card.scrollIntoView({ behavior: 'smooth', block: 'center' })
    else navigate('today')
  }
  const tasksDue = data.entries.filter((e) => e.type === 'task' && isOpenStatus(e.status) && e.date && e.date <= day).length
  const workedOut = data.workouts.some((w) => w.date === day) || (data.pickleball ?? []).some((p) => p.date === day)
  const focusMin = (data.devSessions ?? []).filter((s) => s.date === day).reduce((a, s) => a + s.durationMin, 0)

  // Program progress (days fully checked off), for EVERY built-in program.
  //
  // This used to look up `pullup-zero` by id and nothing else, so the 12-week
  // hypertrophy block never reached Today no matter how far through it you
  // were — a gap that only got more obvious once it became a Body tab of its
  // own. `Goals` already loops `PROGRAMS`; this now matches it.
  //
  // Rest days are excluded from the total for the same reason Goals excludes
  // them: a day with no exercises can never be completed, so counting it made
  // 100% unreachable. That bug was fixed on Goals and left here.
  const done = data.settings.programDone ?? []
  const programs = PROGRAMS.map((p) => {
    let dayDone = 0
    let dayTotal = 0
    for (const w of p.weeks) for (const d of w.days) {
      if (!d.exercises.length) continue
      dayTotal++
      if (d.exercises.every((_, i) => done.includes(`${p.id}-w${w.week}d${d.day}-e${i}`))) dayDone++
    }
    return { p, dayDone, dayTotal }
  }).filter(({ dayDone, dayTotal }) => dayDone > 0 && dayDone < dayTotal)

  const chips: { label: string; color: string; icon: typeof CheckSquare; to: Parameters<typeof navigate>[0]; done: boolean }[] = [
    { label: habitsLeft > 0 ? `${habitsLeft} habit${habitsLeft === 1 ? '' : 's'} left` : 'Habits done', color: 'green', icon: CheckSquare, to: 'trackers', done: cov.due > 0 && habitsLeft === 0 },
    { label: workedOut ? 'Workout logged' : 'No workout yet', color: 'teal', icon: Barbell, to: 'fitness', done: workedOut },
    { label: tasksDue > 0 ? `${tasksDue} task${tasksDue === 1 ? '' : 's'} due` : 'Tasks clear', color: 'sec', icon: ListChecks, to: 'plan', done: tasksDue === 0 },
  ]
  // `short` and `home` come off the program record, so adding a third program
  // is a data change and nothing here needs finding. The chip has room for a
  // word, not for "12-Week Hypertrophy Block" — that is what `short` is for.
  for (const { p, dayDone, dayTotal } of programs) {
    chips.push({
      label: `${p.short} ${dayDone}/${dayTotal}`,
      color: 'peach',
      icon: p.home === 'pullups' ? ArrowLineUp : Barbell,
      to: p.home,
      done: false,
    })
  }
  if (focusMin > 0) chips.push({ label: `${focusMin}m focused`, color: 'lavender', icon: Timer, to: 'focus', done: true })
  // `trackers` stands for the habits (it redirects to Today, which is never off).
  const shownChips = chips.filter((c) => isViewShown(c.to === 'trackers' ? 'insights-habits' : c.to, data.settings))

  // Week-at-a-glance (folded in from the old Coverage card to keep Today to one
  // summary card · avoids the "crowded Today" con from DECISIONS D-34).
  const week = weekCoverage(data, day, 7)
  const weekScore = Math.round((week.reduce((a, d) => a + d.score, 0) / week.length) * 100)
  /* A PHONE LOGS, A DESKTOP READS. On a phone this card is its chips alone:
     the week strip is a bar chart, and the streak button repeated the
     summary's "3 streaks at risk" and the habit rows' red "!" — and its
     target, `trackers`, redirects to Today, so the tap only jumped to the
     top of the page it was already on (measured: scrollY 1762 → 0). */
  const phone = useDevice() === 'mobile'

  return (
    <Card
      band
      title={isToday ? 'Today’s plan' : `Plan · ${prettyDay(day)}`}
      hideInfo
      right={phone ? undefined : <span className="text-label text-fg-2">week {weekScore}%</span>}
    >
      {!phone && atRisk.length > 0 && (
        <button onClick={toHabits} className="mb-3 flex min-h-11 w-full items-center gap-2 rounded-control border px-3 py-2 text-left text-body" style={{ borderColor: cat('peach') + '66', background: cat('peach') + '14', color: onRaised('peach') }}>
          <AppIcon as={Flame} size="sm" /> {atRisk.length === 1 ? `Your ${atRisk[0].streak}-day ${atRisk[0].habit.name} streak is at risk` : `${atRisk.length} streaks at risk`} · tap to keep them alive
        </button>
      )}
      <div className="flex flex-wrap gap-2">
        {shownChips.map((c) => {
          const Icon = c.icon
          return (
            <button
              key={c.label}
              onClick={() => (c.to === 'trackers' ? toHabits() : navigate(c.to))}
              /* The accent lives in the border, the fill and the icon; the TEXT is
                 fg-1 (fg-2 once done). Accent-on-its-own-wash measured 4.21:1 in
                 latte on a phone — the CLAUDE.md calibration trap, hidden on
                 desktop by the book cover's gradient leaving axe no ground. */
              className={`press-3d inline-flex min-h-11 items-center gap-2 rounded-pill border px-3 py-2 text-body ${c.done ? 'text-fg-2' : 'text-fg-1'}`}
              style={{ borderColor: cat(c.color) + '55', background: cat(c.color) + (c.done ? '14' : '22') }}
            >
              <AppIcon as={Icon} size="sm" style={{ color: onRaised(c.color) }} /> {c.label}{c.done && (phone ? <span className="sr-only">, done</span> : ' ✓')}
            </button>
          )
        })}
      </div>
      {/* WEEK STRIP · height carries the score, colour repeats it.

          This was seven fixed-height blocks tinted from a three-bucket scale,
          which reads as "seven identical bars" for any week where the days
          land in one bucket — on a real journal that is most weeks, and it
          took loading demo data to see it. A chart whose marks are all the
          same size is not a chart.

          Height is the primary encoding now (position/length beats colour for
          comparing magnitudes), with a 2px floor so a zero day still shows
          where it sits rather than vanishing into the track. Colour stays as
          the redundant cue, which is what keeps it readable for anyone who
          cannot separate the hues. */}
      {!phone && <div
        className="mt-3 flex gap-2 border-t border-line pt-3"
        role="img"
        aria-label={`Coverage this week: ${week.map((d) => `${WEEKDAYS[new Date(d.date + 'T00:00').getDay()]} ${Math.round(d.score * 100)}%`).join(', ')}`}
      >
        {week.map((d) => {
          const pct = Math.round(d.score * 100)
          return (
            <div key={d.date} className="flex flex-1 flex-col items-center gap-1" title={`${prettyDay(d.date)}: ${pct}% covered`}>
              <div
                className="flex h-10 w-full items-end rounded"
                style={{ background: over(cat('surface1'), cardSurface(), 0.5), outline: d.date === day ? `1px solid ${cat('sec')}` : 'none' }}
              >
                {/* ONE HUE, STEPPED BY THE VALUE — not three buckets.

                    The buckets were `>=99 green · >=50 yellow · >0 peach`, and
                    a real week lands inside ONE of them: the demo's seven days
                    are 78–93, so the strip painted seven identical blocks in
                    latte's `yellow`, which is the olive-gold this repo had to
                    re-pick by hue to make legible at all. A wall of mustard,
                    and a colour scale carrying no information.

                    Magnitude wants a sequential ramp, so the fill is `green`
                    mixed toward the track by the score itself — 40% at zero,
                    100% at a full day. Height stays the primary encoding and
                    the number is printed underneath; colour is the redundant
                    cue it was always meant to be. `over()` flattens the mix to
                    a real hex, so what ships is a token-derived value a gate
                    can read rather than an alpha suffix. */}
                <div
                  className="w-full rounded transition-[height] duration-(--dur-slow)"
                  style={{
                    height: `max(2px, ${pct}%)`,
                    background: d.score > 0
                      ? over(cat('green'), over(cat('surface1'), cardSurface(), 0.5), 0.4 + 0.6 * d.score)
                      : cat('surface1'),
                  }}
                />
              </div>
              {/* The number, because height alone cannot separate a lived-in
                  week. A real journal sits between 70% and 100%, and across a
                  32px track that whole range was 9px — seven bars that looked
                  identical for the second pass running. A taller track buys
                  resolution; printing the value ends the argument. */}
              <span className="text-label tabular-nums text-fg-2">{pct}</span>
              <span className="text-label text-fg-2">{WEEKDAYS[new Date(d.date + 'T00:00').getDay()]}</span>
            </div>
          )
        })}
      </div>}
    </Card>
  )
}
