import { useJournal } from '../../store'
import { Cell, Cells, ToggleCell } from '../ui/cells'
import { dailyReminderToICS } from '../../lib/ics'
import { clockTime, todayISO } from '../../lib/date'
import { download } from './download'
import { Seg } from '../ui/seg'
import type { Gender } from '../../lib/types'

/**
 * SETTINGS › ACCOUNT ON A PHONE — "About you" and "Units & week" as iOS
 * grouped rows.
 *
 * OWNS: the phone drawing of those two cards. Every write is the same
 * `setSettings` call the desktop card makes; `setGender` is handed in so the
 * auto-surface rule (female → cycle tracker, male → recovery) lives once, in
 * `AccountTab`.
 * DOES NOT OWN: the account and local-name cards (forms, drawn as they are) or
 * the desktop (`AccountTab.tsx`, untouched).
 *
 * A setting added to either desktop card goes here too — this is a second
 * drawing of the same fields.
 */
export function AboutYouCells({ setGender }: { setGender: (g: Gender) => void }) {
  const { data, setSettings } = useJournal()
  const s = data.settings
  return (
    <Cells title="What to track">
      {/* A value row: the native select draws the iOS wheel, its current value
          sits right-aligned where iOS puts it. The row is the label. */}
      <label className="cell">
        <span className="flex-1 text-body text-fg-1">Gender</span>
        <select className="cell-select" value={s.gender} onChange={(e) => setGender(e.target.value as Gender)}>
          <option value="prefer-not">Prefer not to say</option>
          <option value="female">Female</option>
          <option value="male">Male</option>
          <option value="nonbinary">Non-binary</option>
        </select>
      </label>
      <ToggleCell title="Cycle and fertility" on={s.cycleTrackerEnabled} onChange={(v) => setSettings({ cycleTrackerEnabled: v })} />
      <ToggleCell title="Abstinence journal" on={s.nofapEnabled} onChange={(v) => setSettings({ nofapEnabled: v })} />
      {s.nofapEnabled && (
        <ToggleCell
          title="Private labels on Recovery"
          subtitle="Exports keep the real names"
          on={s.discreetRecovery === true}
          onChange={(v) => setSettings({ discreetRecovery: v })}
        />
      )}
      {/* The banner checks the clock from inside the page (`ReminderBanner`),
          so it says so; the calendar row is the reminder that arrives with
          Cadence closed. The time feeds both, so it shows with the switch off. */}
      <ToggleCell title="Daily journal reminder" subtitle="Works while Cadence is open" on={s.reminderEnabled} onChange={(v) => setSettings({ reminderEnabled: v })} />
      <label className="cell">
        <span className="flex-1 text-body text-fg-1">Remind me at</span>
        <input type="time" className="cell-select" value={s.reminderTime} onChange={(e) => setSettings({ reminderTime: e.target.value })} />
      </label>
      <Cell
        title="Add a daily reminder to my calendar"
        subtitle={`Every day at ${clockTime(s.reminderTime || '21:00')}, also when Cadence is closed`}
        chevron={false}
        // Opens Finish the day (#688), the same place the in-app reminder goes.
        onPress={() => download('cadence-daily-reminder.ics', dailyReminderToICS(s.reminderTime, todayISO(), new URL('./?view=today&finish=1', location.href).href), 'text/calendar')}
      />
    </Cells>
  )
}

export function UnitsCells() {
  const { data, setSettings } = useJournal()
  const s = data.settings
  // Every unit arrives chosen, so no `allowNone`: tapping the lit option to
  // confirm it must not clear it. `v != null` and not `v &&` — Sunday is 0.
  return (
    // Full words (round two: "Pounds, not lb"), and the hand that holds the
    // phone joins them, so the tab has one Units group rather than two.
    <Cells title="Units">
      <SegRow label="Weight" value={s.weightUnit} onChange={(v) => setSettings({ weightUnit: v })} options={[{ value: 'lb', label: 'Pounds' }, { value: 'kg', label: 'Kilograms' }]} />
      <SegRow label="Distance" value={s.distanceUnit} onChange={(v) => setSettings({ distanceUnit: v })} options={[{ value: 'mi', label: 'Miles' }, { value: 'km', label: 'Kilometers' }]} />
      <SegRow label="Temperature" value={s.tempUnit} onChange={(v) => setSettings({ tempUnit: v })} options={[{ value: 'F', label: '°F' }, { value: 'C', label: '°C' }]} />
      <SegRow label="Week starts" value={s.weekStart ?? 0} onChange={(v) => setSettings({ weekStart: v })} options={[{ value: 0, label: 'Sunday' }, { value: 1, label: 'Monday' }]} />
      <SegRow label="Hand" value={s.hand ?? 'right'} onChange={(v) => setSettings({ hand: v })} options={[{ value: 'right', label: 'Right' }, { value: 'left', label: 'Left' }]} />
    </Cells>
  )
}

/** Workouts: the rest after a set of exactly 11 reps (owner, 2026-12-22).
 *  12 or more stays 30 seconds, 8 to 10 two minutes, under 8 three. */
export function WorkoutCells() {
  const { data, setSettings } = useJournal()
  return (
    <Cells title="Workouts">
      <label className="cell">
        <span className="flex-1 text-body text-fg-1">Rest after 11 reps</span>
        <select className="cell-select" value={data.settings.restAfter11 ?? 120}
          onChange={(e) => setSettings({ restAfter11: Number(e.target.value) as 30 | 60 | 120 | 180 })}>
          <option value={30}>30 seconds</option>
          <option value={60}>1 minute</option>
          <option value={120}>2 minutes</option>
          <option value={180}>3 minutes</option>
        </select>
      </label>
    </Cells>
  )
}

/** A label on the left, a short one-tap choice at the right edge. */
export function SegRow<T extends string | number>({ label, value, onChange, options }: {
  label: string
  value: T
  onChange: (v: T) => void
  options: readonly { value: T; label: string }[]
}) {
  return (
    <div className="cell">
      <span className="flex-1 text-body text-fg-1">{label}</span>
      <Seg label={label} value={value} onChange={(v) => { if (v != null) onChange(v) }} options={options} className="cell-seg" />
    </div>
  )
}
