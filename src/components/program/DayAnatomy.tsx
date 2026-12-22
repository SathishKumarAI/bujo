import { useState } from 'react'
import { musclesForExercise } from '../../lib/fitness'
import { muscleNames } from '../../lib/muscles'
import { MuscleMap } from '../MuscleMap'
import type { ProgramDay } from '../../lib/programs'

/**
 * What the selected day works: one sentence, and the body map behind a link.
 *
 * Strength shows the same map in its right rail driven by the lift you are
 * logging; this one is driven by the whole day, which is the question the
 * Program page actually asks: "today is PUSH, what does that hit?".
 *
 * The drawing took a third of the page and four chips then repeated it (round
 * two redesign), so it now opens in place under "Body map". The capability is
 * the same; it costs one click.
 *
 * Unmapped names (cardio, "Sprints", the pull-up program's assessments)
 * contribute nothing, and a day that maps to nothing renders nothing rather
 * than a blank body.
 */
export function DayAnatomy({ day }: { day: ProgramDay }) {
  const [open, setOpen] = useState(false)
  const muscles = [...new Set(day.exercises.flatMap((e) => musclesForExercise(e.name)))]
  if (muscles.length === 0) return null
  const names = muscleNames(muscles)
  const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0]
  return (
    <div>
      <p className="text-body text-fg-1">{day.focus} works {list.toLowerCase()}.</p>
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)}
        className="mt-2 min-h-11 text-body font-semibold text-sec-text underline-offset-2 hover:underline">
        {open ? 'Hide body map' : 'Body map'}
      </button>
      {open && <div className="mt-2"><MuscleMap muscles={muscles} /></div>}
    </div>
  )
}
