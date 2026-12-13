import type { CustomFood, Food } from './foods'

/**
 * RECIPES · a food of your own, built from foods the app already knows.
 *
 * Owns the arithmetic and its guard rail; `nutrition/RecipeForm.tsx` draws the
 * form. A recipe is saved as an ordinary custom food whose numbers are one
 * portion of the whole: ingredients x servings, summed, divided by the
 * portions it makes. So it needs no new storage and no new sync rule
 * (`settings.customFoods`, last write wins), and every logged row keeps its
 * own copy of the numbers, so editing or deleting a recipe never rewrites a
 * day you already logged. Cronometer and MyFitnessPal offer the same.
 */
export interface Ingredient {
  food: Food
  /** Servings of `food.serving` that go into the whole pot. */
  servings: number
}

/** The whole pot, unrounded. */
export function recipeTotals(ingredients: Ingredient[]) {
  const t = { kcal: 0, protein: 0, carbs: 0, fat: 0 }
  for (const { food, servings } of ingredients) {
    t.kcal += food.kcal * servings
    t.protein += food.protein * servings
    t.carbs += food.carbs * servings
    t.fat += food.fat * servings
  }
  return t
}

/** What a recipe must have before it can be saved, in words. */
export function recipeIssues(name: string, ingredients: Ingredient[], portions: number): string[] {
  const out: string[] = []
  if (!name.trim()) out.push('Give it a name.')
  if (ingredients.length === 0) out.push('Add at least one ingredient.')
  if (ingredients.some((i) => !(i.servings > 0))) out.push('Every ingredient needs an amount above zero.')
  if (!(portions >= 1) || !Number.isInteger(portions)) out.push('Portions has to be a whole number, 1 or more.')
  const per = recipeTotals(ingredients).kcal / Math.max(1, portions)
  // The same ceiling a single custom food has (`foodIssues`): one portion over
  // 3,000 kcal is almost always a missing "portions" or a typed amount.
  if (per > 3000) out.push('Over 3,000 kcal a portion. Check the amounts or the number of portions.')
  return out
}

/** One portion, as the custom food that gets saved and logged. */
export function recipeOf(name: string, ingredients: Ingredient[], portions: number): CustomFood {
  const t = recipeTotals(ingredients)
  const p = Math.max(1, portions)
  return {
    name: name.trim(),
    serving: p === 1 ? 'the whole recipe' : `1 of ${p} portions`,
    kcal: Math.round(t.kcal / p),
    protein: Math.round(t.protein / p),
    carbs: Math.round(t.carbs / p),
    fat: Math.round(t.fat / p),
    cuisine: 'yours',
  }
}
