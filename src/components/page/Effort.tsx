import { cn } from '../../lib/cn'
import { EFFORT_WORDS, effortWord } from '../../lib/effort'

/**
 * EFFORT AS FOUR WORDS, the same in every sport (round two). The words and
 * how they map onto the stored 1 to 10 RPE are `lib/effort.ts`; nothing
 * stored changes. Pressing the chosen word clears it: effort is optional.
 */
export function EffortChips({ value, onChange, label = 'Effort' }: {
  value: string
  onChange: (rpe: string) => void
  label?: string
}) {
  const on = effortWord(value)
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-body font-medium text-fg-1">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {EFFORT_WORDS.map((e) => {
          const pressed = on === e.word
          return (
            <button
              key={e.word}
              type="button"
              aria-pressed={pressed}
              onClick={() => onChange(pressed ? '' : String(e.rpe))}
              className={cn(
                'inline-flex min-h-11 items-center rounded-pill px-4 text-body font-medium transition-colors',
                pressed ? 'bg-sec-fill text-sec-on-fill' : 'bg-card text-fg-1 shadow-[inset_0_0_0_1px_var(--color-input)] hover:bg-sec-soft',
              )}
            >
              {e.word}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}
