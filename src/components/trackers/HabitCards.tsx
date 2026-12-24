import { useRef, useState } from 'react'
import { Check, Minus, Plus, Warning } from '@/components/icons'
import { Icon } from '@/components/Icon'
import { prettyDay, todayISO } from '../../lib/date'
import { habitDoneOn, habitSkippedOn, habitTarget, habitValueOn, isNumericHabit, isSteppableHabit, limitStatus, nextHabitValue, weeklyHabitCount } from '../../lib/stats'
import { stampOn } from '../../lib/habitLink'
import { HABIT_KEY } from '../../lib/recordKeys'
import { justCapturedProps, useJustCaptured } from '../CaptureReceipt'
import { limitKeptOn } from '../../lib/streak'
import type { Habit, JournalData } from '../../lib/types'

/**
 * TODAY'S HABITS AS TILES, at every width (redesign brief, Today).
 *
 * OWNS: the drawing of one habit for the day. A yes/no habit is one tile you
 * tap anywhere; a counted one (water, minutes, a limit) has minus and plus at
 * 44px. Not done: the section's soft fill. Done: the section's solid fill and
 * a check, and the line under the name says "Done", so color is never the
 * only sign. A habit you avoid is worded as the win (owner, 2026-12-22): the
 * tile reads "No caffeine" and says "Kept so far" while no slip is logged
 * today, "Slipped" with a warning mark once one is. It takes the done fill
 * and a check only once its day is over and it was kept ("Kept"), because the
 * counter counts it then and not before (Day ink, item 1: stamps match the
 * count). A future day is "Not yet". A tap still logs or removes the slip.
 * An avoid habit with a `weeklyGoal` is a CAP and keeps its count instead:
 * "2 of 5 this week", a warning only once over. So a check means success.
 * A MISSED day (a past day, a habit you build, not done) shows "Skip this
 * day" under the tile; one press skips it and the same place then says "Undo
 * skip" (Cadence update, Task 7). A skipped day is not due, so it draws no
 * stamp and "N of M done" leaves it out (`habitSkippedOn`). It writes the
 * editor's own `habitSkips`, through `onSkip`.
 * DOES NOT OWN: which habits are drawn or how many (`HabitRows`), or what a
 * tap writes (its props, the same helpers every reader uses).
 *
 * A counted habit's number can be typed: press and hold + (half a second),
 * or tap the "3 of 8" line (the keyboard path), and a number field opens in
 * place. Enter or leaving the field sets it; Escape keeps the old value.
 *
 * No week squares: the history is the month grid in Today's "Trends" row.
 * Accessible names keep the old wording ("Read — mark done today"), which
 * starts with the tile's name (axe 2.5.3).
 */
export function HabitCards({ habits, data, today, onToggle, onSetValue, onSkip }: {
  habits: Habit[]
  data: JournalData
  today: string
  onToggle: (date: string, id: string) => void
  onSetValue: (date: string, id: string, value: number) => void
  /** Skip or un-skip a missed day (`toggleHabitSkip`). No button without it. */
  onSkip?: (id: string, day: string) => void
}) {
  const justCaptured = useJustCaptured()
  const [editing, setEditing] = useState<string | null>(null)
  // Press and hold on +: a timer opens the field, and the click that ends
  // the press must not also add one.
  const hold = useRef<{ timer?: ReturnType<typeof setTimeout>; fired: boolean }>({ fired: false })
  const holdStart = (id: string) => {
    hold.current.fired = false
    clearTimeout(hold.current.timer)
    hold.current.timer = setTimeout(() => { hold.current.fired = true; setEditing(id) }, HOLD_MS)
  }
  const holdEnd = () => clearTimeout(hold.current.timer)
  const when = today === todayISO() ? 'today' : `on ${prettyDay(today)}`

  return (
    <ul className="grid grid-cols-2 gap-3 @min-[40rem]/habits:grid-cols-4">
      {habits.map((h) => {
        const type = h.type ?? 'check'
        const target = habitTarget(h)
        const val = habitValueOn(data, h, today)
        const on = habitDoneOn(data, h, today)
        const fresh = justCaptured.has(HABIT_KEY(today, h.id))
        // An avoid habit's `on` is a logged SLIP (see the docstring).
        const cap = h.avoid && h.weeklyGoal ? h.weeklyGoal : 0
        const used = cap ? weeklyHabitCount(data, h.id, today) : 0
        const future = today > todayISO()
        // A limit earns its stamp when its day is over and it was kept, so a
        // tile never shows done while "N of M done" leaves it out (Day ink, item 1).
        const past = today < todayISO()
        const win = h.avoid ? past && limitKeptOn(data, h, today) : on
        const skipped = habitSkippedOn(data, h, today)
        const missed = !!onSkip && past && !h.avoid && !on && today >= h.startedOn
        const skip = missed && <SkipDay name={h.name} skipped={skipped} onPress={() => onSkip(h.id, today)} />
        const tile = `flex h-full min-h-[5.5rem] w-full flex-col justify-between gap-2 rounded-[1rem] p-4 text-left ${
          win ? 'bg-sec-sel text-sec-on-sel' : 'bg-sec-soft text-sec-text'
        }`
        const name = <span className="text-body leading-tight font-semibold break-words">{h.emoji && <span aria-hidden className="mr-1">{h.emoji}</span>}{h.avoid && !cap ? noName(h.name) : h.name}</span>

        if (isSteppableHabit(h) && !h.avoid) {
          const step = type === 'timer' && target >= 20 ? 5 : 1
          const unit = type === 'timer' ? ' min' : type === 'limit' ? ' max' : h.unit ? ` ${h.unit}` : ''
          const over = limitStatus(data, h, today) === 'over'
          return (
            <li key={h.id} {...justCapturedProps(fresh)} className={tile} data-on={on || undefined}>
              {name}
              {editing === h.id ? (
                <SetValueField name={h.name} value={val} onDone={(n) => { setEditing(null); if (n != null) onSetValue(today, h.id, n) }} />
              ) : (
                <button type="button" className="-mx-1 min-h-11 rounded-control px-1 text-left text-body tabular-nums" onClick={() => setEditing(h.id)}>
                  {/* Extra words BEFORE the visible ones (axe 2.5.3). */}
                  <span className="sr-only">Set {h.name}:</span>{' '}{val} of {target}{unit}{over ? ', over the limit' : on ? ', done' : skipped ? ', skipped' : ''}
                </button>
              )}
              <span className="flex items-center justify-between gap-1">
                <button type="button" className="grid size-11 place-items-center rounded-pill bg-card text-fg-1 disabled:text-fg-3" disabled={val <= 0} aria-label={`Decrease ${h.name}`} onClick={() => onSetValue(today, h.id, Math.max(0, val - step))}><Icon as={Minus} size="sm" /></button>
                <button
                  type="button"
                  className="grid size-11 touch-none select-none place-items-center rounded-pill bg-card text-fg-1"
                  aria-label={`Increase ${h.name}`}
                  title="Hold to type a number"
                  onPointerDown={() => holdStart(h.id)}
                  onPointerUp={holdEnd}
                  onPointerLeave={holdEnd}
                  onPointerCancel={holdEnd}
                  onContextMenu={(e) => e.preventDefault()}
                  onClick={() => {
                    if (hold.current.fired) { hold.current.fired = false; return }
                    onSetValue(today, h.id, val + step)
                  }}
                ><Icon as={Plus} size="sm" /></button>
              </span>
              {skip}
            </li>
          )
        }

        return (
          <li key={h.id} {...justCapturedProps(fresh)} className={skip ? 'flex flex-col gap-1' : 'flex'}>
            <button
              type="button"
              className={`${tile} motion-safe:transition-transform motion-safe:active:scale-[0.97]`}
              aria-pressed={h.avoid ? undefined : on}
              data-on={win || undefined}
              onClick={() => (isNumericHabit(h) ? onSetValue(today, h.id, nextHabitValue(type, target, val)) : onToggle(today, h.id))}
            >
              <span className="flex w-full items-start justify-between gap-2">
                {name}
                {win ? <Icon as={Check} size="md" /> : h.avoid && (cap ? used > cap : on) && <Icon as={Warning} size="md" />}
              </span>{' '}
              <span className="text-body">
                {cap ? `${used} of ${cap} this week${used > cap ? ', over' : ''}`
                  : h.avoid ? (on ? 'Slipped' : future ? 'Not yet' : past ? 'Kept' : 'Kept so far')
                  : on ? (stampOn(data, h, today) ?? 'Done') : skipped ? 'Skipped' : 'Tap when done'}
              </span>
              {h.avoid && <span className="sr-only">, {on ? 'tap to remove the slip' : 'tap if you had some'}</span>}
              {/* The visible words are the name (axe label-content-name-
                  mismatch: an aria-label that replaced them failed in every
                  theme); the day is said after them, never instead. */}
              <span className="sr-only">, {when}</span>
            </button>
            {skip}
          </li>
        )
      })}
    </ul>
  )
}

/** "Skip this day", or "Undo skip" once skipped. The name is said after the visible words (axe 2.5.3). */
function SkipDay({ name, skipped, onPress }: { name: string; skipped: boolean; onPress: () => void }) {
  return (
    <button type="button" onClick={onPress} className="min-h-11 self-start rounded-control px-1 text-left text-body font-semibold text-sec-text hover:underline">
      {skipped ? 'Undo skip' : 'Skip this day'}<span className="sr-only">, {name}</span>
    </button>
  )
}

/** "Caffeine" becomes "No caffeine": an avoid habit is named as the win. */
function noName(name: string): string {
  return `No ${name.charAt(0).toLowerCase()}${name.slice(1)}`
}

const HOLD_MS = 500

/** The typed number, in place of the "3 of 8" line. `onDone(null)` keeps the old value. */
function SetValueField({ name, value, onDone }: { name: string; value: number; onDone: (n: number | null) => void }) {
  const done = useRef(false)
  const finish = (raw: string | null) => {
    if (done.current) return
    done.current = true
    const n = raw == null || raw.trim() === '' ? NaN : Number(raw)
    onDone(Number.isFinite(n) ? Math.max(0, n) : null)
  }
  return (
    <input
      type="number"
      inputMode="decimal"
      min={0}
      autoFocus
      defaultValue={value}
      aria-label={`${name} amount`}
      className="min-h-11 w-full rounded-control border border-line-strong bg-card px-3 text-body tabular-nums text-fg-1"
      onFocus={(e) => e.currentTarget.select()}
      onKeyDown={(e) => {
        if (e.key === 'Enter') finish(e.currentTarget.value)
        else if (e.key === 'Escape') finish(null)
      }}
      onBlur={(e) => finish(e.currentTarget.value)}
    />
  )
}
