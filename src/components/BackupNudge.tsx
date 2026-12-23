import { Download } from '@/components/icons'
import { useState } from 'react'
import { useJournal } from '../store'
import { todayISO } from '../lib/date'
import { dataSummary } from '../lib/csv'
import { backupDue, snoozeUntil } from '../lib/backupNudge'
import { autoSyncEnabled } from '../lib/syncSecret'
import { useAuthUser } from '../lib/authUser'
import { notify } from '../lib/notify'
import { downloadBackup } from './settings/download'
import { Card } from './ui'
import { Button } from './ui/button'

/**
 * "Save a copy of your journal" on Today, for a local-only journal with no
 * backup in 30 days. The rule is `lib/backupNudge.ts`; the download is the
 * same `downloadBackup` the Settings › Data card runs.
 *
 * The snooze is per device (`bujo.ui.` prefix), not journal data: it says
 * when THIS browser last asked, and the saved format does not change.
 */
const SNOOZE_KEY = 'bujo.ui.backup.snooze'

function readSnooze(): string {
  try { return localStorage.getItem(SNOOZE_KEY) ?? '' } catch { return '' }
}

export function BackupNudge() {
  const { data, setSettings } = useJournal()
  const { user } = useAuthUser()
  const [snoozedUntil, setSnoozedUntil] = useState(readSnooze)
  const today = todayISO()
  const records = dataSummary(data).totalRecords
  const syncOn = !!user || autoSyncEnabled()

  if (!backupDue({ today, lastBackup: data.settings.lastBackup, snoozedUntil, syncOn, records })) return null

  async function save() {
    try {
      await downloadBackup(data)
      setSettings({ lastBackup: today })
    } catch {
      notify.error('Backup not saved', 'The download did not start. Nothing in your journal changed.')
    }
  }

  function later() {
    const until = snoozeUntil(today)
    try { localStorage.setItem(SNOOZE_KEY, until) } catch { /* private mode: hide for this visit only */ }
    setSnoozedUntil(until)
  }

  return (
    <Card icon={Download} band title="Save a copy of your journal" hideInfo className="mt-4 sm:mt-5">
      <ul className="list-disc space-y-1 pl-5 text-body text-fg-1">
        <li>{records.toLocaleString()} records live only in this browser.</li>
        <li>Clearing site data or losing this device loses them.</li>
      </ul>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button size="lg" onClick={save}>Download backup</Button>
        <Button size="lg" variant="ghost" onClick={later}>Remind me next week</Button>
      </div>
    </Card>
  )
}
