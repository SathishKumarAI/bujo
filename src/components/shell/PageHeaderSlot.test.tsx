import { describe, expect, it } from 'vitest'
import { act, cleanup, render, screen } from '@testing-library/react'
import { PageHeaderSlot } from './PageHeaderSlot'
import { useHeaderTitle } from './barSlot'

function Title() {
  return <h1>{useHeaderTitle() ?? 'Today'}</h1>
}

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

  // The failure: a page whose title is its date still headed "Today", or a
  // title left behind after the page that set it was gone.
  it('replaces the static h1 with the page title, and gives it back on unmount', () => {
    const { unmount } = render(<><Title /><PageHeaderSlot title="Tuesday, December 22" status="1 task open" /></>)
    expect(screen.getAllByRole('heading', { level: 1 }).map((h) => h.textContent)).toEqual(['Tuesday, December 22'])
    // Inline (no header to portal into), the title is also drawn as a line.
    expect(screen.getByText('Tuesday, December 22', { selector: 'p' })).toBeTruthy()
    act(() => unmount())
    cleanup()
    render(<Title />)
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Today')
  })
})
