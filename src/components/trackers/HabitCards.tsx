import { Check, Minus, Plus, Warning } from '@/components/icons'
import { Icon } from '@/components/Icon'
import { prettyDay, todayISO } from '../../lib/date'
import { habitDoneOn, habitTarget, habitValueOn, isNumericHabit, isSteppableHabit, limitStatus, nextHabitValue } from '../../lib/stats'
import { HABIT_KEY } from '../../lib/recordKeys'
import { justCapturedProps, useJustCaptured } from '../CaptureReceipt'
import type { Habit, JournalData } from '../../lib/types'

/**
 * TODAY'S HABITS AS TILES, at every width (redesign brief, Today).
 *
 * OWNS: the drawing of one habit for the day. A yes/no habit is one tile you
 * tap anywhere; a counted one (water, minutes, a limit) has minus and plus at
 * 44px. Not done: the section's soft fill. Done: the section's solid fill and
 * a check, and the line under the name says "Done", so color is never the
 * only sign. A habit you avoid reads "Tap if you slipped" while clean and
 * "Slipped" with a warning mark once logged, never the done fill, because a
 * filled tile means success.
 * DOES NOT OWN: which habits are drawn or how many (`HabitRows`), or what a
 * tap writes (its props, the same helpers every reader uses).
 *
 * No week squares: the history is the month grid in "How the day adds up".
 * Accessible names keep the old wording ("Read — mark done today"), which
 * starts with the tile's name (axe 2.5.3).
 */
export function HabitCards({ habits, data, today, onToggle, onSetValue }: {
  habits: Habit[]
  data: JournalData
  today: string
  onToggle: (date: string, id: string) => void
  onSetValue: (date: string, id: string, value: number) => void
}) {
  const justCaptured = useJustCaptured()
  const when = today === todayISO() ? 'today' : `on ${prettyDay(today)}`

  return (
    <ul className="grid grid-cols-2 gap-3 @min-[40rem]/habits:grid-cols-4">
      {habits.map((h) => {
        const type = h.type ?? 'check'
        const target = habitTarget(h)
        const val = habitValueOn(data, h, today)
        const on = habitDoneOn(data, h, today)
        const fresh = justCaptured.has(HABIT_KEY(today, h.id))
        const win = on && !h.avoid
        const tile = `flex h-full min-h-[5.5rem] w-full flex-col justify-between gap-2 rounded-[1rem] p-4 text-left ${
          win ? 'bg-sec-fill text-sec-on-fill' : 'bg-sec-soft text-sec-text'
        }`
        const name = <span className="text-body leading-tight font-semibold break-words">{h.emoji && <span aria-hidden className="mr-1">{h.emoji}</span>}{h.name}</span>

        if (isSteppableHabit(h) && !h.avoid) {
          const step = type === 'timer' && target >= 20 ? 5 : 1
          const unit = type === 'timer' ? ' min' : type === 'limit' ? ' max' : h.unit ? ` ${h.unit}` : ''
          const over = limitStatus(data, h, today) === 'over'
          return (
            <li key={h.id} {...justCapturedProps(fresh)} className={tile} data-on={on || undefined}>
              {name}
              <span className="text-body tabular-nums">{val} of {target}{unit}{over ? ', over the limit' : on ? ', done' : ''}</span>
              <span className="flex items-center justify-between gap-1">
                <button type="button" className="grid size-11 place-items-center rounded-pill bg-card text-fg-1 disabled:text-fg-3" disabled={val <= 0} aria-label={`Decrease ${h.name}`} onClick={() => onSetValue(today, h.id, Math.max(0, val - step))}><Icon as={Minus} size="sm" /></button>
                <button type="button" className="grid size-11 place-items-center rounded-pill bg-card text-fg-1" aria-label={`Increase ${h.name}`} onClick={() => onSetValue(today, h.id, val + step)}><Icon as={Plus} size="sm" /></button>
              </span>
            </li>
          )
        }

        return (
          <li key={h.id} {...justCapturedProps(fresh)} className="flex">
            <button
              type="button"
              className={`${tile} motion-safe:transition-transform motion-safe:active:scale-[0.97]`}
              aria-pressed={on}
              data-on={on || undefined}
              onClick={() => (isNumericHabit(h) ? onSetValue(today, h.id, nextHabitValue(type, target, val)) : onToggle(today, h.id))}
            >
              <span className="flex w-full items-start justify-between gap-2">
                {name}
                {on && <Icon as={h.avoid ? Warning : Check} size="md" />}
              </span>{' '}
              <span className="text-body">
                {h.avoid ? (on ? 'Slipped' : 'Tap if you slipped') : on ? 'Done' : 'Tap when done'}
              </span>
              {/* The visible words are the name (axe label-content-name-
                  mismatch: an aria-label that replaced them failed in every
                  theme); the day is said after them, never instead. */}
              <span className="sr-only">, {when}</span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
