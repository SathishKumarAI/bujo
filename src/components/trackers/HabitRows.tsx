import { useState } from 'react'
import { isScheduledOn } from '../../lib/schedule'
import type { Habit, JournalData } from '../../lib/types'
import { HabitCards } from './HabitCards'

/** Tiles shown before "Show N more" (redesign brief, Today: eight habits). */
const FIRST = 8

/**
 * THE DAY'S HABITS · the ones scheduled for the day, eight at a time.
 *
 * Owns which habits Today draws: `isScheduledOn` (an inline weekday test once
 * offered habits that had not begun yet, COD-199) and the "Show N more" cap.
 * Does NOT own the drawing (`HabitCards`, tiles at every width).
 *
 * It was one row per habit with a seven-day strip beside it. The brief moved
 * the week off the daily checklist ("the history makes a daily checklist read
 * like a report"); the month grid in Today's "Trends" row still
 * holds every day, so no history is lost.
 *
 * The wrapper is the `habits` container: the tiles go to four columns when
 * THEIR column is wide enough, not when the window is (CLAUDE.md, any
 * breakpoint inside a page column is a container query).
 */
export function HabitRows({
  habits,
  data,
  today,
  onToggle,
  onSetValue,
  onSkip,
  first = FIRST,
}: {
  /** Tiles before "Show N more"; Today's phone Habits tab shows six. */
  first?: number
  habits: Habit[]
  data: JournalData
  today: string
  onToggle: (date: string, id: string) => void
  onSetValue: (date: string, id: string, value: number) => void
  /** "Skip this day" on a missed day (`toggleHabitSkip`). */
  onSkip?: (id: string, day: string) => void
}) {
  const [all, setAll] = useState(false)
  const todays = habits.filter((h) => isScheduledOn(h, today))
  // Empty state: one sentence; the action is "Add a habit" right under it.
  if (todays.length === 0) return <p className="text-body text-fg-2">No habits for this day yet. Add one to start ticking it off.</p>
  const rest = todays.length - first

  return (
    <div className="@container/habits">
      <HabitCards habits={all ? todays : todays.slice(0, first)} data={data} today={today} onToggle={onToggle} onSetValue={onSetValue} onSkip={onSkip} />
      {rest > 0 && (
        <button
          type="button"
          aria-expanded={all}
          onClick={() => setAll((a) => !a)}
          className="mt-3 min-h-11 text-body font-semibold text-sec-text hover:underline"
        >
          {all ? 'Show fewer' : `Show ${rest} more`}
        </button>
      )}
    </div>
  )
}
