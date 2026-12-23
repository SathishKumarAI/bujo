import { useId, useState } from 'react'
import { Plus } from '@/components/icons'
import { Icon } from '@/components/Icon'
import { Input } from '../ui'
import { Button } from '../ui/button'
import { DisclosureRow, ResetField } from '../page'
import { FOODS, type CustomFood, type Food } from '../../lib/foods'
import { recipeIssues, recipeOf, recipeTotals, type Ingredient } from '../../lib/recipes'

/**
 * A RECIPE · a food of your own built from foods the app already knows.
 *
 * WHAT THIS FILE OWNS: the form (name, ingredients, portions) and the preview
 * of one portion. WHAT IT DOES NOT OWN: the arithmetic and the guard rail
 * (`lib/recipes.ts`), or where the saved food is kept: `onAdd` is the same
 * handler `CustomFoodForm` uses, so a recipe is logged on the day AND kept as
 * one of your chips.
 *
 * The ingredient field is a plain input with a `datalist` of the library and
 * your own foods (a combobox to a screen reader and to the a11y gate), not a
 * chip picker: a chip picker inside a phone sheet draws as squashed circles
 * (the trap in CLAUDE.md), and a recipe has a handful of ingredients, not a
 * row of choices.
 */
export function RecipeForm({ mine, onAdd }: { mine: Food[]; onAdd: (food: CustomFood) => void }) {
  const listId = useId()
  const [name, setName] = useState('')
  const [pick, setPick] = useState('')
  const [amount, setAmount] = useState('1')
  const [items, setItems] = useState<Ingredient[]>([])
  const [portions, setPortions] = useState('2')
  const [tried, setTried] = useState(false)

  const library = [...mine, ...FOODS]
  const found = library.find((f) => f.name.toLowerCase() === pick.trim().toLowerCase())
  const p = Number(portions)
  const issues = recipeIssues(name, items, p)
  const touched = !!(name.trim() || items.length || pick.trim())
  const per = items.length && p >= 1 ? recipeOf(name || 'This recipe', items, p) : null
  const whole = recipeTotals(items)

  function addIngredient() {
    const n = Number(amount)
    if (!found || !(n > 0)) return
    setItems((cur) => [...cur, { food: found, servings: n }])
    setPick('')
    setAmount('1')
  }

  function save() {
    setTried(true)
    if (issues.length > 0) return
    onAdd(recipeOf(name, items, p))
    setName(''); setItems([]); setPortions('2'); setPick(''); setAmount('1'); setTried(false)
  }

  return (
    <DisclosureRow label="Build a recipe from foods">
      <label htmlFor="recipe-name" className="field-label">Recipe name</label>
      <Input id="recipe-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Dal rice" aria-label="Recipe name" />

      {/* One ingredient at a time: the food, how many of its servings, Add. */}
      <div className="flex flex-wrap items-end gap-2">
        <label className="block min-w-0 flex-1 text-micro text-fg-2">
          Ingredient
          <Input
            list={listId}
            value={pick}
            onChange={(e) => setPick(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addIngredient() } }}
            placeholder="Start typing a food"
            aria-label="Ingredient"
            className="mt-1 py-1"
          />
          <datalist id={listId}>
            {library.map((f) => <option key={f.name} value={f.name}>{f.serving}</option>)}
          </datalist>
        </label>
        <label className="block w-20 text-micro text-fg-2">
          Servings
          <Input type="number" min="0" step="0.5" value={amount} onChange={(e) => setAmount(e.target.value)} aria-label="Servings of this ingredient" className="num mt-1 py-1 text-right" />
        </label>
        <Button variant="secondary" onClick={addIngredient} disabled={!found || !(Number(amount) > 0)} className="press-3d inline-flex items-center gap-2">
          <Icon as={Plus} size="sm" /> Add
        </Button>
      </div>
      {pick.trim() && !found && <p className="text-label text-fg-2">Not in your foods yet. Pick one from the list, or add it as a food of your own first.</p>}

      {items.length > 0 && (
        <ul className="divide-y divide-line rounded-control border border-line">
          {items.map((it, i) => (
            <li key={`${it.food.name}-${i}`} className="flex items-center gap-2 px-2 py-2 text-body">
              <span className="min-w-0 flex-1 truncate text-fg-1">{it.food.name}</span>
              <span className="num text-label text-fg-2">{it.servings} × {it.food.serving}</span>
              <span className="num w-16 text-right text-label text-fg-1">{Math.round(it.food.kcal * it.servings)} kcal</span>
              <button
                type="button"
                onClick={() => setItems((cur) => cur.filter((_, j) => j !== i))}
                aria-label={`Remove ${it.food.name} from the recipe`}
                className="grid size-6 place-items-center rounded-control text-fg-2 hover:bg-ink-2 hover:text-red"
              >×</button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap items-end gap-3">
        <label className="block w-24 text-micro text-fg-2">
          Makes portions
          <Input type="number" min="1" step="1" value={portions} onChange={(e) => setPortions(e.target.value)} aria-label="How many portions the recipe makes" className="num mt-1 py-1 text-right" />
        </label>
        {/* The preview says what one portion will log, before it is logged. */}
        {per && (
          <p className="num text-label text-fg-2">
            Whole recipe {Math.round(whole.kcal)} kcal · one portion <strong className="text-fg-1">{per.kcal} kcal</strong> · {per.protein} P · {per.carbs} C · {per.fat} F
          </p>
        )}
      </div>

      {tried && issues.length > 0 && (
        <ul className="space-y-1 text-label text-yellow">
          {issues.map((i) => <li key={i}>{i}</li>)}
        </ul>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Button variant="secondary" onClick={save} className="press-3d inline-flex items-center gap-2">
          <Icon as={Plus} size="sm" /> Log a portion and keep it
        </Button>
        <ResetField
          changed={touched}
          to="empty"
          what="this recipe"
          onReset={() => { setName(''); setItems([]); setPortions('2'); setPick(''); setAmount('1'); setTried(false) }}
        />
      </div>
      <p className="text-micro text-fg-2">
        Saved to your own chips as one portion. A day you already logged keeps its numbers if you change the recipe later.
      </p>
    </DisclosureRow>
  )
}
