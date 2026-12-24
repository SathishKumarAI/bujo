import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { DoctorPrint } from './DoctorPrint'
import { addDays } from '../../lib/date'
import type { CompareRow } from '../../lib/cycleCompare'

/** Newest first, as `compareRows` returns them: the cycle in progress, then nine full ones. */
const rows: CompareRow[] = Array.from({ length: 10 }, (_, i) => ({
  start: addDays('2026-12-10', -28 * i), length: i === 0 ? 15 : 28, current: i === 0, entries: [],
}))

describe('Print for my doctor', () => {
  it('prints the cycle in progress and the six full cycles the page counts, no more', () => {
    render(<DoctorPrint rows={rows} questions={[]} />)
    const body = screen.getByTestId('doctor-print').querySelectorAll('tbody tr')
    expect(body).toHaveLength(7)
    expect(body[0].textContent).toContain('15 days so far')
    expect([...body].slice(1).every((r) => r.textContent!.includes('28 days'))).toBe(true)
  })
})
