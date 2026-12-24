import { ArrowLineUp, Barbell, BookOpen, Flame, PersonSimpleRun, Target, Trophy } from '@/components/icons'
import { useJournal } from '../store'
import { Page } from '../components/shell/Page'
import { todayISO, dayDiff, weekColumn } from '../lib/date'
import { goalFraction, goalMet, goalOnPace } from '../lib/goals'
import { weeklyActiveMinutes } from '../lib/fitness'
import { pickleTotals } from '../lib/pickleball'
import { finishedThisYear } from '../lib/reading'
import { weeklyHabitCount } from '../lib/stats'
import { PROGRAMS } from '../lib/programs'
import { daysCounted } from '../lib/challenges'
import type { ViewId } from '../components/shell/viewChrome'
import { useDevice } from '../components/shell/device'
import { GoalsPhone } from '../components/goals/GoalsPhone'
import { GoalsDesktop, type GoalGroup } from '../components/goals/GoalsDesktop'

interface Goal {
  label: string
  detail: string
  value: number
  target: number
  color: string
  icon: typeof Target
  to: ViewId
  /**
   * The target is a **cap**, not a finish line — an avoid habit. Being under it
   * is success, and the bar fills toward failure. Nothing recorded this before
   * COD-48, so "Caffeine 2 of 5" counted as a miss.
   */
  avoid?: boolean
  /**
   * How far through this goal's period we are, 0–1 — the bar the goal should
   * have reached by now. `undefined` for goals with no period at all (a
   * training program, streak-vs-best): those cannot be off pace, and saying so
   * is not the same as saying they are on it.
   */
  elapsed?: number
  /** Which card it sits in on a desktop (round two). */
  group: GoalGroup
}

/**
 * One cross-view roll-up of every active goal: weekly habit goals, the fitness
 * active-minutes target, running challenges, training-program completion, and
 * the abstinence streak. Whole-number progress; tap any row to jump to its home.
 */
export function Goals() {
  const { data } = useJournal()
  const phone = useDevice() === 'mobile'
  const today = todayISO()
  const goals: Goal[] = []
  // How far through the current week and year we are. A "this week" goal at 2 of
  // 7 on a Wednesday is not behind — it is Wednesday. Without this the page can
  // only say "met", and "1 of 7 met" mid-week reads as a failure that has not
  // happened. `weekColumn` is 0-based, so day 1 of the week is 1/7 elapsed.
  const weekStart = data.settings.weekStart ?? 0
  const weekElapsed = (weekColumn(today, weekStart) + 1) / 7
  const yearElapsed = (dayDiff(`${today.slice(0, 4)}-01-01`, today) + 1) / 365

  // Per-habit weekly goals.
  for (const h of data.habits) {
    if (h.archived || !h.weeklyGoal) continue
    goals.push({
      label: `${h.emoji ? h.emoji + ' ' : ''}${h.name}`,
      detail: h.avoid ? 'this week, at most' : 'this week',
      value: weeklyHabitCount(data, h.id, today),
      target: h.weeklyGoal,
      color: h.color,
      icon: Target,
      to: 'trackers',
      avoid: h.avoid,
      elapsed: weekElapsed,
      group: h.avoid ? 'limit' : 'week',
    })
  }

  // Fitness weekly active minutes.
  const fitGoal = data.settings.fitnessGoalMin ?? 150
  goals.push({
    label: 'Active minutes',
    detail: 'this week',
    value: weeklyActiveMinutes(data, today),
    target: fitGoal,
    color: 'teal',
    icon: PersonSimpleRun,
    to: 'fitness',
    elapsed: weekElapsed,
    group: 'week',
  })

  // Weekly pickleball games.
  if (data.settings.pickleballGoalGames) {
    goals.push({
      label: 'Pickleball games',
      detail: 'this week',
      value: pickleTotals(data, 7, today).games,
      target: data.settings.pickleballGoalGames,
      color: 'teal',
      icon: Trophy,
      to: 'pickleball',
      elapsed: weekElapsed,
      group: 'week',
    })
  }

  // Active challenges.
  for (const c of data.challenges ?? []) {
    if (c.archived) continue
    const elapsed = Math.min(c.durationDays, dayDiff(c.startDate, today) + 1)
    if (elapsed < 1) continue
    // The count Challenges shows, read from the one helper (Task 10: the two
    // pages said 10 of 75 and 7 of 75 for one challenge).
    goals.push({
      label: c.name,
      detail: `${c.durationDays}-day challenge`,
      value: daysCounted(data, c, today),
      target: c.durationDays,
      color: 'mauve',
      icon: Flame,
      to: 'challenges',
      elapsed: elapsed / c.durationDays,
      group: 'long',
    })
  }

  // Training-program completion.
  const done = data.settings.programDone ?? []
  for (const p of PROGRAMS) {
    // Only count days that actually have exercises · rest/empty days can never
    // be "done", so including them in the target made 100% unreachable.
    const totalDays = p.weeks.reduce((a, w) => a + w.days.filter((d) => d.exercises.length > 0).length, 0)
    const dayDone = p.weeks.reduce(
      (a, w) => a + w.days.filter((d) => d.exercises.length > 0 && d.exercises.every((_, i) => done.includes(`${p.id}-w${w.week}d${d.day}-e${i}`))).length,
      0,
    )
    if (dayDone === 0) continue
    goals.push({
      label: p.name,
      detail: 'program days',
      value: dayDone,
      target: totalDays,
      color: 'green',
      // `home` lives on the program record. It used to be derived here from the
      // id, which is how this row kept pointing at Strength after the
      // hypertrophy block moved to its own Body tab.
      icon: p.home === 'pullups' ? ArrowLineUp : Barbell,
      to: p.home,
      group: 'long',
    })
  }

  // Yearly reading goal (books finished this year).
  if (data.settings.readingGoalBooks) {
    goals.push({
      label: 'Books read',
      detail: 'this year',
      value: finishedThisYear(data.books ?? [], today),
      target: data.settings.readingGoalBooks,
      color: 'sky',
      icon: BookOpen,
      to: 'reading',
      elapsed: yearElapsed,
      group: 'long',
    })
  }

  // Abstinence streak vs personal best. On a first streak best may be 0, so
  // treat the effective best as max(best, cur) — the current run becomes the bar.
  if (data.settings.nofapEnabled) {
    const cur = Math.max(0, dayDiff(data.nofap.startedOn, today))
    const best = Math.max(data.nofap.best, cur)
    goals.push({
      label: 'Streak vs. best',
      detail: `${cur} of ${best} days`,
      value: cur,
      target: best,
      color: 'peach',
      icon: Flame,
      to: 'recovery',
      group: 'long',
    })
  }

  // Three different facts, and two of them used to share the word "on track"
  // (COD-48). Each one now says which question it answers.
  const met = goals.filter((g) => goalMet(g.value, g.target, g.avoid)).length
  // "Overall progress" (a mean of books, water and workouts) went in round
  // two: it had no useful meaning. 80–99% of a cap is "you are about to blow
  // it", so that one stays, said in the status line.
  const inBand = (g: Goal) => { const p = goalFraction(g.value, g.target); return p >= 0.8 && p < 1 }
  const closeToCap = goals.filter((g) => g.avoid && inBand(g)).length
  // On pace: keeping up with the clock, which is a different question from met
  // and the one the reader actually wants mid-week. Only goals with a period
  // can answer it — a training program has no deadline, so it is excluded
  // rather than counted as behind.
  const timed = goals.filter((g) => g.elapsed != null)
  const onPace = timed.filter((g) => goalOnPace(goalFraction(g.value, g.target), g.elapsed!, g.avoid)).length

  // A phone logs: your own goals first as rows you move, the derived ones as
  // rows you read (`GoalsPhone`). Returned after every hook.
  if (phone) {
    return <GoalsPhone goals={goals} summary={`${met} of ${goals.length} met${closeToCap ? ` · ${closeToCap} near the cap` : ''}`} />
  }

  const status = goals.length
    ? `${met} of ${goals.length} met${timed.length ? `, ${onPace} on pace` : ''}${closeToCap ? `, ${closeToCap} close to the limit` : ''}.`
    : 'Every active target in one place.'
  return (
    <Page width="wide" className="gap-0 sm:gap-0">
      <GoalsDesktop goals={goals} status={status} />
    </Page>
  )
}
