import { Check, Drop, ForkKnife, X } from '@/components/icons'
import { Icon } from '@/components/Icon'
import { useEffect, useState } from 'react'
import { useJournal } from '../store'
import { Card } from './ui'
import { Stepper } from './fields/Stepper'
import { toISODay, todayISO } from '../lib/date'
import { DEFAULT_FAST_TARGET, elapsedHours, fastHours, fmtDuration, fastingStreak, recentFasts } from '../lib/fasting'
import { Button } from './ui/button'

const timeOf = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
const dayLabel = (iso: string) => new Date(iso).toLocaleDateString([], { month: 'short', day: 'numeric' })

/**
 * FASTING · start a fast, watch the time left, end it, say what broke it.
 *
 * Owns: the fast timer, the target, the recent fasts and `metrics.fastBreak`
 * for the day it is given. Redesign brief, Today: before a fast it is one
 * line (the target and Start fast); while fasting, the time left and End
 * fast; "what broke your fast" is asked only once a fast has ended that day.
 * The target and the recent list sit behind links that open in place, so
 * neither is lost and neither shows by default.
 */
export function FastingCard({ date = todayISO() }: {
  /** The day whose `fastBreak` this card edits. Defaults to today, but Today
   *  can be walked backwards — without this, editing Monday's page wrote
   *  TUESDAY's record, silently, because the control moved here from a card
   *  that had always been handed the cursor's date. The fast timer itself is
   *  genuinely live-only and still reads `todayISO()`. */
  date?: string
} = {}) {
  const { data, startFast, endFast, removeFast, setSettings, setMetric } = useJournal()
  const target = data.settings.fastTargetHours ?? DEFAULT_FAST_TARGET
  const active = data.settings.fastActiveStart
  const fasts = data.fasts ?? []
  const [more, setMore] = useState<null | 'target' | 'recent'>(null)

  // Tick while a fast is running so the time left stays live.
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!active) return
    const t = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(t)
  }, [active])

  const elapsed = active ? elapsedHours(active, now) : 0
  const pct = Math.min(100, (elapsed / target) * 100)
  const hitNow = elapsed + 1e-9 >= target
  const streak = fastingStreak(fasts, target, todayISO())
  const recent = recentFasts(fasts, 5)
  const metric = data.metrics.find((m) => m.date === date)
  const endedToday = fasts.some((f) => toISODay(new Date(f.end)) === date)

  return (
    <Card
      title="Fasting"
      hideInfo
      right={<span className="text-body tabular-nums text-fg-2">{target} hours{streak > 0 ? `, ${streak}-day streak` : ''}</span>}
    >
      {active ? (
        <div>
          <p className="text-body text-fg-1">
            {hitNow
              ? <span className="inline-flex items-center gap-1 font-semibold"><Icon as={Check} size="sm" /> Target met, {fmtDuration(elapsed)} so far</span>
              : <><span className="text-title font-semibold tabular-nums">{fmtDuration(target - elapsed)}</span> left</>}
          </p>
          <div className="mt-2 h-2.5 overflow-hidden rounded-pill bg-ink-2" aria-hidden>
            <div className="h-full rounded-pill bg-sec-fill transition-all" style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-2 text-body text-fg-2">Started {timeOf(active)}</p>
          <Button size="lg" onClick={endFast} className="mt-3 w-full">End fast</Button>
        </div>
      ) : (
        <Button size="lg" onClick={startFast} className="w-full">Start fast</Button>
      )}

      {/* Asked only once a fast has ended on this day, or already answered. */}
      {!active && (endedToday || metric?.fastBreak) && (
        <fieldset className="mt-4 border-t border-line pt-3">
          <legend className="sr-only">What broke your fast</legend>
          <p className="mb-2 text-body text-fg-1" aria-hidden>What broke your fast</p>
          <div className="flex gap-2">
            {([['food', ForkKnife, 'Food'], ['drink', Drop, 'Drink']] as const).map(([kind, glyph, label]) => (
              <Button
                key={kind}
                variant="ghost"
                aria-pressed={metric?.fastBreak === kind}
                onClick={() => setMetric(date, { fastBreak: metric?.fastBreak === kind ? undefined : kind })}
                className={`inline-flex min-h-11 items-center gap-1.5 ${metric?.fastBreak === kind ? 'bg-sec-soft font-semibold text-sec-text' : ''}`}
              >
                <Icon as={glyph} size="sm" /> {label}
              </Button>
            ))}
          </div>
        </fieldset>
      )}

      <div className="mt-3 flex flex-wrap gap-x-5">
        {(['target', 'recent'] as const).filter((k) => k === 'target' || recent.length > 0).map((k) => (
          <button
            key={k}
            type="button"
            aria-expanded={more === k}
            onClick={() => setMore((m) => (m === k ? null : k))}
            className="min-h-11 text-body font-semibold text-sec-text hover:underline"
          >
            {k === 'target' ? 'Change target' : 'Recent fasts'}
          </button>
        ))}
      </div>

      {more === 'target' && (
        <div className="collapse-in flex items-center justify-between gap-3">
          <span className="text-body text-fg-1">Target hours</span>
          <Stepper aria-label="Target hours" value={target} onChange={(v) => setSettings({ fastTargetHours: v ?? DEFAULT_FAST_TARGET })} min={8} max={23} step={1} suffix="h" />
        </div>
      )}

      {more === 'recent' && (
        <ul className="collapse-in space-y-1">
          {recent.map((f) => {
            const h = fastHours(f)
            const hit = h >= target
            return (
              <li key={f.id} className="flex items-center gap-2 text-body">
                <span className="w-16 shrink-0 text-fg-2">{dayLabel(f.end)}</span>
                <span className="w-20 shrink-0 tabular-nums text-fg-1">{fmtDuration(h)}</span>
                <span className="shrink-0 text-fg-2">{hit ? 'Target met' : 'Short'}</span>
                <span className="flex-1 truncate text-fg-2">{timeOf(f.start)} to {timeOf(f.end)}</span>
                <button onClick={() => removeFast(f.id)} aria-label={`Delete the fast that ended ${dayLabel(f.end)}`} className="grid size-11 shrink-0 place-items-center text-fg-2 hover:text-danger-text">
                  <Icon as={X} size="sm" />
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}
