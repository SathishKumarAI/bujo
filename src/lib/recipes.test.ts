import { describe, expect, it } from 'vitest'
import { recipeIssues, recipeOf, type Ingredient } from './recipes'
import type { Food } from './foods'

const rice: Food = { name: 'Rice', serving: '1 cup', kcal: 200, protein: 4, carbs: 45, fat: 0, cuisine: 'indian' }
const dal: Food = { name: 'Dal', serving: '1 bowl', kcal: 150, protein: 9, carbs: 20, fat: 4, cuisine: 'indian' }
const pot: Ingredient[] = [{ food: rice, servings: 2 }, { food: dal, servings: 2 }]

describe('recipes', () => {
  it('one portion is the whole pot divided by the portions it makes', () => {
    // pot: 700 kcal, 26 g protein, 130 g carbs, 8 g fat; two portions
    expect(recipeOf(' Dal rice ', pot, 2)).toEqual({ name: 'Dal rice', serving: '1 of 2 portions', kcal: 350, protein: 13, carbs: 65, fat: 4, cuisine: 'yours' })
  })

  it('a recipe that makes one portion is the whole recipe', () => {
    expect(recipeOf('Dal rice', pot, 1)).toMatchObject({ serving: 'the whole recipe', kcal: 700 })
  })

  it('half a serving of an ingredient counts as half', () => {
    expect(recipeOf('Light', [{ food: rice, servings: 0.5 }], 1).kcal).toBe(100)
  })

  it('says what is missing, in words', () => {
    expect(recipeIssues('', [], 0)).toEqual(['Give it a name.', 'Add at least one ingredient.', 'Portions has to be a whole number, 1 or more.'])
    expect(recipeIssues('Dal rice', pot, 2)).toEqual([])
    expect(recipeIssues('Feast', [{ food: rice, servings: 40 }], 1)).toEqual(['Over 3,000 kcal a portion. Check the amounts or the number of portions.'])
    expect(recipeIssues('Odd', [{ food: rice, servings: 0 }], 1)).toContain('Every ingredient needs an amount above zero.')
  })
})
