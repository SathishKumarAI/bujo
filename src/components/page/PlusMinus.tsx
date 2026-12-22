import { Minus, Plus } from '@/components/icons'
import { Icon } from '@/components/Icon'
import { useId } from 'react'

/**
 * A number with large minus and plus buttons (round two: "Minus and plus
 * buttons for numbers such as pounds, reps and minutes").
 *
 * Owns: the drawing and the arithmetic of one step. Does NOT own the value:
 * it is a STRING, the way every training form here holds its numbers, because
 * `''` is "not said" and must not become 0 (a 0-0 game, a 0 lb set).
 *
 * The number stays typeable for a big jump; the buttons are 52px, over the
 * 44px floor, in the section's soft color.
 */
export function PlusMinus({ label, value, onChange, step = 1, min = 0, max = 9999, placeholder = '0' }: {
  label: string
  value: string
  onChange: (v: string) => void
  step?: number
  min?: number
  max?: number
  /** Drawn while the value is `''`; also where the first press starts from. */
  placeholder?: string
}) {
  const id = useId()
  const clamp = (n: number) => Math.min(max, Math.max(min, n))
  const start = value.trim() === '' ? Number(placeholder) || 0 : Number(value) || 0
  const nudge = (by: number) => onChange(String(clamp(Math.round((start + by) * 100) / 100)))
  const btn = 'grid size-13 shrink-0 place-items-center rounded-control bg-sec-soft text-sec-text transition-[filter] hover:brightness-95 disabled:opacity-40'
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-2 block text-body font-medium text-fg-1">{label}</label>
      <div className="flex items-center gap-2">
        <button type="button" className={btn} aria-label={`Decrease ${label}`} onClick={() => nudge(-step)} disabled={value !== '' && Number(value) <= min}>
          <Icon as={Minus} size="md" />
        </button>
        <input
          id={id}
          type="number"
          inputMode="decimal"
          min={min}
          max={max}
          step={step}
          value={value}
          placeholder={placeholder}
          onChange={(e) => {
            const raw = e.target.value
            if (raw === '') return onChange('')
            const n = Number(raw)
            if (Number.isFinite(n)) onChange(String(clamp(n)))
          }}
          className="num h-13 w-20 [appearance:textfield] rounded-control [&::-webkit-inner-spin-button]:appearance-none border border-transparent bg-transparent text-center text-display font-bold text-fg-1 placeholder:text-fg-2 hover:border-input focus-visible:border-input focus-visible:outline-none"
        />
        <button type="button" className={btn} aria-label={`Increase ${label}`} onClick={() => nudge(step)} disabled={Number(value) >= max}>
          <Icon as={Plus} size="md" />
        </button>
      </div>
    </div>
  )
}
