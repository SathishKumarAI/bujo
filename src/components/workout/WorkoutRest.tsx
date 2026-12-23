import { Button } from '../ui/button'
import { mmssOf, useCountdown } from '../program/useCountdown'

/**
 * WORKOUT MODE'S REST (redesign prompt 8.4, mockup 4-rest-timer): the big
 * countdown that starts by itself after Set done.
 *
 * Skip rest and Add 30 seconds are the only choices while resting. When the
 * rest is over the one button says what is next ("Start Bench press, set 2").
 * Counts with `program/useCountdown`, the same deadline clock as the
 * program's `RestTimer`. Remount (a new `key`) to restart.
 *
 * Add 30 seconds tells `onAdd`, which remembers the longer rest for the
 * exercise, the way `RestTimer`'s +30s does on Strength (`lib/rest.ts`).
 */
export function WorkoutRest({ seconds, endsAt, why, next, onSkip, onAdd }: {
  seconds: number
  /** When the rest ends (epoch ms); a resumed rest keeps its deadline. */
  endsAt?: number
  /** "You did 12 reps, so rest 30 seconds". */
  why: string
  /** "Bench press, set 2". */
  next: string
  onSkip: () => void
  onAdd: () => void
}) {
  const { left, over, add } = useCountdown(seconds, endsAt)
  return (
    <div className="flex flex-col items-center gap-2 py-4 text-center">
      <p className="text-body text-fg-2">{over ? 'Rest over' : `Rest before ${next}`}</p>
      {/* `aria-live="off"`: a countdown that spoke every second would talk
          over everything. The end is said once, below. */}
      <span role="timer" aria-live="off" className="num text-answer font-bold text-sec-text">{mmssOf(left)}</span>
      <p className="text-body text-fg-2">{why}</p>
      <div className="mt-3 flex flex-wrap justify-center gap-3">
        <Button variant="primary" size="lg" onClick={onSkip}>{over ? `Start ${next}` : 'Skip rest'}</Button>
        {!over && <Button variant="secondary" size="lg" onClick={() => { add(30_000); onAdd() }}>Add 30 seconds</Button>}
      </div>
      <span className="sr-only" aria-live="polite">{over ? `Rest over. Next: ${next}` : ''}</span>
    </div>
  )
}
