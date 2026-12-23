import type { ReactNode } from 'react'
import { useJournal } from '../../store'
import { overdueRows } from '../plan/overdue'
import { workoutSplitCounts } from '../../lib/stats'
import { taskCompletionByWeek } from '../../lib/viz'
import { todayISO } from '../../lib/date'
import { closedShare, fromFirstData, minutesByWeek, rankKinds, taskParts } from '../../lib/insightsBodyTasks'
import {
  SortOldTasksCard, TaskStandCard, TaskTrendCard, TasksGlance, TrainingGlance, WorkoutKindsCard, WorkoutMinutesCard,
} from './BodyTasks'

/**
 * The Training and Tasks cards, keyed by their id in `lib/insightsFilter.ts`,
 * with null for a card that has no data. OWNS: whether each card is drawn.
 * DOES NOT OWN: what a card draws (`BodyTasks.tsx`).
 *
 * Decided here rather than by a card returning null: the page wraps every
 * non-null entry in a `data-card` div, and in the row's auto-fit grid an
 * empty wrapper is an empty track, the half column the review removed.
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

