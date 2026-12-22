import { describe, expect, it } from 'vitest'
import { backupDue, snoozeUntil } from './backupNudge'

const base = { today: '2026-12-22', snoozedUntil: '', syncOn: false, records: 40 }

describe('backupDue', () => {
  it('asks a local journal that was never backed up', () => {
    expect(backupDue(base)).toBe(true)
  })

  it('asks after 30 days, not at 29', () => {
    expect(backupDue({ ...base, lastBackup: '2026-11-22' })).toBe(true)
    expect(backupDue({ ...base, lastBackup: '2026-11-23' })).toBe(false)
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
