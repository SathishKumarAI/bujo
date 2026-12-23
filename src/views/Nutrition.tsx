import { useState } from 'react'
import { readDeepLink } from '../lib/deepLink'
import { useJournal } from '../store'
import { prettyDay, todayISO } from '../lib/date'
import { uid } from '../lib/storage'
import { useConfirm } from '../components/ConfirmDialog'
import { notify } from '../lib/notify'
import { Button } from '../components/ui/button'
import { Card, Input } from '../components/ui'
import { DisclosureRow, EmptyFrame, PageLayout } from '../components/page'
import { PageHeaderSlot } from '../components/shell/PageHeaderSlot'
import { UsualTiles } from '../components/nutrition/UsualTiles'
import { LeftToday } from '../components/nutrition/LeftToday'
import { SAMPLE_DAY, sumFoods, withFoodAdded, withFoodEdited, withFoodRemoved, withFoodServings, type CustomFood, type Food } from '../lib/foods'
import type { LoggedFood } from '../lib/types'
import { FoodSearch } from '../components/nutrition/FoodSearch'
import { MacroBar } from '../components/nutrition/DayCards'
import { FoodPicker } from '../components/nutrition/FoodPicker'
import { DayLog } from '../components/nutrition/DayLog'
import { CustomFoodForm } from '../components/nutrition/CustomFood'
import { RecipeForm } from '../components/nutrition/RecipeForm'
import { NutritionReview } from '../components/nutrition/Review'
import { NUTRITION_PANELS } from '../components/nutrition/panels'
import { NutritionPhone } from '../components/nutrition/NutritionPhone'
import { MACROS, inTargetStreak, targetsOf, type Targets } from '../lib/nutritionReview'
import { togglePin, usualFoods } from '../lib/usualFoods'
import { useStickyState } from '../lib/useStickyState'
import { useDevice } from '../components/shell/device'
import { DayStrip } from '../components/ui/dayStrip'

/**
 * NUTRITION · promoted from an accordion on Fitness to a page of its own.
 *
 * It was never a subsection of training. It has its own object (the day's
 * intake), its own cadence (several times a day, not once), and its own
 * question ("did I hit my ratio?") — and being folded inside the workout page
 * meant its date silently followed whatever day the *workout form* was set to,
 * so logging yesterday's run moved today's food.
 *
 * Desktop (round two, 2026-12-22): the colored header carries the day's
 * calorie verdict; the left column is Your usual as tiles, the search and one
 * link to your own food, a recipe or the day's totals; the right column is
 * Left today (calories, then protein, carbs and fat rings) and the day's log.
 * Trend and patterns sit behind one link under them. A phone keeps
 * `NutritionPhone`.
 */

/**
 * THE TARGETS ARE SETTABLE NOW, and they were a module constant here with the
 * comment "a balanced default until targets are user-settable" — which nothing
 * ever made true. Every ring, tone and over/under verdict on this page judged
 * the day against a number the person could not change: the `fitnessGoalMin`
 * defect (three readers, no writer) on a second page.
 *
 * `targetsOf(settings)` is the single reader, so a ring and the sentence beside
 * it cannot disagree about what they measure against — which is the bug
 * `calorieState` below already records from the other end.
 */

/**
 * How far over target counts as over. Reported as "the page looks pale and the
 * calories are not showing in a good way", and both halves were the same
 * defect: the day's headline number was a text fact (`1996 / 2000`) in a flat
 * stat row, so the page's primary quantity carried **no** visual weight and no
 * state — 600 kcal and 2,600 kcal rendered in the same grey at the same size.
 * The over/under colour existed only on the Recent-days rows, two zones away
 * from the number it judges.
 *
 * 5% rather than a hard equality, because a target is an aim and 2,001 kcal is
 * not a miss. Over that, the ring turns; well over (25%), it turns again — the
 * same three-step green/yellow/peach scale the food chips and Plan use.
 */
const OVER_SLACK = 1.05
const WAY_OVER = 1.25

/**
 * Calories are a **ceiling** and protein is a **floor**, so one tone function
 * cannot serve both — and getting that backwards is the kind of bug a reader
 * trusts: a green ring for 40 g of protein would read as "done".
 *
 * `calorieState` returns the tone AND the sentence together, because the first
 * draft computed them separately and immediately disagreed with itself on
 * screen: at 2,023 kcal the ring was green (inside the 5% slack) while the line
 * beside it read "23 kcal over target". Two judgements of one number, six
 * pixels apart, is worse than either one alone — the reader cannot tell which
 * to believe, and the only honest fix is for there to be one.
 */
function calorieState(kcal: number, target: number): { color: string; line: string } {
  if (kcal === 0) return { color: 'overlay0', line: 'Nothing logged yet. Pick a food below.' }
  if (kcal > target * WAY_OVER) return { color: 'peach', line: `${kcal - target} kcal over target.` }
  if (kcal > target * OVER_SLACK) return { color: 'yellow', line: `${kcal - target} kcal over target.` }
  // Inside the slack. The number is still over, and saying so while the ring
  // stays green is the point: "on target" is the verdict, the count is the
  // detail. Hiding the count would be the other kind of dishonest.
  if (kcal > target) return { color: 'green', line: `On target — ${kcal - target} kcal over.` }
  return { color: 'green', line: `${target - kcal} kcal left today.` }
}

export function Nutrition() {
  const { data, setMetric, setSettings, undo } = useJournal()
  const confirm = useConfirm()
  const today = todayISO()
  /* `?on=` is a History row asking for its day; never a day still to come. */
  const [date, setDate] = useState(() => {
    const on = readDeepLink().on
    return on && on <= today ? on : today
  })

  /* One reader for the targets, and the page's own state for the rest. */
  const targets = targetsOf(data.settings)
  const setTargets = (patch: Partial<Targets>) =>
    setSettings({ nutritionTargets: { ...(data.settings.nutritionTargets ?? {}), ...patch } })
  /* Which review row is open. Sticky, so the row you read on Sunday is the
     row you get back. */
  const [panel, setPanel] = useStickyState<string>('nutrition.panel', 'today', NUTRITION_PANELS.map((p) => p.id))
  // A phone gets its own drawing (`NutritionPhone`): a scoreboard, food as
  // rows and Add in a dock — returned below, after every hook.
  const phone = useDevice() === 'mobile'

  const m = data.metrics.find((x) => x.date === date)
  const kcal = m?.calories ?? 0
  const totalG = MACROS.reduce((s, x) => s + (m?.[x.key] ?? 0), 0)

  /**
   * A day past this is almost certainly a mis-tap rather than a meal, so the
   * app asks instead of silently accepting it. Deliberately generous — 2.5x a
   * 2000 kcal target. The guardrail is for "I tapped biryani eleven times",
   * not for "I had a big day", and a threshold that fires on a genuinely large
   * day is a threshold people learn to dismiss without reading.
   */
  const IMPLAUSIBLE_KCAL = 5000

  async function addFood(food: Food) {
    const next = (m?.calories ?? 0) + food.kcal
    /*
      TWO WARNINGS, AND THEY ARE NOT THE SAME WARNING.

      Asked for as "try to give me a warning if I exceed the total number of
      calories" — which is a different question from the implausible-total
      guard below. One is "this looks like a mis-tap" (5,000 kcal, a mechanical
      check); the other is "this takes you past the target you set", which is
      information about your day and must not be a blocking dialog, because
      going over a target is a normal thing that happens and a modal in front
      of it would be nagging. So the ceiling warning is a NOTIFICATION after
      the fact, with the number in it, and the mis-tap guard stays a
      confirmation before it.

      `notify.info`, not `warning`: being over a calorie target is not an
      error, and this app's own copy rule is that a tone carries a judgement.
    */
    if (targets.calories > 0 && (m?.calories ?? 0) <= targets.calories && next > targets.calories) {
      notify.info(
        `${food.name} takes you past ${targets.calories} kcal`,
        `${prettyDay(date)} is at ${next} — ${next - targets.calories} over. The fortnight is what counts; tap the row in Today to take it back off.`,
      )
    }
    if (next > IMPLAUSIBLE_KCAL && !(await confirm({
      title: `Add ${food.name} on top of ${kcal} kcal?`,
      description: `That takes ${prettyDay(date)} to ${next} kcal. If that is right, go ahead — this only asks because repeated taps are easy to make by accident.`,
      confirmLabel: 'Yes, add it',
    }))) return
    // The receipt rides along with the totals. Totals stay authoritative —
    // `foodLog` is what makes the tap reversible, not a second source of truth.
    setMetric(date, withFoodAdded(m, food, uid('food')))
  }

  /** Take one logged food back off the day, numbers and all. */
  const removeFood = (entry: LoggedFood) => {
    setMetric(date, withFoodRemoved(m, entry))
    notify.undo(`${entry.name} deleted`, undo)
  }

  /**
   * Correct a logged food — and apply the same implausible-total guard an ADD
   * has, because an edit can push a day over it just as easily and the guard
   * was only ever on one of the two doors.
   */
  async function editFood(entry: LoggedFood, patch: Pick<LoggedFood, 'name' | 'kcal' | 'protein' | 'carbs' | 'fat'>) {
    const next = (m?.calories ?? 0) - entry.kcal + patch.kcal
    if (next > IMPLAUSIBLE_KCAL && !(await confirm({
      title: `Set ${patch.name} to ${patch.kcal} kcal?`,
      description: `That takes ${prettyDay(date)} to ${next} kcal. If that is right, go ahead — this only asks because a mistyped zero is easy to make.`,
      confirmLabel: 'Yes, save it',
    }))) return false
    setMetric(date, withFoodEdited(m, entry, patch))
    return true
  }

  /** More of the same thing, or less of it. */
  const setServings = (entry: LoggedFood, servings: number) => setMetric(date, withFoodServings(m, entry, servings))

  /** A food of your own: logged on the day AND kept for next time. */
  function addCustomFood(food: CustomFood) {
    setSettings({ customFoods: [...(data.settings.customFoods ?? []), food] })
    setMetric(date, withFoodAdded(m, food, uid('food')))
  }

  /* The custom chips, newest first — the ones you added are the ones you eat. */
  const mine: Food[] = [...(data.settings.customFoods ?? [])].reverse().map((f) => ({ ...f, cuisine: 'yours' as const }))
  /**
   * YOUR USUAL · pinned, then the foods you actually log, then Indian staples
   * (`lib/usualFoods.ts`) — the first row of the picker on both drawings.
   *
   * "Eggs are my most favourite" needs no setting: `topFoods` already knows
   * what the fortnight was made of, and the row is built from the journal
   * rather than from an opinion about what is popular. Matched back to the
   * library (or to your own foods) by name, because the log stores the numbers
   * it was logged with and the chip has to carry a servable `Food`.
   */
  const usual: Food[] = usualFoods(data, { today, extra: mine })

  /* The streak, said in the header. */
  const streak = inTargetStreak(data, targets, today)

  const totalsFold = (
    <>
      {/* THE TYPED HALF, FOLDED. Five number fields and a demo button are
          the fallback for a food the library does not have — used once in a
          while, 280px tall, and they sat between the chips and nothing.
          `DisclosureRow` rather than `<details>`, because it renders
          `aria-expanded`, which is what `npm run a11y` clicks before it
          scans; a raw `<details>` would keep these five controls out of the
          gate entirely (the COD-93 trap). It is also the page's only
          disclosure, which is that component's stated rule. */}
      <DisclosureRow label="Or set the day’s totals directly">
        {/*
          FOUR FIELDS SIDE BY SIDE, with the unit OUTSIDE the box.

          Reported as "this total formatted well, it's going out of the
          screen size and it's overflowing … keep everything side by side,
          all in four, and show the calories outside of it, taking only
          input — like you did in add a food of your own". Measured before:
          four `NumField`s, each a full-width 416px row holding a 144px
          input with its unit laid INSIDE the box on a `pr-12` — 272px of
          that row empty, four times, and the number typed into whatever
          was left of a padded field.

          `@min-[24rem]/act`, NOT `sm:`. The act column is **424px at a
          1440 viewport**, where `sm` has been true for 200px — the exact
          trap CLAUDE.md records from Strength's set row, and the one the
          custom-food form below had too (five columns at 77px each on a
          desktop, two at 158px on a phone, i.e. worse the bigger the
          screen). The container is declared on this `<section>`.
        */}
        <div className="grid grid-cols-2 gap-2 @min-[24rem]/act:grid-cols-4">
          {([
            { key: 'calories' as const, label: 'Calories', unit: 'kcal', step: '10', hint: '450' },
            ...MACROS.map((mac) => ({ key: mac.key, label: mac.label, unit: 'g', step: '1', hint: '30' })),
          ]).map((f) => (
            <label key={f.key} className="block min-w-0 text-micro text-fg-2">
              {/* The unit lives HERE, in the label, where it is read once
                  and costs the input nothing. */}
              {f.label} <span className="text-fg-3">{f.unit}</span>
              <Input
                type="number"
                inputMode="decimal"
                min={0}
                step={f.step}
                value={m?.[f.key] != null ? String(m[f.key]) : ''}
                placeholder={f.hint}
                aria-label={`${f.label} for this day, in ${f.unit === 'g' ? 'grams' : 'kcal'}`}
                onChange={(e) => setMetric(date, { [f.key]: e.target.value ? Number(e.target.value) : undefined })}
                className="num mt-1 w-full py-1 text-right"
              />
            </label>
          ))}
        </div>
        <Button
          variant="ghost"
          className="text-label"
          onClick={() => setMetric(date, sumFoods(SAMPLE_DAY))}
        >Fill a typical day</Button>
      </DisclosureRow>
    </>
  )

  if (phone) {
    return (
      <NutritionPhone
        date={date}
        setDate={setDate}
        today={today}
        metricOn={(d) => data.metrics.find((x) => x.date === d)}
        targets={targets}
        setTargets={setTargets}
        usual={usual}
        calorie={calorieState(kcal, targets.calories)}
        streak={streak}
        onAdd={addFood}
        onEdit={editFood}
        onRemove={removeFood}
        onServings={setServings}
        mine={mine}
        pinned={data.settings.pinnedFoods ?? []}
        onPin={(name) => setSettings({ pinnedFoods: togglePin(data.settings.pinnedFoods, name) })}
        extras={
          <div className="@container/act flex flex-col gap-3">
            <FoodSearch onAdd={addFood} />
            <CustomFoodForm onAdd={addCustomFood} />
            <RecipeForm mine={mine} onAdd={addCustomFood} />
            {totalsFold}
          </div>
        }
      />
    )
  }

  /* THE DESKTOP, round two (2026-12-22): the colored header says where the
     day stands; "Add food" on the left (search first, then the day and
     "Your usual" as tiles, Day ink prompt items 4 and 5), what is
     left today and what was logged on the right; the review behind one link.
     The act column and its hide strip went: the page is one screen of cards
     now, so there is nothing to put away. */
  const verdict = calorieState(kcal, targets.calories)
  return (<>
    <PageHeaderSlot status={streak > 1 ? `${verdict.line} ${streak} days in a row inside target.` : verdict.line} />
    <PageLayout
      tier={1180}
      stacked
      zone1={
        <div className="@container/nut">
          <div className="grid grid-cols-[minmax(0,1fr)] gap-5 @min-[52rem]/nut:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <div className="flex min-w-0 flex-col gap-5">
              <Card hideInfo title="Add food" right={<span className="text-body text-fg-2">Calories per serving</span>}>
                <section className="@container/act flex flex-col gap-3">
                  {/* Search first, in the markup, so Tab reaches it first (Day
                      ink prompt, item 5; it was moved up by the stylesheet).
                      "Your usual" is the tiles below, so the picker leaves it out. */}
                  <FoodPicker mine={mine} onAdd={addFood} />
                  {/* Renders nothing until food lookup is switched on in Settings. */}
                  <FoodSearch onAdd={addFood} />
                  {/* Three rarely used forms behind ONE link (the brief:
                      "Custom food, recipes and daily totals share one link"). */}
                  <DisclosureRow label="Add your own food, recipe or totals">
                    <CustomFoodForm onAdd={addCustomFood} />
                    <RecipeForm mine={mine} onAdd={addCustomFood} />
                    {totalsFold}
                  </DisclosureRow>
                </section>
                {/* The day the taps land on. Each day says its calories, so
                    a missed day shows before you pick it. */}
                <div className="mt-5">
                  <DayStrip value={date} onChange={setDate} today={today} label="Day to log"
                    mark={(d) => { const c = data.metrics.find((x) => x.date === d)?.calories ?? 0; return c ? <>{c >= 1000 ? `${(c / 1000).toFixed(1)}k` : c}<span className="sr-only"> kcal</span></> : null }} />
                </div>
                {/* Day ink prompt, item 4: the section is named for what you came to do. */}
                <h3 className="mt-5 text-body font-semibold text-fg-1">Your usual</h3>
                <div className="mt-2"><UsualTiles foods={usual} onAdd={addFood} /></div>
              </Card>
              {/* The day read back, with edit, servings and remove. */}
              <Card hideInfo title="What you ate">
                {(m?.foodLog?.length ?? 0) > 0
                  ? <DayLog date={date} today={today} foods={m?.foodLog ?? []} onEdit={editFood} onRemove={removeFood} onServings={setServings} />
                  : <p className="text-body text-fg-2">Nothing logged yet. Tap a food you usually eat.</p>}
              </Card>
            </div>
            <div className="flex min-w-0 flex-col gap-5">
              <Card hideInfo title={date === today ? 'Left today' : `Left on ${prettyDay(date)}`}>
                <LeftToday metric={m} targets={targets} />
                <p className="mt-4 text-body text-fg-2">Protein is a floor. Carbs and fat are limits.</p>
              </Card>
            </div>
          </div>
        </div>
      }
      zone3={
        /* Trend, patterns, the macro split and the targets: read on a
           Sunday, not while choosing lunch, so they sit behind one link. */
        <DisclosureRow label="Trends and patterns" className="mt-2">
          <NutritionReview
            panel={panel}
            onPanel={setPanel}
            date={date}
            onDate={setDate}
            targets={targets}
            onTargets={setTargets}
            macroBar={
              <section>
                <h3 className="mb-1 border-b border-line pb-1 text-label text-fg-2">Macro split against target</h3>
                <MacroBar metric={m} totalG={totalG} targets={targets} />
                {totalG === 0 && <EmptyFrame>Add a food to see the day's ratio.</EmptyFrame>}
              </section>
            }
          />
        </DisclosureRow>
      }
    />
  </>)
}
