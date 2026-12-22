import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { DailyCard } from './DailyCard'
import { DAILY_CARDS } from '../../lib/mindsetDaily'

afterEach(cleanup)
const tap = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))

describe('DailyCard', () => {
  // The failure it was written for: 365 cards in the data and one reachable.
  it('reaches every card: All 365 cards lists them and picking one shows it', () => {
    render(<DailyCard n={318} />)
    expect(screen.getByText(DAILY_CARDS[317].practice)).toBeTruthy()
    tap('All 365 cards')
    const list = within(screen.getByRole('dialog')).getAllByRole('listitem')
    expect(list).toHaveLength(365)
    // The quotation lives in the sheet now, not on the page.
    expect(within(list[9]).getByText(DAILY_CARDS[9].quote)).toBeTruthy()
    fireEvent.click(within(list[9]).getByRole('button'))
    expect(screen.getByText(DAILY_CARDS[9].practice)).toBeTruthy()
    tap("Today's card")
    expect(screen.getByText(DAILY_CARDS[317].practice)).toBeTruthy()
  })
})
