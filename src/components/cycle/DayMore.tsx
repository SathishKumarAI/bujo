import { CommitField } from '../CommitField'
import type { CyclePoint } from '../../lib/types'
import { moreTags, type Track } from '../../lib/cycleDay'
import { DRIVE_WORDS, SCALE_FIELDS } from './dayFields'
import { Answers } from './Answers'

/**
 * "ADD MORE ABOUT THIS DAY", closed by default under the day's questions.
 *
 * Owns: mucus (Getting pregnant only), sex, the other signs, the remaining
 * symptoms, mood words and cravings, mood, energy and drive, the note, and
 * Clear this day. Does not own: what each answer stores (`lib/cycleDay.ts`).
 *
 * Every field the old "Mood, mucus, LH & more" fold held has a place here or
 * above it, so no existing entry is lost. A hidden question keeps its answer:
 * the day's summary under the calendar still says it in words.
 */
export function DayMore({ entry, track, onPatch, onClear }: {
  entry: CyclePoint | undefined
  track: Track
  onPatch: (patch: Partial<CyclePoint>) => void
  onClear?: () => void
}) {
  const flags = entry?.flags ?? []
  const toggleFlag = (f: string) => onPatch({ flags: flags.includes(f) ? flags.filter((x) => x !== f) : [...flags, f] })
  const signs = [{ id: 'pms', label: 'Premenstrual symptoms' }, ...(track === 'fertility' ? [{ id: 'ovulation', label: 'Signs of ovulation' }] : [])]

  return (
    <div className="space-y-6">
      {track === 'fertility' && (
        <Answers
          legend="Cervical mucus"
          meaning="fertile"
          options={[
            { id: 'dry', label: 'Dry' }, { id: 'sticky', label: 'Sticky' }, { id: 'creamy', label: 'Creamy' },
            { id: 'watery', label: 'Watery' }, { id: 'egg-white', label: 'Clear and stretchy' },
          ]}
          isOn={(id) => entry?.mucus === id}
          onPress={(id) => onPatch({ mucus: entry?.mucus === id ? undefined : id as CyclePoint['mucus'] })}
        />
      )}

      <Answers
        legend="Sex"
        options={[{ id: 'none', label: 'None' }, { id: 'protected', label: 'Protected' }, { id: 'unprotected', label: 'Unprotected' }]}
        isOn={(id) => entry?.intimacy === id}
        onPress={(id) => onPatch({ intimacy: entry?.intimacy === id ? undefined : id as CyclePoint['intimacy'] })}
      />

      <Answers legend="Other signs" meaning="felt" options={signs} isOn={(id) => flags.includes(id)} onPress={toggleFlag} />

      {moreTags(track, entry).map((t) => {
        const cur = entry?.[t.key] ?? []
        return (
          <Answers
            key={t.key}
            legend={t.label}
            meaning="felt"
            options={t.options.map((o) => ({ id: o, label: o.charAt(0).toUpperCase() + o.slice(1) }))}
            isOn={(id) => cur.includes(id)}
            onPress={(id) => {
              const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]
              onPatch({ [t.key]: next.length ? next : undefined })
            }}
          />
        )
      })}

      {[...SCALE_FIELDS.map((f) => ({ key: f.key, label: f.label, words: f.words })), { key: 'drive' as const, label: 'Drive', words: DRIVE_WORDS }].map((f) => (
        <Answers
          key={f.key}
          legend={`${f.label}, 1 to 5`}
          meaning="felt"
          options={f.words.map((w, i) => ({ id: String(i + 1), label: `${i + 1} ${w}` }))}
          isOn={(id) => entry?.[f.key] === Number(id)}
          onPress={(id) => onPatch({ [f.key]: entry?.[f.key] === Number(id) ? undefined : Number(id) })}
        />
      ))}

      <div>
        <label htmlFor="cycle-note" className="mb-2 block text-body font-bold text-fg-1">Note</label>
        <CommitField
          key={entry?.date ?? 'none'}
          id="cycle-note"
          rows={3}
          value={entry?.note ?? ''}
          onCommit={(v) => onPatch({ note: v.trim() || undefined })}
          placeholder=""
          label="Note for this day"
          className="w-full"
        />
      </div>

      {onClear && entry && (
        <button type="button" onClick={onClear}
          className="inline-flex min-h-11 items-center text-body text-fg-2 underline underline-offset-4 hover:text-fg-1">
          Clear this day
        </button>
      )}
    </div>
  )
}
