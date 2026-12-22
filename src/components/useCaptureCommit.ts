import { useJournal } from '../store'
import type { CaptureCtx, CaptureResult } from '../lib/capture'
import { labelOf } from '../domain/activities'
import { EXERCISE_LIBRARY } from '../lib/fitness'
import { FOODS, withFoodAdded, type Food } from '../lib/foods'
import { isNumericHabit } from '../lib/stats'
import { uid } from '../lib/storage'
import { todayISO } from '../lib/date'
import type { DailyMetric } from '../lib/types'

/**
 * ONE WRITER FOR A PARSED CAPTURE, shared by Quick add (`CaptureBar`) and the
 * Search or add panel (`SearchOrAdd`). Two boxes that parse the same sentence
 * must save it the same way, so the switch lives here and nowhere else.
 *
 * `clampValues: false`: "mood 14" is refused by `captureProblem`, never saved
 * as a 10 the person did not type.
 */
export function describeCapture(r: CaptureResult): string {
  switch (r.kind) {
    case 'gym':
      return [r.exercise, r.weight != null ? `${r.weight}${r.unit}` : null, r.reps != null ? `×${r.reps}` : null, r.rpe != null ? `@${r.rpe}` : null].filter(Boolean).join(' ')
    case 'cardio':
      return [labelOf(r.activity), r.distanceKm != null ? `${r.distanceKm} km` : null, r.durationMin != null ? `${r.durationMin} minutes` : null].filter(Boolean).join(', ')
    case 'metric':
      return [r.mood != null ? `Mood ${r.mood} of 10` : null, r.sleep != null ? `Sleep, ${r.sleep} hours` : null, r.stress != null ? `Stress ${r.stress} of 10` : null].filter(Boolean).join(', ')
    case 'habit':
      return r.value != null ? `${r.habit} ${r.value}` : `${r.habit} ✓`
    case 'food':
      return `${r.servings === 1 ? 'One serving' : `${r.servings} servings`} of ${r.food}`
    case 'task':
      return r.text
    case 'bullet':
      return r.raw
  }
}

export function useCaptureCommit(date: string) {
  const { data, addEntry, addWorkout, setMetric, setHabitValue, toggleHabit } = useJournal()

  const recentExercises = data.workouts.flatMap((w) => (w.setRows ?? []).map((s) => s.exercise)).filter(Boolean)
  const foods: Food[] = [...FOODS, ...(data.settings.customFoods ?? []).map((f) => ({ ...f, cuisine: 'yours' as const }))]
  const ctx: CaptureCtx = {
    exercises: [...new Set([...EXERCISE_LIBRARY, ...recentExercises])],
    habits: data.habits.map((h) => h.name),
    unit: data.settings.weightUnit,
    foods: foods.map((f) => f.name),
    today: todayISO(),
    clampValues: false,
  }

  function commit(r: CaptureResult) {
    switch (r.kind) {
      case 'gym':
        addWorkout({
          date, activity: 'strength', sets: [describeCapture(r)],
          setRows: [{ exercise: r.exercise, weight: r.weight, reps: r.reps, rpe: r.rpe, kind: 'working' }],
          rpe: r.rpe, notes: '',
        })
        break
      case 'cardio':
        addWorkout({ date, activity: r.activity, distanceKm: r.distanceKm, durationMin: r.durationMin, sets: [], notes: '' })
        break
      case 'metric': {
        const patch: Partial<DailyMetric> = {}
        if (r.mood != null) patch.mood = r.mood
        if (r.sleep != null) patch.sleep = r.sleep
        if (r.stress != null) patch.stress = r.stress
        setMetric(date, patch)
        break
      }
      case 'habit': {
        const h = data.habits.find((x) => x.name === r.habit)
        if (!h) break
        // Numeric habits are scored from habitValues; toggleHabit would never
        // register them as done. Only plain 'check' habits toggle.
        if (r.value != null) setHabitValue(date, h.id, r.value)
        else if (isNumericHabit(h)) setHabitValue(date, h.id, h.target ?? 1)
        else toggleHabit(date, h.id)
        break
      }
      case 'food': {
        const food = foods.find((f) => f.name === r.food)
        if (!food) break
        // The same sums the Nutrition chips use, once per serving, so a second
        // helping merges into one row exactly as a second tap would.
        let m: DailyMetric | undefined = data.metrics.find((x) => x.date === date)
        let patch: Partial<DailyMetric> = {}
        for (let i = 0; i < r.servings; i++) {
          patch = { ...patch, ...withFoodAdded(m, food, uid('f')) }
          m = { ...(m ?? { date }), ...patch } as DailyMetric
        }
        setMetric(date, patch)
        break
      }
      case 'task':
        addEntry(r.date, `t ${r.text}`)
        break
      case 'bullet':
        addEntry(date, r.raw)
        break
    }
  }

  return { ctx, commit }
}
