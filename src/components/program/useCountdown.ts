import { useEffect, useState } from 'react'

/**
 * A rest counting down against a DEADLINE, with pause and add-time.
 *
 * Out of `RestTimer` so workout mode's rest (`workout/WorkoutRest.tsx`) counts
 * the same way instead of a second opinion about time. `setInterval` is not a
 * clock: it drifts, and a background tab throttles it to about once a minute,
 * so a decrement-per-tick timer comes back from a locked screen insisting four
 * seconds have passed. The interval only forces a re-render; the number is
 * always `end - now`.
 *
 * Remount to restart (a new `key`). `endsAt` (epoch ms) resumes a rest that
 * began before a reload (`workout/resume.ts`) instead of starting it again.
 */
export function useCountdown(seconds: number, endsAt?: number) {
  const [end, setEnd] = useState(() => endsAt ?? Date.now() + seconds * 1000)
  /** Milliseconds left, frozen, while paused. `null` means running. */
  const [held, setHeld] = useState<number | null>(null)
  const [now, setNow] = useState(() => Date.now())

  const left = held ?? Math.max(0, end - now)
  const over = left === 0

  useEffect(() => {
    if (held !== null || over) return
    // 250ms so the displayed second turns over promptly.
    const id = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(id)
  }, [held, over])

  function toggle() {
    if (held === null) setHeld(left)
    else {
      setEnd(Date.now() + held)
      setNow(Date.now())
      setHeld(null)
    }
  }

  function add(ms: number) {
    if (held !== null) setHeld(held + ms)
    // `max(end, now)` so more time on a finished timer gives that much more,
    // rather than that much minus however long it has been sitting at zero.
    else {
      setEnd(Math.max(end, Date.now()) + ms)
      setNow(Date.now())
    }
  }

  return { left, over, paused: held !== null, toggle, add }
}

/** `2:05` from milliseconds left. */
export const mmssOf = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, '0')}`
