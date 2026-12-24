import { Input } from '../ui'
import { PADS_MAX, padsValue } from '../../lib/cyclePads'

/**
 * "How many pads or tampons today?" · a number with a minus and a plus, under
 * the Heavy answer only (`DayEditor.tsx`). Optional: empty means not counted.
 * Owns the drawing; the limits are `lib/cyclePads.ts`.
 */
export function PadsCount({ value, today, onChange }: {
  value: number | undefined
  today: boolean
  onChange: (pads: number | undefined) => void
}) {
  const step = (d: number) => onChange(padsValue((value ?? 0) + d))
  const btn = 'grid size-11 place-items-center rounded-control border-[1.5px] border-line-strong bg-card text-heading font-bold text-fg-1 hover:border-fg-1 disabled:text-fg-3'
  return (
    <div className="mt-4">
      <label htmlFor="cycle-pads" className="mb-2 block text-body font-bold text-fg-1">
        {today ? 'How many pads or tampons today?' : 'How many pads or tampons that day?'}
      </label>
      <div className="flex items-center gap-2">
        <button type="button" className={btn} aria-label="One fewer pad or tampon" disabled={!value} onClick={() => step(-1)}>−</button>
        <Input
          id="cycle-pads"
          type="number"
          min={0}
          max={PADS_MAX}
          inputMode="numeric"
          value={value ?? ''}
          onChange={(e) => onChange(padsValue(e.target.value))}
          aria-describedby="cycle-pads-help"
          className="num min-h-11 w-20 text-center text-heading"
        />
        <button type="button" className={btn} aria-label="One more pad or tampon" disabled={(value ?? 0) >= PADS_MAX} onClick={() => step(1)}>+</button>
      </div>
      <p id="cycle-pads-help" className="mt-2 text-label text-fg-2">Optional. It goes on the page you print for your doctor.</p>
    </div>
  )
}
