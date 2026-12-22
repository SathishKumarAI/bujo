import { Ring } from '../ui/ring'
import { OVER_SLACK, type Targets } from '../../lib/nutritionReview'

/**
 * LEFT TODAY · calories left as one large number, then a ring each for
 * protein, carbs and fat (round two brief, Body: Nutrition).
 *
 * Owns: the drawing and the words under each ring. Does NOT own the targets
 * (`targetsOf`) or the calorie verdict sentence (the view's `calorieState`,
 * which the colored header prints).
 *
 * Protein is a FLOOR and carbs and fat are LIMITS, so each ring says its
 * direction in words ("at least 120 g") and its state in words ("34 g to
 * go", "9 g over"). The ring colour repeats that; it is never the only sign.
 */
export function LeftToday({ metric, targets }: {
  metric?: { calories?: number; protein?: number; carbs?: number; fat?: number }
  targets: Targets
}) {
  const kcal = metric?.calories ?? 0
  const left = targets.calories - kcal
  const rings = [
    { key: 'protein' as const, label: 'Protein', floor: true },
    { key: 'carbs' as const, label: 'Carbs', floor: false },
    { key: 'fat' as const, label: 'Fat', floor: false },
  ]
  return (
    <div className="space-y-5">
      <div>
        <p className="num text-display leading-tight font-bold text-fg-1">
          {Math.abs(left).toLocaleString()}
          <span className="ml-2 text-body font-medium text-fg-2">{left >= 0 ? 'calories left' : 'calories over'}</span>
        </p>
      </div>
      <ul className="grid grid-cols-3 gap-2">
        {rings.map((r) => {
          const value = metric?.[r.key] ?? 0
          const target = targets[r.key]
          const state = r.floor
            ? value >= target ? { tone: 'green', text: 'Reached' } : { tone: value === 0 ? 'overlay0' : 'yellow', text: `${target - value} g to go` }
            : value > target * OVER_SLACK ? { tone: 'peach', text: `${value - target} g over` } : { tone: value === 0 ? 'overlay0' : 'green', text: `${Math.max(0, target - value)} g left` }
          return (
            <li key={r.key} className="flex min-w-0 flex-col items-center text-center">
              <Ring
                value={Math.min(value, target)}
                max={target}
                display={value}
                size={88}
                stroke={8}
                color={state.tone}
              />
              <span className="mt-1 text-body font-semibold text-fg-1">{r.label}</span>
              <span className="text-body whitespace-nowrap text-fg-2">{r.floor ? 'at least' : 'up to'} {target} g</span>
              <span className="text-body text-fg-2">{state.text}</span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
