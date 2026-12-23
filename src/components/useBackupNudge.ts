import { useState } from 'react'
import { useJournal } from '../store'
import { dayDiff, todayISO } from '../lib/date'
import { dataSummary } from '../lib/csv'
import { backupDue, snoozeUntil } from '../lib/backupNudge'
import { autoSyncEnabled } from '../lib/syncSecret'
import { useAuthUser } from '../lib/authUser'
import { downloadBackup } from './settings/download'

/**
 * The backup ask's state: whether it is due, its sentence, and the save and
 * snooze. Owns the snooze key; the rule is `lib/backupNudge.ts`. Drawn by
 * `BackupNudge` (the classic layout's row) and `TodayHeader` (Next up).
 *
 * The snooze is per device (`bujo.ui.` prefix), not journal data: it says
 * when THIS browser last asked, and the saved format does not change.
 */
const SNOOZE_KEY = 'bujo.ui.backup.snooze'

function readSnooze(): string {
  try { return localStorage.getItem(SNOOZE_KEY) ?? '' } catch { return '' }
}

/** The rule, the save and the snooze, shared by the classic layout's row
 *  below and the focused layout's header, where the ask is a Next up
 *  suggestion (`TodayHeader`) so it costs Today no height (owner,
 *  2026-12-22: "move the reminder into the header too"). */
export function useBackupNudge() {
  const { data, setSettings } = useJournal()
  const { user } = useAuthUser()
  const [snoozedUntil, setSnoozedUntil] = useState(readSnooze)
  const today = todayISO()
  const { totalRecords: records, activeDays } = dataSummary(data)
  const syncOn = !!user || autoSyncEnabled()
  const due = backupDue({ today, lastBackup: data.settings.lastBackup, snoozedUntil, syncOn, records, activeDays })

  async function save() {
    try {
      await downloadBackup(data)
      setSettings({ lastBackup: today })
    } catch {
      // `downloadBackup` has already said why (a copy that failed its check).
      // lastBackup did not move, so the ask stays.
    }
  }

  function later() {
    const until = snoozeUntil(today)
    try { localStorage.setItem(SNOOZE_KEY, until) } catch { /* private mode: hide for this visit only */ }
    setSnoozedUntil(until)
  }

  const last = data.settings.lastBackup
  const age = last ? dayDiff(last.slice(0, 10), today) : 0
  const said = last ? `Last copy ${age} days ago` : 'No copy yet'
  return { due, said, records, save, later }
}
