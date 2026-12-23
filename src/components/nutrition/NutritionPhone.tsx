import { useState, type ReactNode } from 'react'
import { CaretRight, Minus, PushPin, PencilSimple, Plus, SlidersHorizontal, Trash } from '@/components/icons'
import { Icon } from '@/components/Icon'
import { Cells } from '../ui/cells'
import { Seg } from '../ui/seg'
import { Sheet } from '../ui/sheet'
import { DayStrip } from '../ui/dayStrip'
import { SearchField } from '../page'
import { useConfirm } from '../ConfirmDialog'
import { addDays, prettyDay } from '../../lib/date'
import { cat, onRaised } from '../../lib/colors'
import { MACROS, type Targets } from '../../lib/nutritionReview'
import { FOODS, foodMatches, type Food } from '../../lib/foods'
import type { DailyMetric, LoggedFood } from '../../lib/types'
import { FoodEditor } from './DayLog'
import { VideoLink } from '../VideoLink'
import { recipeQuery } from '../../lib/video'
import { plain } from '../../lib/plain'

type Patch = Pick<LoggedFood, 'name' | 'kcal' | 'protein' | 'carbs' | 'fat'>

/**
 * NUTRITION ON A PHONE — the day as a scoreboard, food as rows, Add in a dock.
 *
 * OWNS: the phone drawing. The shared `DayStrip` picks the day; one card
 * shows calories against the ceiling and the three macros against theirs;
 * "Your usual" is one row per food with a + (one tap logs it); the day's
 * foods are rows that open a sheet with servings, edit and remove (COD-590:
 * nothing opens in place); the dock holds Targets and "Add food", whose sheet carries the whole
 * library, the online lookup, a food of your own and the typed totals.
 * DOES NOT OWN: any arithmetic or guard. Adding, editing and the 5,000 kcal
 * mis-tap check all stay in `views/Nutrition.tsx`, which hands them in — so a
 * phone tap and a desktop chip go through the same door.
 *
 * Charts (trend, calendar, patterns) are desktop-only: a phone logs.
 */
export function NutritionPhone({
  date, setDate, today, metricOn, targets, setTargets, usual, mine, pinned, onPin, calorie, streak,
  onAdd, onEdit, onRemove, onServings, extras,
}: {
  date: string
  setDate: (d: string) => void
  today: string
  /** The day's metric row, for the strip's totals. */
  metricOn: (d: string) => DailyMetric | undefined
  targets: Targets
  setTargets: (patch: Partial<Targets>) => void
  usual: Food[]
  /** Foods the person added themselves. */
  mine: Food[]
  /** Names pinned to the top of Your usual, and the toggle. */
  pinned: string[]
  onPin: (name: string) => void
  /** The view's one verdict on the calories: tone and sentence together. */
  calorie: { color: string; line: string }
  streak: number
  onAdd: (f: Food) => void | Promise<void>
  onEdit: (entry: LoggedFood, patch: Patch) => Promise<boolean> | boolean
  onRemove: (entry: LoggedFood) => void
  onServings: (entry: LoggedFood, servings: number) => void
  /** Under the library in the Add sheet: online lookup, a food of your own, typed totals. */
  extras: ReactNode
}) {
  const confirm = useConfirm()
  const [adding, setAdding] = useState(false)
  const [goals, setGoals] = useState(false)
  const [open, setOpen] = useState<string | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [source, setSource] = useState<Source>('usual')
  const m = metricOn(date)
  const foods = m?.foodLog ?? []
  const picked = foods.find((f) => f.id === open)
  const kcal = m?.calories ?? 0
  const dayName = date === today ? 'Today' : date === addDays(today, -1) ? 'Yesterday' : prettyDay(date)
  // "today" mid-sentence, a date as it is.
  const inText = dayName === 'Today' || dayName === 'Yesterday' ? dayName.toLowerCase() : dayName
  const countOf = (f: Food) => foods.filter((x) => x.name === f.name).reduce((s, x) => s + (x.servings ?? 1), 0)
  const row = (f: Food) => <FoodRow key={f.name} food={f} n={countOf(f)} to={dayName} onAdd={onAdd} pinned={pinned.includes(f.name)} onPin={onPin} />
  const list = q.trim() ? FOODS.concat(mine).filter((f) => foodMatches(f, q)) : sourceList(source, usual, mine)
  const pct = (had: number, target: number) => (target > 0 ? Math.min(100, (had / target) * 100) : 0)

  return (
    <div className="flex flex-col gap-4 pb-2">
      <h1 className="sr-only">Nutrition</h1>

      {/* THE DAY: the shared strip, each chip with that day's calories. */}
      <DayStrip value={date} onChange={(d) => { setDate(d); setOpen(null); setEditing(null) }} today={today} label="Day to log"
        mark={(d) => { const c = metricOn(d)?.calories ?? 0; return c ? <>{c >= 1000 ? `${(c / 1000).toFixed(1)}k` : c}<span className="sr-only"> kcal</span></> : null }} />

      {/* THE SCOREBOARD: the ceiling, big, then the three macros under it. */}
      <section aria-label={`${dayName} so far`} className="cells px-4 py-3">
        <div className="flex items-baseline gap-2">
          <span className="score-num text-fg-1">{kcal}</span>
          <span className="text-label text-fg-2">of {targets.calories} kcal, {inText}</span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-pill bg-ink-2" role="progressbar" aria-label="Calories against target" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct(kcal, targets.calories))}>
          <div className="h-full rounded-pill transition-[width]" style={{ width: `${pct(kcal, targets.calories)}%`, background: cat(calorie.color) }} />
        </div>
        <p className="mt-2 text-label text-fg-2">
          {plain(calorie.line)}
          {streak > 1 && <span style={{ color: onRaised('green') }}> {streak} days in target</span>}
        </p>
        <div className="mt-3 grid grid-cols-3 gap-3 border-t border-line pt-3">
          {MACROS.map((mac) => {
            const had = m?.[mac.key] ?? 0
            const target = targets[mac.key]
            return (
              <div key={mac.key} className="min-w-0">
                <span className="block text-label text-fg-2">{mac.label}</span>
                <span className="block text-body font-semibold text-fg-1 tabular-nums">{had}<span className="font-normal text-fg-2"> of {target} g</span></span>
                <div className="mt-1 h-1 overflow-hidden rounded-pill bg-ink-2" aria-hidden>
                  <div className="h-full rounded-pill" style={{ width: `${pct(had, target)}%`, background: cat(mac.color) }} />
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* ONE TAP LOGS IT: what you actually eat, from the fortnight. */}
      {usual.length > 0 && (
        <Cells title="Your usual" aside={pinned.length ? `${pinned.length} pinned` : "pin what you eat most"}>
          {usual.map(row)}
        </Cells>
      )}

      {/* THE DAY'S FOODS: a row each, opening in place to change it. */}
      <Cells title={`Logged ${dayName === 'Today' ? 'today' : dayName}`} aside={foods.length ? `${foods.length} item${foods.length === 1 ? '' : 's'}` : undefined}>
        {foods.length === 0 && <p className="cell text-label text-fg-2">Nothing yet. Tap + on a usual, or Add food.</p>}
        {foods.map((f) => {
          const servings = f.servings ?? 1
          return (
            <button key={f.id} type="button" className="cell" aria-haspopup="dialog" onClick={() => { setOpen(f.id); setEditing(null) }}>
              <span className="min-w-0 flex-1">
                <span className="block text-body font-medium text-fg-1">{f.name}{servings > 1 && <span className="font-normal text-fg-2">, {servings} servings</span>}</span>
                <span className="block text-label text-fg-2">{f.protein} g protein, {f.carbs} g carbs, {f.fat} g fat</span>
              </span>
              <span className="shrink-0 text-body font-semibold text-fg-1 tabular-nums">{f.kcal}<span className="text-label font-normal text-fg-2"> kcal</span></span>
              <Icon as={CaretRight} size="sm" className="shrink-0 text-fg-2" />
            </button>
          )
        })}
      </Cells>

      <div className="log-dock">
        <button type="button" className="round-btn" aria-label="Daily targets" onClick={() => setGoals(true)}>
          <Icon as={SlidersHorizontal} size="md" />
        </button>
        <button type="button" className="cta cta-compact" onClick={() => setAdding(true)}>
          <Icon as={Plus} size="md" />Add food
        </button>
      </div>

      {/* THE PICKED FOOD: servings, edit and remove, in a sheet rather than in place. */}
      <Sheet open={!!picked} onOpenChange={(o) => { if (!o) { setOpen(null); setEditing(null) } }} title={picked?.name ?? ''} description={picked ? `${picked.kcal} kcal, ${inText}` : undefined}>
        {picked && (editing === picked.id ? (
          <FoodEditor entry={picked} onCancel={() => setEditing(null)} onSave={async (p) => { if (await onEdit(picked, p)) setEditing(null) }} />
        ) : (
          <div className="flex items-center gap-2">
            <button type="button" className="round-btn" aria-label={`One fewer serving of ${picked.name}`} disabled={(picked.servings ?? 1) <= 1} onClick={() => onServings(picked, (picked.servings ?? 1) - 1)}><Icon as={Minus} size="sm" /></button>
            <output aria-live="polite" className="min-w-[5.5rem] text-center text-body font-semibold text-fg-1">{picked.servings ?? 1} serving{(picked.servings ?? 1) === 1 ? '' : 's'}</output>
            <button type="button" className="round-btn" aria-label={`One more serving of ${picked.name}`} onClick={() => onServings(picked, (picked.servings ?? 1) + 1)}><Icon as={Plus} size="sm" /></button>
            <span className="flex-1" />
            <button type="button" className="round-btn" aria-label={`Edit ${picked.name}`} onClick={() => setEditing(picked.id)}><Icon as={PencilSimple} size="sm" /></button>
            <button type="button" className="round-btn" aria-label={`Remove ${picked.name}`} onClick={async () => {
              if (await confirm({
                title: `Remove ${picked.name}?`,
                description: `${picked.kcal} kcal comes back off ${dayName === 'Today' ? 'today' : dayName}.`,
                confirmLabel: 'Remove it',
                destructive: true,
              })) { onRemove(picked); setOpen(null) }
            }}><Icon as={Trash} size="sm" /></button>
          </div>
        ))}
      </Sheet>

      <Sheet open={adding} onOpenChange={setAdding} title="Add food" description={`To ${dayName}, ${kcal} of ${targets.calories} kcal`}>
        <div className="flex flex-col gap-3">
          <SearchField value={q} onChange={setQ} label="Search every food" placeholder={`Search ${FOODS.length + mine.length} foods`} />
          {!q.trim() && (
            /* One tap, not a native picker: four short lists. `source` is never
               empty (it starts on Your usual), so no `allowNone` — a tap on the
               lit option would otherwise blank the list. The count lives in the
               name; the name starts with the drawn word (WCAG 2.5.3). */
            <Seg label="Show" value={source} onChange={(v) => v && setSource(v)}
              options={SOURCES.filter((x) => x.id !== 'mine' || mine.length).map((x) => ({
                value: x.id, label: x.short, name: `${x.short}, ${sourceList(x.id, usual, mine).length} foods`,
              }))} />
          )}
          <div className="cells">
            {list.length ? list.map(row) : <p className="cell text-label text-fg-2">Nothing matches “{q.trim()}”. Add it as a food of your own below.</p>}
          </div>
          {extras}
        </div>
      </Sheet>

      <Sheet open={goals} onOpenChange={setGoals} title="Daily targets" description="What each day is judged against">
        <Cells>
          {([['calories', 'Calories', 'kcal'], ...MACROS.map((x) => [x.key, x.label, 'g'] as const)] as const).map(([key, label, unit]) => (
            <label key={key} className="cell">
              <span className="flex-1 text-body text-fg-1">{label}</span>
              <input type="number" min={0} inputMode="numeric" defaultValue={targets[key]} aria-label={`${label} target, ${unit === 'g' ? 'grams' : 'kcal'}`}
                onChange={(e) => { const v = Number(e.target.value); if (v > 0) setTargets({ [key]: v }) }}
                className="cell-input w-24 tabular-nums" />
              <span className="w-8 text-label text-fg-2">{unit}</span>
            </label>
          ))}
        </Cells>
      </Sheet>
    </div>
  )
}

type Source = 'usual' | 'mine' | 'indian' | 'american'
const SOURCES: { id: Source; short: string }[] = [
  { id: 'usual', short: 'Usual' },
  { id: 'mine', short: 'Mine' },
  { id: 'indian', short: 'Indian' },
  { id: 'american', short: 'American' },
]
const sourceList = (id: Source, usual: Food[], mine: Food[]): Food[] =>
  id === 'usual' ? usual : id === 'mine' ? mine : FOODS.filter((f) => f.cuisine === id)

/** One food: name, what a serving is, a pin, and + to log it. `n` is how many are already on the day. */
function FoodRow({ food: f, n, to, onAdd, pinned, onPin }: {
  food: Food; n: number; to: string; onAdd: (f: Food) => void | Promise<void>; pinned: boolean; onPin: (name: string) => void
}) {
  return (
    <div className="cell">
      <span className="min-w-0 flex-1">
        <span className="block break-words text-body font-medium text-fg-1">{f.name}{n > 0 && <span className="font-normal text-fg-2">, {n} logged</span>}</span>
        <span className="block text-label text-fg-2">{f.kcal} kcal, {f.protein} g protein, {f.serving}</span>
      </span>
      {/* Icon-only at 44px: the row's own text already names the food (COD-479). */}
      <VideoLink name={f.name} query={recipeQuery(f.name)} label="" size="md" quiet className="min-h-11 min-w-11 justify-center" />
      {/* Pinned foods stay at the top of Your usual whatever the fortnight says. */}
      <button type="button" className="pin-btn" aria-pressed={pinned} aria-label={`Pin ${f.name} to Your usual`} onClick={() => onPin(f.name)}>
        <Icon as={PushPin} size="sm" active={pinned} />
      </button>
      <button type="button" className="round-btn" style={{ color: 'var(--color-brand-text)' }} aria-label={`Add ${f.name}, ${f.kcal} kcal, to ${to}`} onClick={() => onAdd(f)}>
        <Icon as={Plus} size="md" />
      </button>
    </div>
  )
}
