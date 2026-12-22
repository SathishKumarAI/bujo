import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { JournalProvider } from '../../store'
import { useProgram } from './useProgram'
import { ExerciseList } from './ExerciseList'

function Day() {
  return <ExerciseList s={useProgram('hyper12')} />
}

afterEach(() => { cleanup(); localStorage.clear() })

describe('ExerciseList', () => {
  it('the last Log set ticks the lift in the store and moves the highlight down', async () => {
    const user = userEvent.setup()
    render(<JournalProvider><Day /></JournalProvider>)
    const first = () => screen.getAllByRole('listitem')[0]
    expect(first()).toHaveAttribute('aria-current', 'step')
    // Machine chest press is three sets: two taps count, the third ticks.
    await user.click(screen.getByRole('button', { name: 'Log set 1' }))
    await user.click(screen.getByRole('button', { name: 'Log set 2' }))
    expect(within(first()).getByRole('checkbox')).not.toBeChecked()
    await user.click(screen.getByRole('button', { name: 'Log set 3' }))
    // `checked` is read from `settings.programDone`, so this is the store.
    expect(within(first()).getByRole('checkbox')).toBeChecked()
    expect(screen.getAllByRole('listitem')[1]).toHaveAttribute('aria-current', 'step')
    expect(screen.getByText('1 of 7 done')).toBeInTheDocument()
  })

  it('only the current row has Log set and What you did', () => {
    render(<JournalProvider><Day /></JournalProvider>)
    expect(screen.getAllByRole('button', { name: /^Log set/ })).toHaveLength(1)
    expect(screen.getAllByRole('textbox', { name: /^What you did/ })).toHaveLength(1)
  })
})
