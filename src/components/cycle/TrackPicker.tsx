import { TRACKS, type Track } from '../../lib/cycleDay'

/**
 * "I AM TRACKING": My period, Getting pregnant, or Changes near menopause.
 *
 * Owns: the one remembered choice that decides which questions the Cycle
 * page asks. Does not own what each track hides (`lib/cycleDay.ts` and
 * `views/Cycle.tsx`). Hidden questions keep their old answers.
 */
export function TrackPicker({ value, onChange }: { value: Track; onChange: (t: Track) => void }) {
  return (
    <div role="group" aria-labelledby="cycle-track" className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
      <span id="cycle-track" className="text-body text-fg-2">I am tracking</span>
      {TRACKS.map((t) => (
        <button
          key={t.id}
          type="button"
          aria-pressed={value === t.id}
          onClick={() => onChange(t.id)}
          className={`min-h-11 border-b-4 text-body ${value === t.id ? 'border-primary font-bold text-sec-text' : 'border-transparent text-fg-1 hover:text-sec-text'}`}
        >
          {t.label}
        </button>
      ))}
    </div>
  )
}
