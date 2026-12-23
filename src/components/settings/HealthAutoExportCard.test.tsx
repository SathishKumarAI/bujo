import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { JournalProvider } from '../../store'
import { ConfirmProvider } from '../ConfirmDialog'
import { HealthAutoExportCard } from './HealthAutoExportCard'
import fixture from '../../lib/import/fixtures/health-auto-export-week.json'

afterEach(() => { cleanup(); localStorage.clear() })

const mount = () => render(<ConfirmProvider><JournalProvider><HealthAutoExportCard /></JournalProvider></ConfirmProvider>)
const stored = () => JSON.parse(localStorage.getItem('bujo:data') ?? '{"workouts":[],"metrics":[]}') as { workouts: unknown[]; metrics: unknown[] }
const choose = (text: string) => {
  const input = document.querySelector('input[type=file]') as HTMLInputElement
  fireEvent.change(input, { target: { files: [new File([text], 'HealthAutoExport.json', { type: 'application/json' })] } })
}

describe('HealthAutoExportCard', () => {
  it('shows with no keys set up: a file import has no "not set up" state', () => {
    mount()
    expect(screen.getByRole('region', { name: 'Health Auto Export' })).toBeTruthy()
    expect(screen.getByText('Choose a JSON file')).toBeTruthy()
    expect(screen.queryByText(/Not set up/)).toBeNull()
  })

  it('a file that is not JSON stays on the pick row and writes nothing', async () => {
    mount()
    choose('<HealthData/>')
    await waitFor(() => expect(screen.getByText('Choose a JSON file')).toBeTruthy())
    expect(stored().workouts).toEqual([]); expect(stored().metrics).toEqual([])
  })

  it('a good file shows the preview with counts, and writes nothing until Import', async () => {
    mount()
    choose(JSON.stringify(fixture))
    expect(await screen.findByText('New values')).toBeTruthy()
    expect(screen.getByText(/^Import \d+/)).toBeTruthy()
    expect(stored().workouts).toEqual([]); expect(stored().metrics).toEqual([])
  })
})
