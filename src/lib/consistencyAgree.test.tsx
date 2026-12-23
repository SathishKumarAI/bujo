import { describe, expect, it } from 'vitest'
import { render, screen, cleanup, within } from '@testing-library/react'
import { generateDemoData } from './demo'
import { todayISO } from './date'
import { consistency, CONSISTENCY_LINE, trackerSummary } from './habitStats'
import { habitStreak } from './stats'
import { isLimitHabit } from './correlations'
import { HABIT_CATEGORY_LABEL } from './types'
import { Glance } from '../components/insights/HabitsCards'
import { habitsCards } from '../components/insights/habitsTab'
import { TrendsGlance } from '../components/trackers/TrendsGlance'
import { CategoryConsistencyCard } from '../components/trackers/CategoryConsistencyCard'

/**
 * Task 10 · one consistency number for one journal, on every page.
 *
 * Before: Today's Trends said 46%, Insights said "60 of 100", and other
 * cards said 81%, each from its own arithmetic. Every surface now reads
 * `consistency` and prints `CONSISTENCY_LINE` beside it. These render the
 * real components against the demo journal and read the number back.
 */
const data = generateDemoData()
const today = todayISO()
const active = data.habits.filter((h) => !h.archived)
const all = consistency(data, active, today)

/** The value printed in the "Consistency" glance tile. */
function tileValue(): string {
  const tile = screen.getByText('Consistency', { selector: 'p' }).closest('li')!
  return tile.querySelector('p')!.textContent!
}

describe('every consistency figure is the same number', () => {
  it('the demo journal has a figure to compare', () => {
    expect(all).not.toBeNull()
  })

  it('Insights › Habits and Today › Trends print the same all-habits figure, with the line', () => {
    render(<Glance data={data} today={today} best={null} wd={[]} />)
    const insights = tileValue()
    expect(screen.getByText(CONSISTENCY_LINE)).toBeInTheDocument()
    cleanup()
    const sum = trackerSummary(data, (id, t) => habitStreak(data, id, t), today)
    render(<TrendsGlance sum={sum} chartData={[]} ym={today.slice(0, 7)} />)
    const trends = tileValue()
    expect(screen.getByText(new RegExp(CONSISTENCY_LINE))).toBeInTheDocument()
    cleanup()
    expect(insights).toBe(`${all}%`)
    expect(trends).toBe(insights)
  })

  it('Insights › Each habit prints each habit’s own figure', () => {
    render(<>{habitsCards(data, today).consistency}</>)
    for (const h of active.filter((x) => !isLimitHabit(x))) {
      const pct = consistency(data, [h], today)
      if (pct == null) continue
      const row = screen.getByTitle(h.name).closest('li')!
      expect(within(row).getByText(`${pct}%`)).toBeInTheDocument()
    }
    cleanup()
  })

  it('By category prints the category’s figure', () => {
    render(<CategoryConsistencyCard categories={['food']} habits={active} data={data} today={today} />)
    const row = screen.getByText(HABIT_CATEGORY_LABEL.food).closest('li')!
    const pct = consistency(data, active.filter((h) => h.category === 'food'), today)
    expect(row.textContent).toContain(`${pct}%`)
    cleanup()
  })
})

/** Task 3: a stamp counts as done through `habitDoneOn`; a removed stamp does not. */
describe('consistency and linked stamps', () => {
  it('counts a workout stamp as kept and a removed stamp as missed', () => {
    const j = generateDemoData()
    const day = today
    j.habits = [{ id: 'ex-link', name: 'Moved', category: 'movement', color: 'teal', startedOn: day, link: 'exercise' }]
    j.habitLog = {}
    j.workouts = [{ id: 'w1', date: day, activity: 'run', durationMin: 30, sets: [], notes: '' }] as typeof j.workouts
    expect(consistency(j, j.habits, day, 1)).toBe(100)
    j.stampsRemoved = { 'ex-link': [day] }
    expect(consistency(j, j.habits, day, 1)).toBe(0)
  })
})
