import { useJournal } from '../../store'
import { prettyDay, todayISO } from '../../lib/date'
import { Button } from '../ui/button'
import type { Habit } from '../../lib/types'

/**
 * Where an entry elsewhere fills this habit, and the switch to turn it off.
 * Owns the three saved fields `link`, `linkOff`, `linkFrom`; the reading of them
 * is `lib/habitLink.ts`. Choosing a link counts from today. Earlier days change
 * only when the person presses the button below, never by themselves.
 */
export function HabitLinkSetting({ habit, set }: { habit: Habit; set: (p: Partial<Habit>) => void }) {
  const { data } = useJournal()
  if (habit.avoid || (habit.type ?? 'check') !== 'check') return null
  const rules = (data.challenges ?? []).filter((c) => !c.archived).flatMap((c) => c.rules.map((r, i) => ({ key: `challenge:${c.id}:${i}`, label: `${c.name}: ${r}` })))
  const tasks = data.recurrences.filter((r) => r.type === 'task' && r.freq === 'daily')
  const today = todayISO()
  const pastLeft = !!habit.link && !habit.linkOff && !!habit.linkFrom && habit.linkFrom > habit.startedOn
  return (
    <div className="space-y-2 rounded-card bg-ink-2 px-3 py-2 text-body text-fg-1">
      <label className="flex items-center justify-between gap-2">
        <span>Fill from</span>
        <select
          value={habit.link ?? ''}
          onChange={(e) => set(e.target.value ? { link: e.target.value, linkOff: undefined, linkFrom: today } : { link: undefined, linkOff: undefined, linkFrom: undefined })}
          className="min-w-0 rounded-control border border-line-strong bg-ink-0 px-2 py-2 text-body text-fg-1"
        >
          <option value="">Nothing</option>
          <option value="exercise">Any logged workout</option>
          <option value="reading">A page update in Reading</option>
          {tasks.map((t) => <option key={t.id} value={`recurrence:${t.id}`}>Daily task: {t.text}</option>)}
          {rules.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}
        </select>
      </label>
      {habit.link && (
        <label className="flex items-center justify-between gap-2">
          <span>Link on <span className="text-fg-2">(off: this habit changes only when you tap it)</span></span>
          <input type="checkbox" checked={!habit.linkOff} onChange={(e) => set({ linkOff: e.target.checked ? undefined : true })} className="accent-sec-text" aria-label="Link on" />
        </label>
      )}
      {pastLeft && (
        <div className="flex items-center justify-between gap-2">
          <span className="text-fg-2">Counts from {prettyDay(habit.linkFrom!)}. Earlier days are unchanged.</span>
          <Button variant="secondary" size="sm" onClick={() => set({ linkFrom: undefined })}>Apply to past days</Button>
        </div>
      )}
    </div>
  )
}
