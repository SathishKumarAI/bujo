/**
 * A drawn tick: the check stroke draws itself in when `on` turns true, and
 * the mark pops once. The uiverse.io checkbox idiom (stroke-dashoffset on a
 * path, a scale pop on the box), done with the app's tokens and keyframes.
 *
 * Owns the glyph only. The caller draws the box (size, fill, ring) because
 * every call site already has one: `trackers/HabitRows` a 28px pill button,
 * `trackers/HabitCards` the `.habit-tick` span. `aria-hidden` on purpose:
 * the button it sits in is named and pressed; the glyph says nothing extra.
 */
export function TickMark({ on, size = 14 }: { on: boolean; size?: number }) {
  return (
    <svg
      aria-hidden
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.25}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="tick-mark"
      data-on={on || undefined}
    >
      <path d="M3 8.5 6.5 12 13 4.5" pathLength={1} />
    </svg>
  )
}
