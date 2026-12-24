import { afterEach, describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { lateDays, lateSentence } from '../lib/cycleLate'
import { mount, periodsLate, saved, today, withLog } from '../test/cycleLater'

/** PERIOD IS LATE, feature 4 of the Cycle brief's "Later" list: the sentence and its log button. */
afterEach(() => localStorage.clear())

describe('Cycle · period is late', () => {
  it('counts from the LAST day of the range, and the last day itself is not late', () => {
    expect(lateDays('2026-12-24', '2026-12-24')).toBeNull()
    expect(lateDays('2026-12-25', '2026-12-24')).toBe(1)
    expect(lateDays('2026-12-27', '2026-12-24')).toBe(3)
    expect(lateDays('2026-12-24', null)).toBeNull()
  })

  it('says "1 day" in the singular and "3 days" in the plural', () => {
    expect(lateSentence(1)).toBe('Your period is 1 day later than expected. This can happen.')
    expect(lateSentence(3)).toBe('Your period is 3 days later than expected. This can happen.')
  })

  it('on the last day of the range (0 days) still says the range, not late', () => {
    mount(withLog(periodsLate(0)))
    expect(document.body.textContent).not.toMatch(/later than expected/)
    expect(document.body.textContent).toMatch(/Your next period (is|was) likely between/)
    expect(screen.queryByRole('button', { name: 'Log my period for today' })).toBeNull()
  })

  it('during the range says the range, not late', () => {
    mount(withLog(periodsLate(-1)))
    expect(document.body.textContent).not.toMatch(/later than expected/)
  })

  it('one day past the range says "1 day later"', () => {
    mount(withLog(periodsLate(1)))
    expect(document.body.textContent).toContain('Your period is 1 day later than expected. This can happen.')
  })

  it('three days past the range says "3 days later"', () => {
    mount(withLog(periodsLate(3)))
    expect(document.body.textContent).toContain('Your period is 3 days later than expected. This can happen.')
  })

  it('never says late for Changes near menopause', () => {
    mount(withLog(periodsLate(3), 'menopause'))
    expect(document.body.textContent).not.toMatch(/later than expected/)
    expect(screen.queryByRole('button', { name: 'Log my period for today' })).toBeNull()
  })

  it('"Log my period for today" writes bleeding for today into the journal', async () => {
    mount(withLog(periodsLate(3)))
    await userEvent.click(screen.getByRole('button', { name: 'Log my period for today' }))
    const e = saved().cycle.find((x) => x.date === today)
    expect(e?.flags).toContain('period')
    // The period starts today, so the page no longer says late.
    expect(document.body.textContent).not.toMatch(/later than expected/)
  })
})
