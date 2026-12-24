import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CategoryConsistencyCard } from './CategoryConsistencyCard'
import { emptyJournal } from '../../lib/storage'
import { addDays } from '../../lib/date'
import type { Habit } from '../../lib/types'

const today = '2026-12-20'
const habit = (over: Partial<Habit>): Habit => ({ id: 'h', name: 'H', category: 'stimulant', color: 'red', startedOn: addDays(today, -60), ...over } as Habit)

describe('CategoryConsistencyCard', () => {
  it('counts an avoid habit as kept on the days it was NOT logged, so slipping lowers it', () => {
    const data = emptyJournal()
    const coffee = habit({ id: 'coffee', name: 'Coffee', avoid: true })
    data.habits = [coffee]
    // Slipped on the last 24 of 30 days: kept the 6 oldest. Recent days count
    // more (Task 10, one definition), so that is weights 1 to 6 of 1 to 30:
    // 21 of 465 = 5%. The flat count would say 20%.
    for (let i = 0; i < 24; i++) data.habitLog[addDays(today, -i)] = ['coffee']
    render(<CategoryConsistencyCard categories={['stimulant']} habits={data.habits} data={data} today={today} />)
    const row = screen.getByText('Stimulants').closest('li')!
    expect(row.textContent).toContain('5%')
    expect(row.textContent).toContain('Low')
  })

  it('is hidden when no category has a scheduled day', () => {
    const data = emptyJournal()
    const { container } = render(<CategoryConsistencyCard categories={['food']} habits={[]} data={data} today={today} />)
    expect(container.textContent).toBe('')
  })
})
