import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { JournalProvider } from '../store'
import { ConfirmProvider } from '../components/ConfirmDialog'
import { Welcome } from './Welcome'

/**
 * First run is ONE question. The failures this catches: a storage question
 * back in front of it, a choice that is not a real toggle button inside a
 * named group, and an answer that does not reach the journal.
 */
afterEach(() => { cleanup(); localStorage.clear() })

const mount = () => render(<ConfirmProvider><JournalProvider><Welcome /></JournalProvider></ConfirmProvider>)
const saved = () => JSON.parse(localStorage.getItem('bujo:data') ?? '{}')

describe('Welcome', () => {
  it('asks what to keep track of, with six toggle buttons in a named group', () => {
    mount()
    const group = screen.getByRole('group', { name: 'What do you want to keep track of?' })
    const choices = [...group.querySelectorAll('button[aria-pressed]')].map((b) => b.querySelector('span')?.textContent)
    expect(choices).toEqual(['Habits', 'Food', 'Exercise', 'Mood', 'Tasks', 'Reading'])
    expect(screen.queryByText(/folder|cloud/i)).toBeNull()
  })

  it('writes the picks and keeps the journal on this device', async () => {
    mount()
    const food = screen.getByRole('button', { name: /^Food/ })
    await userEvent.click(food)
    expect(food.getAttribute('aria-pressed')).toBe('true')
    await userEvent.click(screen.getByRole('button', { name: 'Start' }))
    expect(saved().settings.tracks).toEqual(['food'])
    expect(saved().settings.storageMode).toBe('local')
    expect(saved().habits.map((h: { name: string }) => h.name)).toEqual(['Vegetables'])
  })

  it('keeps the sample journal as a small link', async () => {
    mount()
    await userEvent.click(screen.getByRole('button', { name: 'Explore with sample data' }))
    expect(saved().settings.explore).toBe(true)
  })
})
