import { render } from '@testing-library/react'
import { JournalProvider, useJournal } from '../store'
import { ConfirmProvider } from '../components/ConfirmDialog'
import { NavProvider } from '../components/shell/nav'
import { CursorProvider } from '../components/shell/cursor'
import { Cycle } from '../views/Cycle'
import { generateDemoData } from '../lib/demo'
import { addDays, todayISO } from '../lib/date'
import type { CyclePoint, JournalData } from '../lib/types'

/**
 * The Cycle page mounted on the demo journal, for the tests of the brief's
 * "Later" features (`views/CycleLate`, `CycleCover`, `CyclePads` tests).
 * `store()` is the live store, for setting a passcode as Settings does.
 */
let live: ReturnType<typeof useJournal>
// A test harness, never fast-refreshed; the outer variable is how a test reads the live store.
// eslint-disable-next-line react-refresh/only-export-components, react-hooks/globals
function Grab() { live = useJournal(); return null }
export const store = () => live

export function tree() {
  return (
    <NavProvider navigate={() => {}}>
      <CursorProvider>
        <ConfirmProvider>
          <JournalProvider>
            <Grab />
            <Cycle />
          </JournalProvider>
        </ConfirmProvider>
      </CursorProvider>
    </NavProvider>
  )
}
export function mount(edit?: (d: JournalData) => void) {
  const d = generateDemoData()
  edit?.(d)
  localStorage.setItem('bujo:data', JSON.stringify(d))
  return render(tree())
}
export const saved = (): JournalData => JSON.parse(localStorage.getItem('bujo:data')!)
export const today = todayISO()

/** Three 28-day cycles' periods, so the range is S+83 to S+85, then `late` days past it. */
export function periodsLate(late: number): CyclePoint[] {
  const s = addDays(today, -85 - late)
  return [0, 28, 56].flatMap((o) => [0, 1, 2].map((i) => ({ date: addDays(s, o + i), flags: ['period'], flow: 'medium' as const })))
}
export const withLog = (log: CyclePoint[], track: 'period' | 'menopause' = 'period') => (d: JournalData) => {
  d.cycle = log
  d.settings.cycleTrack = track
}
