import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { STORAGE_KEY, emptyJournal } from '../lib/storage'

/**
 * Strength's logger with one lift in it, the way a person gets there: a saved
 * routine, loaded from the page. Replaces `lib/pendingSession`, a module-level
 * handoff that only tests still set (2026-12-22).
 *
 * `seedRoutine` before mounting `Gym`; `loadRoutine` after.
 */
export function seedRoutine(exercises = ['Deadlift']) {
  const d = emptyJournal()
  d.routines = [{ id: 'test-routine', name: 'Test day', split: 'other', exercises }]
  // Desktop opens the record on the Load row (`gym/panels.ts`).
  localStorage.setItem('bujo.ui.gym.panel', 'load')
  localStorage.setItem(STORAGE_KEY, JSON.stringify(d))
}

export async function loadRoutine(device: 'phone' | 'desktop') {
  if (device === 'phone') {
    await userEvent.click(screen.getByRole('button', { name: /Start from a routine/ }))
    await userEvent.click(screen.getByRole('button', { name: /Test day/ }))
  } else {
    await userEvent.click(screen.getByRole('button', { name: 'Balance, load and exercise lookup' }))
    await userEvent.click(screen.getByTitle('Load into session'))
  }
}
