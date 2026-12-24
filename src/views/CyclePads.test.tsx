import { afterEach, describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { addDays } from '../lib/date'
import { mount, periodsLate, saved, today } from '../test/cycleLater'

/** PADS AND TAMPONS, feature 6 of the Cycle brief's "Later" list: asked on Heavy only, saved, printed. */
afterEach(() => localStorage.clear())

describe('Cycle · pads and tampons', () => {
  const bleedRow = () => screen.getByRole('group', { name: 'Are you bleeding today?' })

  it('asks only when Heavy is the answer', async () => {
    mount((d) => { d.cycle = d.cycle.filter((e) => e.date !== today); d.settings.cycleTrack = 'period' })
    expect(screen.queryByLabelText('How many pads or tampons today?')).toBeNull()
    await userEvent.click(within(bleedRow()).getByRole('button', { name: 'Medium' }))
    expect(screen.queryByLabelText('How many pads or tampons today?')).toBeNull()
    await userEvent.click(within(bleedRow()).getByRole('button', { name: 'Heavy' }))
    expect(screen.getByLabelText('How many pads or tampons today?')).toBeTruthy()
  })

  it('saves the count on the day, and the plus and minus move it', async () => {
    mount((d) => { d.cycle = d.cycle.filter((e) => e.date !== today); d.settings.cycleTrack = 'period' })
    await userEvent.click(within(bleedRow()).getByRole('button', { name: 'Heavy' }))
    await userEvent.type(screen.getByLabelText('How many pads or tampons today?'), '7')
    expect(saved().cycle.find((e) => e.date === today)?.pads).toBe(7)
    await userEvent.click(screen.getByRole('button', { name: 'One more pad or tampon' }))
    expect(saved().cycle.find((e) => e.date === today)?.pads).toBe(8)
    await userEvent.click(screen.getByRole('button', { name: 'One fewer pad or tampon' }))
    expect(saved().cycle.find((e) => e.date === today)?.pads).toBe(7)
  })

  it('prints the count per cycle for the doctor', () => {
    mount((d) => {
      d.cycle = periodsLate(-1).map((e) => (e.date === addDays(today, -85 + 1 + 56 + 1) ? { ...e, flow: 'heavy' as const, pads: 6 } : e))
      d.settings.cycleTrack = 'period'
    })
    const print = screen.getByTestId('doctor-print')
    expect(print.textContent).toContain('Pads or tampons')
    expect(print.textContent).toContain('6 on 1 day')
    expect(print.textContent).toContain('not counted')
  })
})
