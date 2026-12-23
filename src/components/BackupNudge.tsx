import { Download } from '@/components/icons'
import { useState } from 'react'
import { useJournal } from '../store'
import { dayDiff, todayISO } from '../lib/date'
import { dataSummary } from '../lib/csv'
import { backupDue, snoozeUntil } from '../lib/backupNudge'
import { autoSyncEnabled } from '../lib/syncSecret'
import { useAuthUser } from '../lib/authUser'
import { notify } from '../lib/notify'
import { downloadBackup } from './settings/download'
import { Icon } from './Icon'
import { Button } from './ui/button'

/**
 * "Save a copy of your journal" on Today, for a local-only journal with no
 * backup in 30 days. The rule is `lib/backupNudge.ts`; the download is the
 * same `downloadBackup` the Settings › Data card runs.
 *
 * The snooze is per device (`bujo.ui.` prefix), not journal data: it says
 * when THIS browser last asked, and the saved format does not change.
 *
 * ONE ROW at every width, 52px with 44px buttons (owner, 2026-12-22: Today
 * must not scroll): the icon, one sentence, Save a copy and Later. It was a
 * 211px card on a desktop and 278px on a phone. On a phone the sentence is
 * the short half only; the buttons never wrap under it.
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

  const last = data.settings.lastBackup
  const age = last ? dayDiff(last.slice(0, 10), today) : 0
  const said = last ? `Last copy ${age} days ago` : 'No copy yet'

  return (
    <section aria-label="Backup" className="flex items-center gap-3 rounded-card bg-card py-1 pr-1 pl-4 shadow-raise">
      <Icon as={Download} size="md" className="shrink-0 text-sec-text" />
      <p className="min-w-0 flex-1 text-body text-fg-1">
        {said}
        {/* The count on a wide screen; a phone's row has room for the first
            words only, so there it is for a screen reader. */}
        <span className="max-sm:sr-only">, {records.toLocaleString()} records live only in this browser</span>
        <span className="sr-only">. Clearing site data or losing this device loses them.</span>
      </p>
      <Button size="md" onClick={save} className="shrink-0 px-4">Save a copy</Button>
      <Button size="md" variant="ghost" onClick={later} className="shrink-0 px-3" aria-label="Later, remind me next week" title="Remind me next week">Later</Button>
    </section>
  )
}
