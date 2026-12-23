import { describe, expect, it } from 'vitest'
import { backupDue, backupStale, snoozeUntil } from './backupNudge'
import { dataSummary } from './csv'
import { emptyJournal } from './storage'

// 40 records over 10 days: a small journal that has been used for a while.
const base = { today: '2026-12-22', snoozedUntil: '', syncOn: false, records: 40, activeDays: 10 }

describe('backupDue', () => {
  it('asks a local journal that was never backed up', () => {
    expect(backupDue(base)).toBe(true)
  })

  it('asks after 30 days, not at 29', () => {
    expect(backupDue({ ...base, lastBackup: '2026-11-22' })).toBe(true)
    expect(backupDue({ ...base, lastBackup: '2026-11-23' })).toBe(false)
  })

  it('shows no request on day one: a new journal has nothing to lose yet', () => {
    const { totalRecords, activeDays } = dataSummary(emptyJournal())
    expect(backupDue({ ...base, records: totalRecords, activeDays })).toBe(false)
    // Even a busy first day (60 records) waits for seven days with entries.
    expect(backupDue({ ...base, records: 60, activeDays: 1 })).toBe(false)
  })

  it('waits for seven days with entries: 6 is quiet, 7 asks', () => {
    expect(backupDue({ ...base, activeDays: 6 })).toBe(false)
    expect(backupDue({ ...base, activeDays: 7 })).toBe(true)
  })

  it('asks after 14 days once there are 50 records: 49 records wait for 30', () => {
    expect(backupDue({ ...base, records: 50, lastBackup: '2026-12-08' })).toBe(true)
    expect(backupDue({ ...base, records: 50, lastBackup: '2026-12-09' })).toBe(false)
    expect(backupDue({ ...base, records: 49, lastBackup: '2026-12-08' })).toBe(false)
  })

  it('backupStale is the one rule Today and the suggestions share', () => {
    expect(backupStale({ today: '2026-12-22', records: 50, activeDays: 7 })).toBe(true)
    expect(backupStale({ today: '2026-12-22', records: 50, activeDays: 6 })).toBe(false)
  })

  it('stays quiet when sync is on: the journal already has a second copy', () => {
    expect(backupDue({ ...base, syncOn: true })).toBe(false)
  })

  it('stays quiet for an empty journal: nothing to lose', () => {
    expect(backupDue({ ...base, records: 0 })).toBe(false)
  })

  it('"Remind me next week" hides it for 7 days, then it returns', () => {
    const until = snoozeUntil(base.today)
    expect(until).toBe('2026-12-29')
    expect(backupDue({ ...base, snoozedUntil: until, today: '2026-12-28' })).toBe(false)
    expect(backupDue({ ...base, snoozedUntil: until, today: '2026-12-29' })).toBe(true)
  })
})
