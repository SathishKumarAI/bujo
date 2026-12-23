import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { NavProvider } from './shell/nav'
import { Onboarding } from './Onboarding'

/**
 * The failure this catches: "Capture in Today" opening the Day tab, which has
 * no capture. Capture is the log, on Today's Tasks tab (`views/Today.tsx`).
 */
describe('Onboarding', () => {
  it('sends "Capture in Today" to the Tasks tab, where the log is', async () => {
    const navigate = vi.fn()
    render(<NavProvider navigate={navigate}><Onboarding onClose={() => {}} /></NavProvider>)
    expect(screen.getByRole('heading', { name: 'Capture in Today' })).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Show me' }))
    expect(navigate).toHaveBeenCalledWith('today-tasks')
  })
})
