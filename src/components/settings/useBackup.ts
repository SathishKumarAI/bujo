import { useRef, useState } from 'react'
import { encryptedBackupOf, openBackup } from '../../lib/backupFile'
import type { EncryptedBlob } from '../../lib/crypto'
import { useJournal } from '../../store'
import { notify } from '../../lib/notify'
import { todayISO } from '../../lib/date'
import { exportJSON, exportMarkdown, importJSON } from '../../lib/storage'
import {
  collectionCsv, devSessionsCsv, entriesCsv, habitLogCsv, habitsCsv,
  metricsCsv, parseMetricsCsv, personalRecordsCsv, pickleballCsv, recoveryCsv,
  redactSensitive, stripSyncSecrets, withChecksum, workoutsCsv, verifyChecksum,
} from '../../lib/csv'
import { completionsToICS, habitRemindersToICS, journalToICS, tasksToICS } from '../../lib/ics'
import { inlineImages } from '../../lib/imageStore'
import { download, downloadBackup } from './download'
import { useConfirm } from '../ConfirmDialog'
import { dataSummary } from '../../lib/csv'

/**
 * EVERYTHING THE BACKUP CARD DOES — exports, imports, the integrity check.
 *
 * OWNS: the handlers, the three hidden file inputs' refs, and the two export
 * LISTS (CSV per section, `.ics` per feed). An export added to a list appears
 * as a row with no markup change.
 * DOES NOT OWN: markup — `BackupCard.tsx`.
 */
export function useBackup() {
  const { data, setSettings, replaceAll, setMetric, sealBackupText } = useJournal()
  /** An encrypted file picked for restore, waiting for its passcode. */
  const [locked, setLocked] = useState<{ blob: EncryptedBlob; name: string } | null>(null)
  const [lockedErr, setLockedErr] = useState('')
  const confirm = useConfirm()
  const s = data.settings
  const fileRef = useRef<HTMLInputElement>(null)
  const csvRef = useRef<HTMLInputElement>(null)
  const verifyRef = useRef<HTMLInputElement>(null)

  function onVerifyBackup(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      const r = verifyChecksum(String(reader.result))
      if (!r.ok) {
        notify.error('This copy does not work', 'The file is cut short or damaged. Do not rely on it. Keep an older copy.')
      } else if (!r.stamped) {
        notify.info('This copy cannot be checked', 'An older or plain copy. It looks readable, but it has no check inside it.')
      } else {
        notify.success('Your copy works', 'Nothing in this file is missing or damaged.')
      }
    }
    reader.readAsText(file)
    if (verifyRef.current) verifyRef.current.value = ''
  }

  function onMetricsCsv(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      const rows = parseMetricsCsv(String(reader.result))
      rows.forEach((r) => setMetric(r.date, r.patch))
      notify.success(`Imported metrics for ${rows.length} day${rows.length === 1 ? '' : 's'}`)
    }
    reader.readAsText(file)
    if (csvRef.current) csvRef.current.value = ''
  }

  async function doExport() {
    await downloadBackup(data)
    setSettings({ lastBackup: todayISO() })
  }

  async function doEncryptedExport() {
    if (!sealBackupText) return
    await downloadBackup(data, sealBackupText)
    setSettings({ lastBackup: todayISO() })
  }

  async function doRedactedExport() {
    // Privacy-safe share copy (BUJO-308): inline photos, strip sync secrets, then
    // redact the sensitive domains (Recovery, Cycle) and free-text entry bodies.
    const full = await inlineImages(data)
    download(`cadence-shared-${todayISO()}.json`, exportJSON(redactSensitive(stripSyncSecrets(full))))
  }

  async function doChecksummed() {
    const full = await inlineImages(data)
    download(`cadence-verified-${todayISO()}.json.txt`, withChecksum(exportJSON(stripSyncSecrets(full))))
  }

  const doMarkdown = () => download(`cadence-${todayISO()}.md`, exportMarkdown(data), 'text/markdown')

  // Importing REPLACES the journal, so it asks first and names both sides
  // (COD-569; USER-CONTROL.md: destructive asks and names what it removes).
  // The file is parsed before asking, so a bad file never reaches the dialog.
  function onImport(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.target
    const file = input.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = async () => {
      input.value = '' // the same file can be picked again after a Cancel
      const text = String(reader.result)
      const blob = encryptedBackupOf(text)
      if (blob) { setLockedErr(''); setLocked({ blob, name: file.name }); return } // asks for the passcode, below
      await restoreText(text, file.name)
    }
    reader.readAsText(file)
  }

  /** Parse, then ask, then replace. A bad file never reaches the dialog. */
  async function restoreText(text: string, name: string) {
    let next
    try {
      next = importJSON(text)
    } catch {
      notify.error('Could not read that file', 'Is it a valid Cadence backup?')
      return
    }
    const now = dataSummary(data).totalRecords
    const incoming = dataSummary(next).totalRecords
    if (!await confirm({
      title: `Replace ${now} records with the file’s ${incoming}?`,
      description: `Everything in this journal is overwritten by ${name}. Export a backup first if you might want it back.`,
      confirmLabel: 'Replace journal', destructive: true, onBackup: doExport,
    })) return
    replaceAll(next, { stamp: true })
    notify.success('Backup imported')
  }

  /** The passcode typed for an encrypted file. Wrong: say so, change nothing, keep the file waiting. */
  async function openLocked(passcode: string) {
    if (!locked) return
    let text: string
    try {
      text = await openBackup(locked.blob, passcode)
    } catch {
      setLockedErr('Wrong passcode. Nothing was changed.')
      return
    }
    const { name } = locked
    setLocked(null); setLockedErr('')
    await restoreText(text, name)
  }

  // Bodies are built on the tap, not on every render.
  const csv = (name: string, body: () => string) => () => download(`cadence-${name}-${todayISO()}.csv`, body(), 'text/csv')
  /** One file per section; two only when the journal has that section. */
  const csvExports: { label: string; run: () => void }[] = [
    { label: 'Entries', run: csv('entries', () => entriesCsv(data)) },
    { label: 'Habits', run: csv('habits', () => habitsCsv(data)) },
    { label: 'Habit log', run: csv('habit-log', () => habitLogCsv(data)) },
    { label: 'Metrics', run: csv('metrics', () => metricsCsv(data)) },
    { label: 'Workouts', run: csv('workouts', () => workoutsCsv(data)) },
    ...((data.devSessions?.length ?? 0) > 0 ? [{ label: 'Focus sessions', run: csv('focus', () => devSessionsCsv(data)) }] : []),
    { label: 'Pickleball', run: csv('pickleball', () => pickleballCsv(data)) },
    { label: 'PR leaderboard', run: csv('records', () => personalRecordsCsv(data)) },
    ...(s.nofapEnabled ? [{ label: 'Recovery', run: csv('recovery', () => recoveryCsv(data)) }] : []),
  ]
  const collectionExports = data.collections.map((c) => ({
    key: c.id,
    label: `${c.icon} ${c.name}`,
    run: () => download(`cadence-collection-${c.name.replace(/[^\w-]+/g, '-').toLowerCase()}-${todayISO()}.csv`, collectionCsv(data, c.id), 'text/csv'),
  }))
  const ics = (name: string, body: () => string) => () => download(`cadence-${name}-${todayISO()}.ics`, body(), 'text/calendar')
  const icsExports: { label: string; detail: string; run: () => void }[] = [
    { label: 'Events & birthdays (.ics)', detail: 'Every dated event and birthday in the journal, as one calendar file.', run: ics('calendar', () => journalToICS(data, new Date())) },
    { label: 'Habit reminders (.ics)', detail: `Adds each active habit to your calendar as a recurring reminder at ${s.reminderTime || '09:00'}.`, run: ics('habit-reminders', () => habitRemindersToICS(data, new Date())) },
    { label: 'Open tasks (.ics)', detail: 'Puts your open, dated to-dos on the calendar as all-day deadlines.', run: ics('tasks', () => tasksToICS(data, new Date())) },
    { label: 'Completions feed (.ics)', detail: 'Every completed habit and logged workout as an all-day “✓” event — see your wins in any external calendar.', run: ics('completions', () => completionsToICS(data, new Date())) },
  ]

  return {
    s, fileRef, csvRef, verifyRef,
    onVerifyBackup, onMetricsCsv, onImport, doExport, doEncryptedExport,
    canEncryptBackup: sealBackupText != null, locked, lockedErr, openLocked, cancelLocked: () => { setLocked(null); setLockedErr('') }, doRedactedExport, doChecksummed, doMarkdown,
    csvExports, collectionExports, icsExports,
  }
}
