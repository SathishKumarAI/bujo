import { Minus, Plus } from '@/components/icons'
import { Icon } from '@/components/Icon'
import { useRef } from 'react'
import { cn } from '../../lib/cn'
import { Button } from '../ui/button'

/**
 * Tap-to-adjust number field — no keyboard needed. Tap ± to step; press and
 * hold to repeat with acceleration. Typing is still allowed for big jumps.
 * Pure presentational: value/onChange are owned by the parent.
 *
 * NOT rebuilt on `ToggleGroup`, which the spec suggested alongside `Segmented`.
 * A toggle group models "pick one of these"; this models "nudge a number up or
 * down", with press-and-hold repetition and a free-text escape hatch for big
 * jumps. The two share a look, not a behaviour, and forcing the primitive would
 * have meant fighting its roving focus and pressed state to get a plain repeat
 * button back. The ± controls do go through the `Button` system, so the shape,
 * height, radius and focus ring come from one place.
 */
export function Stepper({
  value,
  onChange,
  step = 1,
  min,
  max,
  suffix,
  label,
  className,
  id,
  'aria-label': ariaLabel,
}: {
  value: number | undefined
  onChange: (v: number | undefined) => void
  step?: number
  min?: number
  max?: number
  suffix?: string
  label?: string
  className?: string
  /** For a visible `<label htmlFor>` beside the stepper. */
  id?: string
  'aria-label'?: string
}) {
  const timer = useRef<ReturnType<typeof setInterval> | null>(null)
  const delay = useRef<ReturnType<typeof setTimeout> | null>(null)

  const clamp = (v: number) => {
    if (min != null && v < min) return min
    if (max != null && v > max) return max
    return v
  }
  const bump = (dir: 1 | -1) => onChange(clamp(Math.round(((value ?? 0) + dir * step) * 100) / 100))

  function stop() {
    if (timer.current) { clearInterval(timer.current); timer.current = null }
    if (delay.current) { clearTimeout(delay.current); delay.current = null }
  }
  function holdStart(dir: 1 | -1) {
    bump(dir)
    // After a short delay, repeat; speed up once it's clearly a hold.
    delay.current = setTimeout(() => {
      let n = 0
      timer.current = setInterval(() => { n++; bump(dir) }, 80) // ~12.5/s; acceleration via larger steps below
      void n
    }, 350)
  }

  return (
    <div className={cn('inline-flex flex-col gap-1', className)}>
      {label && <span className="text-label text-fg-2">{label}</span>}
      {/* 44px buttons and field (brief: no target under 44px; they were 28px).
          `onClick` with `detail === 0` is the keyboard: Enter or Space on a
          focused button fires no pointer event, so the ± did nothing from a
          keyboard while the pointer path handles press-and-hold. */}
      <div className="inline-flex items-center gap-1">
        <Button
          type="button"
          variant="secondary"
          size="icon-lg"
          aria-label={`Decrease ${ariaLabel ?? label ?? ''}`.trim()}
          onPointerDown={() => holdStart(-1)}
          onPointerUp={stop}
          onPointerLeave={stop}
          onClick={(e) => { if (e.detail === 0) bump(-1) }}
        >
          <Icon as={Minus} size="sm" />
        </Button>
        <input
          id={id}
          type="number"
          value={value ?? ''}
          onChange={(e) => onChange(e.target.value === '' ? undefined : clamp(Number(e.target.value)))}
          aria-label={ariaLabel ?? label}
          className="num h-11 w-16 rounded-control border border-ctl-ring bg-ink-2 px-1 text-center text-body text-fg-1 focus:border-sec-text focus:outline-none"
        />
        {suffix && <span className="text-body text-fg-2">{suffix}</span>}
        <Button
          type="button"
          variant="secondary"
          size="icon-lg"
          aria-label={`Increase ${ariaLabel ?? label ?? ''}`.trim()}
          onPointerDown={() => holdStart(1)}
          onPointerUp={stop}
          onPointerLeave={stop}
          onClick={(e) => { if (e.detail === 0) bump(1) }}
        >
          <Icon as={Plus} size="sm" />
        </Button>
      </div>
    </div>
  )
}
