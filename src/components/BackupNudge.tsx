import { Download } from '@/components/icons'
import { Icon } from './Icon'
import { Button } from './ui/button'
import { useBackupNudge } from './useBackupNudge'
import { useFolderBackup } from './useFolderBackup'

/**
 * "Save a copy of your journal" on the CLASSIC Today, for a local-only
 * journal with no backup in 30 days. The focused Today asks in its header
 * instead (`TodayHeader`'s Next up). State, save and snooze:
 * `useBackupNudge.ts`; the rule: `lib/backupNudge.ts`.
 *
 * ONE ROW at every width, 52px with 44px buttons (owner, 2026-12-22: Today
 * must not scroll): the icon, one sentence, Save a copy and Later. It was a
 * 211px card on a desktop and 278px on a phone. On a phone the sentence is
 * the short half only; the buttons never wrap under it.
 */
export function BackupNudge() {
  const { due, said, records, save, later } = useBackupNudge()
  const folder = useFolderBackup()
  if (folder.needsAllow) {
    return (
      <section aria-label="Backup folder" className="flex items-center gap-3 rounded-card bg-card py-1 pr-1 pl-4 shadow-raise">
        <Icon as={Download} size="md" className="shrink-0 text-sec-text" />
        <p className="min-w-0 flex-1 text-body text-fg-1">The browser needs one tap to save your weekly copy to {folder.folderName ?? 'your folder'}.</p>
        <Button size="md" onClick={() => void folder.allow()} className="shrink-0 px-4">Allow saving to your folder</Button>
      </section>
    )
  }
  if (!due) return null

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
