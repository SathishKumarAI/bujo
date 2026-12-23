import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { JournalProvider } from '../../store'
import type { JournalData } from '../../lib/types'
import { useProgram } from './useProgram'
import { ExerciseList } from './ExerciseList'

function Day() {
  return <ExerciseList s={useProgram('hyper12')} />
}

afterEach(() => { cleanup(); localStorage.clear() })

const done = () => (JSON.parse(localStorage.getItem('bujo:data')!) as JournalData).settings.programDone ?? []
const current = () => screen.getAllByRole('listitem').find((li) => li.getAttribute('aria-current') === 'step')!

describe('ExerciseList', () => {
  it('the last set ticks the lift in the store and moves the current card down', async () => {
    const user = userEvent.setup()
    render(<JournalProvider><Day /></JournalProvider>)
    expect(screen.getAllByRole('listitem')[0]).toHaveAttribute('aria-current', 'step')
    // Machine chest press is three sets: two taps count, the third ticks.
    await user.click(screen.getByRole('button', { name: 'Set 1 done' }))
    await user.click(screen.getByRole('button', { name: 'Set 2 done' }))
    expect(done()).toHaveLength(0)
    await user.click(screen.getByRole('button', { name: 'Set 3 done' }))
    // `programDone` is the stored fact the circles only count toward.
    expect(done()).toHaveLength(1)
    expect(screen.getAllByRole('listitem')[1]).toHaveAttribute('aria-current', 'step')
    expect(within(screen.getAllByRole('listitem')[0]).getByText(', done')).toBeInTheDocument()
  })

  it('only the current lift has controls; another row is one button that makes it current', async () => {
    const user = userEvent.setup()
    render(<JournalProvider><Day /></JournalProvider>)
    expect(screen.getAllByRole('button', { name: /^Set \d+ done$/ })).toHaveLength(1)
    expect(screen.queryByRole('checkbox')).toBeNull()
    for (const li of screen.getAllByRole('listitem').filter((x) => x !== current())) {
      expect(within(li).getAllByRole('button')).toHaveLength(1)
      expect(within(li).queryByRole('link')).toBeNull()
    }
    const third = screen.getAllByRole('listitem')[2]
    await user.click(within(third).getByRole('button'))
    expect(screen.getAllByRole('listitem')[2]).toHaveAttribute('aria-current', 'step')
  })

  it('a done lift made current can be undone there, and the note is one link away', async () => {
    const user = userEvent.setup()
    render(<JournalProvider><Day /></JournalProvider>)
    for (let k = 1; k <= 3; k++) await user.click(screen.getByRole('button', { name: `Set ${k} done` }))
    await user.click(within(screen.getAllByRole('listitem')[0]).getByRole('button'))
    await user.click(within(current()).getByRole('button', { name: 'Not done yet' }))
    expect(done()).toHaveLength(0)
    await user.click(within(current()).getByRole('button', { name: 'Note what you did' }))
    expect(within(current()).getByRole('textbox', { name: /^What you did/ })).toBeInTheDocument()
  })
})
