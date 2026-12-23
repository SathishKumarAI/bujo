import { Smiley, SmileyAngry, SmileyLaugh, SmileyMeh, SmileySad, type Icon as IconGlyph } from '@/components/icons'
import { Icon } from '@/components/Icon'
import { cn } from '../../lib/cn'

/** Faces mapped to a 0–10 value — one tap to rate, no slider drag. Outline
 *  icons, not emoji, since 2026-12-22 (sub-screen review: no emoji in the
 *  interface). */
const FACES: { face: IconGlyph; value: number; label: string }[] = [
  { face: SmileyAngry, value: 2, label: 'awful' },
  { face: SmileySad, value: 4, label: 'low' },
  { face: SmileyMeh, value: 6, label: 'okay' },
  { face: Smiley, value: 8, label: 'good' },
  { face: SmileyLaugh, value: 10, label: 'great' },
]

/**
 * Face rating row for a 0–10 metric (mood, energy…). One tap sets the value;
 * tapping the selected face again clears it. Pure presentational.
 */
export function EmojiScale({
  value,
  onChange,
  label,
  className,
}: {
  value: number | undefined
  onChange: (v: number | undefined) => void
  label?: string
  className?: string
}) {
  // The active face is the nearest one at or above the current value.
  const active = value == null ? null : FACES.reduce((a, b) => (Math.abs(b.value - value) < Math.abs(a.value - value) ? b : a)).value

  return (
    <div className={cn('inline-flex flex-col gap-0.5', className)}>
      {label && <span className="text-label text-fg-2">{label}</span>}
      <div className="inline-flex gap-1">
        {FACES.map((f) => (
          <button
            key={f.value}
            type="button"
            aria-label={`${label ?? 'Rate'}: ${f.label}`}
            aria-pressed={active === f.value}
            onClick={() => onChange(active === f.value ? undefined : f.value)}
            className={cn(
              'grid size-11 place-items-center rounded-control border transition-transform active:scale-95',
              active === f.value ? 'border-sec-text bg-sec-soft text-sec-text' : 'border-input text-fg-2 hover:text-fg-1',
            )}
          >
            <Icon as={f.face} size="lg" active={active === f.value} />
          </button>
        ))}
      </div>
    </div>
  )
}
