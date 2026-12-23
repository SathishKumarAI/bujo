import { Check, Info, Upload, X } from '@/components/icons'
import { Icon } from '@/components/Icon'
import { cat, onAccent } from '../../lib/colors'
import { Cell, Cells } from '../ui/cells'
import { InfoCell } from '../ui/infoCell'
import { useHaeImport } from './useHaeImport'

/**
 * SETTINGS › DATA › HEALTH AUTO EXPORT. Pick the JSON file the iPhone app made,
 * see what will change, apply as one undoable step. A file needs no keys, so
 * unlike the networked providers this row has no "not set up" state.
 *
 * OWNS: drawing the three stages. DOES NOT OWN: the import (`useHaeImport.ts`)
 * or the mapping (`lib/import/healthAutoExport.ts`).
 */
export function HealthAutoExportCard() {
  const { stage, pick, takeTheirs, apply, cancel } = useHaeImport()

  if (stage.at === 'reading') return (
    <Cells title="Health Auto Export">
      <div className="cell cell-stack gap-2" aria-live="polite">
        <span className="text-body text-fg-1">Reading…</span>
        <span className="text-label text-fg-2">Nothing is written yet — all on this device</span>
      </div>
    </Cells>
  )

  if (stage.at === 'ready') {
    const { counts, dateRange, conflicts } = stage.plan
    return (
      <Cells title="Health Auto Export" aside={dateRange ? `${dateRange.from} → ${dateRange.to}` : undefined}>
        <Cell title="New values" trail={counts.added.toLocaleString()} />
        <Cell title="Already in your journal" trail={counts.unchanged.toLocaleString()} />
        {counts.updated > 0 && <Cell title="Replaced" trail={counts.updated.toLocaleString()} />}
        {stage.rejected > 0 && <Cell title="Skipped" trail={stage.rejected.toLocaleString()} />}
        {counts.conflicts > 0 && (
          <InfoCell title={`${counts.conflicts.toLocaleString()} kept yours`} subtitle="They disagree with something you typed">
            <Cells>
              {conflicts.slice(0, 20).map((c, i) => (
                <Cell key={`${c.date}-${c.field}-${i}`} title={`${c.date} ${c.field}`} subtitle={`yours ${String(c.mine)} · file ${String(c.theirs)}`} />
              ))}
            </Cells>
            {conflicts.length > 20 && <p className="text-label text-fg-2">…and {(conflicts.length - 20).toLocaleString()} more</p>}
            <Cells>
              <button type="button" className="cell cell-action" onClick={takeTheirs}>Use the file’s values instead</button>
            </Cells>
          </InfoCell>
        )}
        <InfoCell title="What was found" points={stage.lines} />
        <Cell icon={Check} tone="green" chevron={false} onPress={apply}
          title={`Import ${(counts.added + counts.updated).toLocaleString()}${stage.rejected > 0 ? ` · skip ${stage.rejected.toLocaleString()}` : ''}`}
          subtitle="Asks first · one undo step" />
        <Cell icon={X} tone="overlay1" title="Cancel" chevron={false} onPress={cancel} />
      </Cells>
    )
  }

  return (
    <Cells title="Health Auto Export" aside="read on this device">
      <label className="cell cursor-pointer">
        <span className="cell-tile" style={{ background: cat('green'), color: onAccent(cat('green')) }}><Icon as={Upload} size="sm" /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-body font-medium text-fg-1">Choose a JSON file</span>
          <span className="block text-label text-fg-2">iPhone app Health Auto Export › Export › JSON</span>
        </span>
        <input type="file" accept=".json,application/json" className="sr-only"
          onChange={(e) => { pick(e.target.files?.[0]); e.target.value = '' }} />
      </label>
      <InfoCell title="What gets read" icon={Info} points={[
        'The file is never uploaded: it is read on this device',
        'Fills: steps, active energy, resting heart rate, sleep, weight, body fat, basal temperature, food totals, workouts',
        'Turn Summarize Data on for sleep and daily totals',
        'Not kept, because the journal has no field for it: heart-rate samples, HRV, blood pressure, symptoms, routes',
        'A value you typed is never replaced; the preview counts it as "kept yours"',
        'Importing the same file again changes nothing',
      ]} />
    </Cells>
  )
}
