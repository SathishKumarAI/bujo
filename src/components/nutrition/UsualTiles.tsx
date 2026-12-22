import { ShowMore } from '../ShowMore'
import { useCappedList } from '../../lib/useCappedList'
import type { Food } from '../../lib/foods'

/**
 * YOUR USUAL AS TILES · the desktop's fastest path (round two brief, Body:
 * Nutrition). One tap adds one serving; a second tap adds another.
 *
 * Owns: the tile's shape and the cap. Does NOT own which foods are usual
 * (`lib/usualFoods.ts`) or what a tap does (the view's `addFood`).
 *
 * The phone keeps its own rows (`NutritionPhone` `FoodRow`), so this is the
 * desktop drawing only.
 */
export function UsualTiles({ foods, onAdd }: { foods: Food[]; onAdd: (f: Food) => void }) {
  const list = useCappedList(foods, 6)
  if (foods.length === 0) {
    return <p className="text-body text-fg-2">Foods you log often show here. Search below to add your first.</p>
  }
  return (
    <div className="@container/usual">
      <ul className="grid grid-cols-2 gap-3 @min-[34rem]/usual:grid-cols-3">
        {list.shown.map((f) => (
          <li key={f.name} className="min-w-0">
            <button
              type="button"
              onClick={() => onAdd(f)}
              className="flex min-h-11 w-full flex-col items-start gap-1 h-full rounded-card bg-sec-soft px-4 py-3 text-left text-sec-text transition-shadow hover:shadow-raise"
            >
              <span className="w-full break-words text-body font-semibold">{f.name}</span>
              <span className="num text-body">{f.kcal}<span className="sr-only"> kcal, {f.serving}. Adds one serving.</span></span>
            </button>
          </li>
        ))}
      </ul>
      <ShowMore list={list} className="mt-2 min-h-11" />
    </div>
  )
}
