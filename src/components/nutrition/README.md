# components/nutrition

The Nutrition page's drawings. The page itself (`src/views/Nutrition.tsx`)
owns the handlers; the arithmetic lives in `src/lib/` (`foods.ts`,
`recipes.ts`, `nutritionReview.ts`, `usualFoods.ts`).

## Change to file

| Change | File |
|---|---|
| The phone page: scoreboard, food rows, the Add-food sheet | `NutritionPhone.tsx` |
| What was logged today, edit, servings, remove | `DayLog.tsx` |
| Your usual as tiles (desktop) | `UsualTiles.tsx` |
| Left today: calories left, protein, carbs and fat rings (desktop) | `LeftToday.tsx` |
| The day's macro bar (behind Trends and patterns) | `DayCards.tsx` |
| Picking a food from the library or your usual | `FoodPicker.tsx` |
| Searching Open Food Facts or USDA (off until switched on) | `FoodSearch.tsx` |
| A food of your own, typed from a label | `CustomFood.tsx` |
| A recipe built from foods, logged as one portion | `RecipeForm.tsx`; arithmetic in `src/lib/recipes.ts` |
| The three trend cards, then the review bar's three rows behind "More trends and patterns" | `panels.ts`, `Review.tsx` |
| Read-only cards and the trend charts | `Cards.tsx`, `Charts.tsx` |

## Rules this folder keeps

- **A logged row carries its own numbers.** Editing or deleting a custom
  food or a recipe never rewrites a day already logged.
- **Custom foods and recipes are one list** (`settings.customFoods`), last
  write wins on sync. A recipe is a custom food whose numbers are one
  portion; there is no second store.
- **No chip picker inside a phone sheet.** `ChipPick` in a `.ios-form` draws
  as squashed circles; a phone list is rows (`FoodRow`), a recipe's
  ingredient is an input with a `datalist`.
- **A form in the act column breaks on the container** (`@container/act`),
  never on a viewport breakpoint: the column is 424px at a 1440 window.
