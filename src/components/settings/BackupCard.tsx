import { useState } from 'react'
import { CalendarBlank, Download, FileText, FolderOpen, ShieldCheck, Upload } from '@/components/icons'
import { todayISO } from '../../lib/date'
import { daysSinceBackup } from '../../lib/csv'
import { Cell, Cells } from '../ui/cells'
import { InfoCell } from '../ui/infoCell'
import { useBackup } from './useBackup'
import { useFolderBackup } from '../useFolderBackup'

/**
 * SETTINGS › DATA › BACKUP — getting the journal off this device, and back in,
 * as iOS rows (Settings draws as a phone on every device, `AsPhone`).
 *
 * OWNS: the drawing. The everyday actions are rows; the narrower exports
 * (spreadsheets, calendar feeds, integrity) are each one row opening a sheet
 * of rows — every calendar export in ONE sheet, never split across two.
 * DOES NOT OWN: any handler or which exports exist — `useBackup.ts`. The
 * hidden file inputs live here, outside the sheets, because a sheet's content
 * unmounts when it closes and the picker's change event arrives after that.
 */
export function BackupCard() {
  const {
    s, fileRef, csvRef, verifyRef,
    onVerifyBackup, onMetricsCsv, onImport, doExport, doEncryptedExport, canEncryptBackup, locked, lockedErr, openLocked, cancelLocked, doRedactedExport, doChecksummed, doMarkdown,
    csvExports, collectionExports, icsExports,
  } = useBackup()
  const folder = useFolderBackup()
  const stale = daysSinceBackup(s.lastBackup, todayISO())

  return (
    <Cells title="Backup" aside={s.lastBackup ? `last ${s.lastBackup}` : undefined}>
      {stale == null && <p className="cell text-label text-fg-1" role="note">Not backed up yet — browsers can clear local storage</p>}
      {stale != null && stale >= 7 && <p className="cell text-label text-fg-1" role="note">Not backed up in {stale} day{stale === 1 ? '' : 's'}</p>}
      <Cell icon={Download} tone="green" title="Save a copy" subtitle="Leaves out your sync tokens" chevron={false} onPress={doExport} />
      {canEncryptBackup && (
        <Cell icon={ShieldCheck} tone="green" title="Save an encrypted copy" subtitle="Needs your passcode to restore" chevron={false} onPress={doEncryptedExport} />
      )}
      {folder.supported && (folder.folderName ? (
        <>
          <Cell icon={FolderOpen} tone="green" title={`Save to ${folder.folderName} now`} subtitle="A copy is also saved here every week the app is open" chevron={false} onPress={() => void folder.saveNow()} />
          <Cell icon={FolderOpen} tone="peach" title="Stop saving to a folder" subtitle="Files already in the folder stay there" chevron={false} onPress={() => void folder.stop()} />
        </>
      ) : (
        <Cell icon={FolderOpen} tone="green" title="Save a copy to a folder every week" subtitle="Choose a folder once. Each copy is read back and checked" chevron={false} onPress={() => void folder.choose()} />
      ))}
      <Cell icon={FileText} tone="blue" title="Export Markdown" chevron={false} onPress={doMarkdown} />
      <Cell icon={Upload} tone="peach" title="Restore from a copy" subtitle="Replaces this journal with the file" chevron={false} onPress={() => fileRef.current?.click()} />
      <Cell icon={ShieldCheck} tone="teal" title="Export shareable copy" subtitle="No Recovery or Cycle · entry text blanked" chevron={false} onPress={doRedactedExport} />

      <InfoCell title="Spreadsheets (CSV)" subtitle="One file per section" icon={FileText} tone="green">
        <Cells title="Sections">
          {csvExports.map((x) => <Cell key={x.label} icon={Download} tone="green" title={x.label} chevron={false} onPress={x.run} />)}
        </Cells>
        {collectionExports.length > 0 && (
          <Cells title="Collections">
            {collectionExports.map((c) => <Cell key={c.key} title={c.label} chevron={false} onPress={c.run} />)}
          </Cells>
        )}
        <Cells>
          <Cell icon={Upload} tone="peach" title="Import metrics CSV" chevron={false} onPress={() => csvRef.current?.click()} />
        </Cells>
      </InfoCell>
      <InfoCell title="Calendar feeds (.ics)" subtitle="Events, habits, tasks & wins" icon={CalendarBlank} tone="red">
        <Cells>
          {icsExports.map((x) => <Cell key={x.label} icon={CalendarBlank} tone="red" title={x.label} subtitle={x.detail} chevron={false} onPress={x.run} />)}
        </Cells>
      </InfoCell>
      <InfoCell title="Check that my copy works" subtitle="Test a saved file before you need it" icon={ShieldCheck} tone="teal"
        points={['A check shows a file was not cut short or damaged', 'Checking never changes your data']}>
        <Cells>
          <Cell icon={Download} tone="teal" title="Save a copy you can check" chevron={false} onPress={doChecksummed} />
          <Cell icon={Upload} tone="peach" title="Check a saved copy" chevron={false} onPress={() => verifyRef.current?.click()} />
        </Cells>
      </InfoCell>

      {locked && <UnlockBackup name={locked.name} error={lockedErr} onOpen={openLocked} onCancel={cancelLocked} />}

      <input ref={fileRef} type="file" accept="application/json" onChange={onImport} className="hidden" />
      <input ref={csvRef} type="file" accept=".csv,text/csv" onChange={onMetricsCsv} className="hidden" />
      <input ref={verifyRef} type="file" accept=".txt,.json,application/json,text/plain" onChange={onVerifyBackup} className="hidden" />
    </Cells>
  )
}

/** The passcode row for an encrypted file picked for restore. */
function UnlockBackup({ name, error, onOpen, onCancel }: { name: string; error: string; onOpen: (pc: string) => void; onCancel: () => void }) {
  const [pc, setPc] = useState('')
  return (
    <>
      <p className="cell text-label text-fg-1" role="note">{name} is encrypted. Enter the passcode it was saved with.</p>
      <label className="cell">
        <span className="w-[6.5rem] shrink-0 text-body text-fg-1">Passcode</span>
        <input type="password" className="cell-input" value={pc} onChange={(e) => setPc(e.target.value)} placeholder="Backup passcode" />
      </label>
      {error && <p className="cell text-label text-red" role="alert">{error}</p>}
      <button type="button" className="cell cell-action" disabled={!pc} onClick={() => onOpen(pc)}>Open backup</button>
      <button type="button" className="cell" onClick={onCancel}>Cancel</button>
    </>
  )
}
