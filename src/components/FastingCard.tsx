import { Check } from '@/components/icons'
import { Icon } from '@/components/Icon'
import { useEffect, useState } from 'react'
import { useJournal } from '../store'
import { Card } from './ui'
import { Stepper } from './fields/Stepper'
import { toISODay, todayISO } from '../lib/date'
import { DEFAULT_FAST_TARGET, elapsedHours, fastHours, fmtDuration, fastingStreak, recentFasts } from '../lib/fasting'
import { Button } from './ui/button'
import { Seg } from './ui/seg'
import { useDevice } from './shell/device'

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
 *
 * On a phone (Today's Notes tab, one screen at 390x844) Start fast shares
 * its row with the links, and the question sits beside its two answers.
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
  const phone = useDevice() === 'mobile'
  const links = (
    <>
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
    </>
  )
  // One row on a phone when no fast runs: Start fast, then the links.
  const startRow = !active && phone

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
      ) : startRow ? (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <Button size="lg" onClick={startFast} className="flex-1">Start fast</Button>
          {links}
        </div>
      ) : (
        <Button size="lg" onClick={startFast} className="w-full">Start fast</Button>
      )}

      {/* Asked only once a fast has ended on this day, or already answered. */}
      {!active && (endedToday || metric?.fastBreak) && (
        <div className={phone ? 'mt-3 flex items-center gap-3 border-t border-line pt-3' : 'mt-4 border-t border-line pt-3'}>
          {/* A two-way segmented choice at 44px (`ui/seg`). `allowNone`: this
              answer starts empty each day, so tapping the chosen one again to
              clear it cannot drop a carried-over value (CLAUDE.md). On a
              phone the question wraps beside the answers, never over them. */}
          <p aria-hidden className={phone ? 'min-w-0 flex-1 text-body text-fg-1' : 'mb-2 text-body text-fg-1'}>What broke your fast</p>
          <Seg
            label="What broke your fast"
            allowNone
            value={metric?.fastBreak ?? null}
            onChange={(kind) => setMetric(date, { fastBreak: kind ?? undefined })}
            options={[{ value: 'food', label: 'Food' }, { value: 'drink', label: 'Drink' }]}
            className={phone ? 'flex-1' : undefined}
          />
        </div>
      )}

      {!startRow && <div className="mt-3 flex flex-wrap gap-x-5">{links}</div>}

      {more === 'target' && (
        <div className={`collapse-in flex items-center justify-between gap-3 ${startRow ? 'mt-3' : ''}`}>
          <label htmlFor="fast-target-hours" className="text-body text-fg-1">Target hours</label>
          <Stepper id="fast-target-hours" aria-label="Target hours" value={target} onChange={(v) => setSettings({ fastTargetHours: v ?? DEFAULT_FAST_TARGET })} min={8} max={23} step={1} suffix="h" />
        </div>
      )}

      {more === 'recent' && (
        <ul className={`collapse-in space-y-1 ${startRow ? 'mt-3' : ''}`}>
          {recent.map((f) => {
            const h = fastHours(f)
            const hit = h >= target
            return (
              <li key={f.id} className="flex items-center gap-3 text-body">
                <span className="min-w-0 flex-1">
                  <span className="block text-fg-1"><span className="tabular-nums">{dayLabel(f.end)}, {fmtDuration(h)}</span>, {hit ? 'target met' : 'short of target'}</span>
                  <span className="block text-fg-2">{timeOf(f.start)} to {timeOf(f.end)}</span>
                </span>
                {/* A word, not a ×; the store raises Undo (`removeWithUndo`). */}
                <Button variant="danger" size="lg" onClick={() => removeFast(f.id)} aria-label={`Delete the fast that ended ${dayLabel(f.end)}`}>
                  Delete
                </Button>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}
