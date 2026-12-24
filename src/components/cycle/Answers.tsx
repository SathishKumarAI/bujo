import type { ReactNode } from 'react'
import { PRESSED, type Meaning } from './marks'

/**
 * ONE QUESTION AND ITS ANSWERS, drawn the way the Cycle brief draws them:
 * square 4px buttons with a visible border, a pressed answer filled in its
 * question's color with a check mark, and a real fieldset and legend.
 *
 * Owns: the drawing of an answer row. Does not own: what an answer stores
 * (`lib/cycleDay.ts`). Not `ChipPick`, because the brief rules out pill
 * shapes on this page and gives each question its own color.
 */
export function Answers({ legend, options, isOn, onPress, meaning = 'ink', after, id }: {
  legend: ReactNode
  options: { id: string; label: string }[]
  isOn: (id: string) => boolean
  onPress: (id: string) => void
  meaning?: Meaning
  /** Drawn under the row, inside the fieldset (the Heavy line). */
  after?: ReactNode
  id?: string
}) {
  return (
    <fieldset id={id} className="min-w-0">
      <legend className="mb-2 text-body font-bold text-fg-1">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const on = isOn(o.id)
          return (
            <button
              key={o.id}
              type="button"
              aria-pressed={on}
              onClick={() => onPress(o.id)}
              className={`min-h-12 rounded-control border-[1.5px] px-4 py-2 text-body ${on
                ? `${PRESSED[meaning]} font-bold`
                : 'border-line-strong bg-card text-fg-1 hover:border-fg-1'}`}
            >
              {on && <span aria-hidden="true">✓ </span>}{o.label}
            </button>
          )
        })}
      </div>
      {after}
    </fieldset>
  )
}
