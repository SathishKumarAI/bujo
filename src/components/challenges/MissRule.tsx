import { Segmented } from '../ui'
import { Seg } from '../ui/seg'
import { useDevice } from '../shell/device'
import { MISS_RULES, MISS_RULE_HINT } from '../../lib/challenges'

/**
 * "When I miss a day" · the one setting that decides a challenge's count.
 *
 * OWNS: drawing the two answers and the one-line hint.
 * DOES NOT OWN: what each answer counts (`daysCounted` in `lib/challenges.ts`).
 *
 * The answer is `Challenge.strict`, which every challenge already stores, so
 * the setting needs no new field. Used by the new-challenge form and by the
 * running challenge's settings, on a desktop and in the phone's sheet.
 */
export function MissRule({ strict, onChange }: { strict: boolean; onChange: (strict: boolean) => void }) {
  const phone = useDevice() === 'mobile'
  // A phone's 390px row holds the short words; the full answer is the name.
  const options = MISS_RULES.map((r) => ({ value: r.strict ? 'restart' : 'keep', label: phone ? r.short : r.label, name: r.label }))
  const value = strict ? 'restart' : 'keep'
  const pick = (v: string | null) => { if (v) onChange(v === 'restart') }
  return (
    <fieldset>
      <legend className="text-body font-semibold text-fg-1">When I miss a day</legend>
      <div className="mt-2">
        {phone
          ? <Seg label="When I miss a day" value={value} onChange={pick} options={options} />
          : <Segmented value={value} onChange={pick} options={options} />}
      </div>
      <p className="mt-1 text-label text-fg-2">{MISS_RULE_HINT}</p>
    </fieldset>
  )
}
