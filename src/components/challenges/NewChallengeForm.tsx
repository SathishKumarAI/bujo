import { useState } from 'react'
import { CaretDown, PlayCircle } from '@/components/icons'
import { Icon } from '@/components/Icon'
import { Input, Segmented } from '../ui'
import { Button } from '../ui/button'
import { Switch } from '../ui/switch'
import { useDevice } from '../shell/device'
import { todayISO } from '../../lib/date'
import { notify } from '../../lib/notify'
import { CHALLENGE_PRESETS } from '../../lib/challenges'
import type { Challenge } from '../../lib/types'

/** Start a challenge: a preset, then name, days, start, rules and strict. Desktop and phone (`views/Challenges.tsx`). */
export function NewChallengeForm({ onCreate }: { onCreate: (c: Omit<Challenge, 'id'>) => void }) {
  const [presetName, setPresetName] = useState(CHALLENGE_PRESETS[0].name)
  const preset = CHALLENGE_PRESETS.find((p) => p.name === presetName)!
  const [name, setName] = useState(preset.name)
  const [duration, setDuration] = useState(String(preset.durationDays))
  const [strict, setStrict] = useState(preset.strict)
  const [rules, setRules] = useState(preset.rules.join('\n'))
  const [startDate, setStartDate] = useState(todayISO())
  const phone = useDevice() === 'mobile'

  function choosePreset(pn: string) {
    const p = CHALLENGE_PRESETS.find((x) => x.name === pn)!
    setPresetName(pn)
    setName(p.name === 'Custom' ? '' : p.name)
    setDuration(String(p.durationDays))
    setStrict(p.strict)
    setRules(p.rules.join('\n'))
  }

  function submit() {
    const ruleList = rules.split('\n').map((r) => r.trim()).filter(Boolean)
    if (!name.trim() || ruleList.length === 0 || !Number(duration)) {
      notify.info('A challenge needs three things', 'A name, a number of days, and at least one rule.')
      return
    }
    onCreate({ name: name.trim(), durationDays: Number(duration), startDate, rules: ruleList, strict })
  }

  return (
    <div className="space-y-3">
      <div>
        <p className="mb-1.5 text-label text-fg-2">Preset</p>
        {/* Five presets are 430px of segments — off the edge of a phone
            sheet, so there they are the phone's picker: a native select. */}
        {phone ? (
          <label className="select-pill">
            <span className="sr-only">Preset</span>
            <select value={presetName} onChange={(e) => choosePreset(e.target.value)}>
              {CHALLENGE_PRESETS.map((p) => <option key={p.name} value={p.name}>{p.name}</option>)}
            </select>
            <Icon as={CaretDown} size="sm" className="pointer-events-none text-fg-2" />
          </label>
        ) : <Segmented
          value={presetName}
          onChange={choosePreset}
          options={CHALLENGE_PRESETS.map((p) => ({ value: p.name, label: p.name }))}
        />}
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="block text-body text-fg-1">Name<Input value={name} onChange={(e) => setName(e.target.value)} placeholder="My challenge" className="mt-1" /></label>
        <label className="block text-body text-fg-1">Days<Input type="number" value={duration} onChange={(e) => setDuration(e.target.value)} className="mt-1" /></label>
        <label className="block text-body text-fg-1">Start<Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="mt-1" /></label>
      </div>
      <label className="block text-body text-fg-1">
        Daily rules (one per line)
        <textarea
          value={rules}
          onChange={(e) => setRules(e.target.value)}
          rows={4}
          placeholder={'Two 45-min workouts\nDrink water\nRead 10 pages'}
          className="mt-1 w-full rounded-control border border-ctl-ring bg-ink-2 px-3 py-2 text-body text-fg-1 placeholder:text-fg-2 focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none"
        />
      </label>
      <label className="flex cursor-pointer items-center justify-between text-body text-fg-1">
        <span>Strict · missing a day resets to day 1 (the 75 Hard rule)</span>
        <Switch checked={strict} onCheckedChange={setStrict} />
      </label>
      <Button variant="primary" size="lg" onClick={submit} className="w-full"><Icon as={PlayCircle} size="md" /> Start challenge</Button>
    </div>
  )
}
