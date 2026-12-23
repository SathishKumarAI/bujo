import { afterEach, describe, expect, it } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import { JournalProvider } from '../../store'
import { ConfirmProvider } from '../ConfirmDialog'
import { NavProvider } from '../shell/nav'
import { CursorProvider } from '../shell/cursor'
import { Insights } from '../../views/Insights'
import { generateDemoData } from '../../lib/demo'
import { takeSortRequest } from '../plan/overdue'
import type { Domain } from '../../lib/insightsFilter'

function mount(tab: Domain, data: unknown = generateDemoData()) {
  localStorage.setItem('bujo:data', JSON.stringify(data))
  const went: string[] = []
  const r = render(
    <NavProvider navigate={(v) => { went.push(String(v)) }}>
      <CursorProvider><ConfirmProvider><JournalProvider><Insights tab={tab} /></JournalProvider></ConfirmProvider></CursorProvider>
    </NavProvider>,
  )
  return { ...r, went }
}

afterEach(() => localStorage.clear())

const order = (c: HTMLElement) => [...c.querySelectorAll('[data-card]')].map((e) => e.getAttribute('data-card'))

describe('Insights · Training', () => {
  it('opens on At a glance, ranks kinds in words, and ends with a link to History', () => {
    const { container, went } = mount('body')
    expect(order(container)[0]).toBe('trainglance')
    const text = container.querySelector('[data-domain="body"]')!.textContent!
    expect(text).toMatch(/Best weeks?: [A-Z][a-z]{2} \d/)
    expect(text).not.toMatch(/\b\d{2}-\d{2}\b/)
    expect(text).not.toContain('homeWorkout')
    act(() => screen.getByRole('button', { name: /See every session in History/ }).click())
    expect(went).toEqual(['history'])
  })

  it('hides every Training card when nothing was logged', () => {
    const empty = { ...generateDemoData(), workouts: [], pickleball: [] }
    const { container } = mount('body', empty)
    expect(order(container)).toEqual([])
    expect(container.textContent).toContain('Nothing to read here yet')
  })
})

describe('Insights · Tasks', () => {
  it('draws one three-part bar with a word key, and ends with Sort old tasks', () => {
    const { container, went } = mount('tasks')
    const ids = order(container)
    expect(ids[0]).toBe('taskglance')
    expect(ids[ids.length - 1]).toBe('sortold')
    expect(container.querySelector('[data-card="tasks"] [role="img"]')!.getAttribute('aria-label')).toMatch(/^Done \d+, Open \d+, Moved \d+$/)
    act(() => screen.getByRole('button', { name: 'Sort old tasks' }).click())
    expect(went).toEqual(['plan'])
    expect(takeSortRequest()).toBe(true)
  })
})
