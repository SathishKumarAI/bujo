import { describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
import { TempChart, type TempPoint } from './TempChart'

const pts: TempPoint[] = [
  { day: 1, date: '2026-12-01', temp: 97.2 },
  { day: 2, date: '2026-12-02', temp: 97.3 },
  { day: 3, date: '2026-12-03' },
  { day: 4, date: '2026-12-04', temp: 97.2 },
  { day: 5, date: '2026-12-05', temp: 97.9, disturbed: true },
  { day: 6, date: '2026-12-06', temp: 97.8, lh: 'peak' },
]

describe('TempChart', () => {
  it('never joins across a missing or flagged morning', () => {
    const { container } = render(<TempChart points={pts} unit="F" fertile={{ from: 2, to: 5 }} coverline={97.4} />)
    const d = container.querySelector('path')!.getAttribute('d')!
    // Days 1 and 2 joined; day 4 and day 6 each start again.
    expect(d.match(/M/g)).toHaveLength(3)
    expect(d.match(/L/g)).toHaveLength(1)
  })

  it('draws a flagged reading hollow, and names the test, the fertile days and the coverline', () => {
    const { container } = render(<TempChart points={pts} unit="F" fertile={{ from: 2, to: 5 }} coverline={97.4} />)
    const flagged = [...container.querySelectorAll('circle[tabindex]')].find((c) => /left out/.test(c.getAttribute('aria-label') ?? ''))!
    expect(flagged.getAttribute('fill')).toBe('var(--color-card)')
    expect(container.textContent).toContain('Peak test')
    expect(container.textContent).toContain('Fertile days, estimate')
    expect(container.textContent).toContain('Coverline')
  })
})
