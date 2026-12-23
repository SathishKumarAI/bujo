import { useRef, useState } from 'react'
import { useJournal } from '../../store'
import { useConfirm } from '../ConfirmDialog'
import { notify } from '../../lib/notify'
import { todayISO } from '../../lib/date'
import { readHaeFile } from '../../lib/import/healthAutoExport'
import { ofArray, plan, type ImportPlan } from '../../lib/ingest/plan'
import { validateRecords } from '../../lib/ingest/validate'
import { downloadBackup } from './download'

export type HaeStage =
  | { at: 'idle' }
  | { at: 'reading' }
  | { at: 'ready'; lines: string[]; plan: ImportPlan; rejected: number }

/**
 * THE HEALTH AUTO EXPORT FILE IMPORT. Same shape as `useHealthImport` (Apple):
 * read, plan, confirm, ONE `replaceAll`. Nothing is written until `apply`.
 *
 * OWNS: the stage machine. DOES NOT OWN: parsing (`lib/import/healthAutoExport`),
 * merge rules (`lib/ingest`), markup (`HealthAutoExportCard.tsx`).
 * Separate from the Apple hook because that one streams a zip and carries a
 * body-temperature option; this one reads one small JSON string.
 */
export function useHaeImport() {
  const confirm = useConfirm()
  const { data, replaceAll, undo, setSettings } = useJournal()
  const [stage, setStage] = useState<HaeStage>({ at: 'idle' })
  const lastFile = useRef<File | null>(null)
  const s = data.settings

  async function build(file: File, takeTheirs: boolean) {
    setStage({ at: 'reading' })
    try {
      const read = await readHaeFile(file)
      const { records, rejected } = validateRecords(read.records)
      if (records.length === 0) {
        notify.error('Nothing in that file could be imported', 'None of its data maps to anything this app tracks.')
        setStage({ at: 'idle' })
        return
      }
      const p = await plan(ofArray(records), data, {
        source: 'health-auto-export',
        takeTheirs,
        weightUnit: s.weightUnit === 'lb' ? 'lb' : 'kg',
        tempUnit: s.tempUnit === 'C' ? 'C' : 'F',
      })
      setStage({ at: 'ready', lines: read.lines, plan: p, rejected: rejected.length })
    } catch (e) {
      notify.error('Could not read that file', e instanceof Error ? e.message : String(e))
      setStage({ at: 'idle' })
    }
  }

  function pick(file: File | undefined) {
    if (!file) return
    lastFile.current = file
    void build(file, false)
  }

  const takeTheirs = () => { if (lastFile.current) void build(lastFile.current, true) }

  async function apply() {
    if (stage.at !== 'ready') return
    const { counts } = stage.plan
    const changing = counts.added + counts.updated
    const ok = await confirm({
      title: `Import ${changing.toLocaleString()} value${changing === 1 ? '' : 's'} from Health Auto Export?`,
      description: counts.updated > 0
        ? `${counts.updated.toLocaleString()} will replace something already in your journal. You can undo this, but a backup is the safer answer.`
        : 'Nothing already in your journal will be replaced. You can undo this.',
      confirmLabel: 'Import',
      destructive: counts.updated > 0,
      onBackup: async () => { await downloadBackup(data); setSettings({ lastBackup: todayISO() }) },
    })
    if (!ok) return
    replaceAll(stage.plan.next, { stamp: true })
    setStage({ at: 'idle' })
    notify.undo(`Imported ${changing.toLocaleString()} value${changing === 1 ? '' : 's'} from Health Auto Export`, undo)
  }

  return { stage, pick, takeTheirs, apply, cancel: () => setStage({ at: 'idle' }) }
}
