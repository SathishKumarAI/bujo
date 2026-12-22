import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { PageHeaderSlot } from './PageHeaderSlot'

describe('PageHeaderSlot', () => {
  it('draws inline when there is no header to portal into (a phone, a test), so nothing is lost', () => {
    render(<PageHeaderSlot status="1 task open" action={<button>Start fast</button>} />)
    expect(screen.getByText('1 task open')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Start fast' })).toBeTruthy()
  })

  it('draws nothing at all when given nothing', () => {
    const { container } = render(<PageHeaderSlot />)
    expect(container.innerHTML).toBe('')
  })
})
