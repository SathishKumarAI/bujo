import { Smiley } from '@/components/icons'
import { useEffect, useState } from 'react'
import { useJournal } from '../../store'
import { Card, Input } from '../../components/ui'
import { Button } from '../../components/ui/button'
import { Stepper } from '../../components/fields/Stepper'
import { ChipPick } from '../../components/ui/quickpick'
import { MOOD_REASONS, MOOD_REASON_LABEL } from '../../lib/moodPatterns'
import type { MoodReason } from '../../lib/types'

type Scale = 'mood' | 'stress' | 'energy'
const SCALES: { key: Scale; label: string; low: string; high: string }[] = [
  { key: 'mood', label: 'Mood', low: 'Low', high: 'Great' },
  { key: 'stress', label: 'Stress', low: 'Calm', high: 'High' },
  { key: 'energy', label: 'Energy', low: 'Drained', high: 'Energized' },
]

/**
 * HOW ARE YOU? · three sliders, one Save, then the optional questions.
 *
 * Owns: mood, stress and energy (0 to 10), hours slept, and what shaped the
 * day, all on `metrics` for the cursor's day. Does NOT own what broke a fast
 * (`FastingCard`).
 *
 * Redesign brief, Today. A slider cannot draw "not answered", which is why
 * this was eleven dots; the answer here is words: each scale reads "Not set"
 * until it is touched, and Save writes ONLY the scales that were touched.
 * Tapping the thumb where it already sits counts as touching it
 * (`onPointerUp`), or a 5 could never be chosen first.
 *
 * Sleep is one stepper behind "Add sleep", starting from your last night on
 * record. "What shaped today" is asked after the first save.
 *
 * Reset per day by `key={date}` at the call site, not an effect.
 */
export function CheckInCard({ date }: { date: string }) {
  const { data, setMetric } = useJournal()
  const metric = data.metrics.find((m) => m.date === date)
  const [draft, setDraft] = useState<Partial<Record<Scale, number>>>({})
  const [saved, setSaved] = useState(false)
  const [sleepOpen, setSleepOpen] = useState(false)
  const [reasonsOpen, setReasonsOpen] = useState(false)
  useEffect(() => {
    if (!saved) return
    const t = setTimeout(() => setSaved(false), 2000)
    return () => clearTimeout(t)
  }, [saved])

  const valueOf = (k: Scale) => draft[k] ?? metric?.[k]
  const touched = Object.keys(draft).length > 0
  const answered = SCALES.some((s) => metric?.[s.key] != null)
  const usualSleep = [...data.metrics].reverse().find((m) => m.date < date && m.sleep != null)?.sleep ?? 7
  const showSleep = sleepOpen || metric?.sleep != null

  const reasons = metric?.moodReasons ?? []
  const toggleReason = (r: MoodReason) => {
    const next = reasons.includes(r) ? reasons.filter((x) => x !== r) : [...reasons, r]
    // `undefined`, not `[]`: an empty array reads as "answered with nothing".
    setMetric(date, { moodReasons: next.length ? next : undefined })
  }
  const reasonSummary = [...reasons.map((r) => MOOD_REASON_LABEL[r]), ...(metric?.moodReasonNote ? [metric.moodReasonNote] : [])].join(', ')

  const save = () => {
    setMetric(date, draft)
    setDraft({})
    setSaved(true)
  }

  return (
    <div id="today-checkin">
      <Card icon={Smiley} title="How are you?" hideInfo>
        {/* Tight on purpose: the Day tab is one screen at 1707x826 (2026-12-22),
            and this is its taller column; on a phone it is the Check-in tab,
            one screen at 390x844 with `gap-2`. The 44px slider box stays. */}
        <div className="flex flex-col gap-2 sm:gap-3">
          {SCALES.map(({ key, label, low, high }) => {
            const v = valueOf(key)
            const set = (n: number) => setDraft((d) => ({ ...d, [key]: n }))
            return (
              <div key={key}>
                <div className="flex items-baseline justify-between gap-3">
                  <label htmlFor={`checkin-${key}`} className="text-body font-semibold text-fg-1">{label}</label>
                  <span className="text-body tabular-nums text-fg-2">{v == null ? 'Not set' : `${v} of 10`}</span>
                </div>
                <input
                  id={`checkin-${key}`}
                  type="range"
                  min={0}
                  max={10}
                  step={1}
                  value={v ?? 5}
                  aria-valuetext={v == null ? 'Not set' : `${v} of 10`}
                  onChange={(e) => set(Number(e.target.value))}
                  onPointerUp={(e) => { if (v == null) set(Number(e.currentTarget.value)) }}
                  className={`h-11 w-full cursor-pointer accent-sec-fill`}
                />
                <div className="-mt-1 flex justify-between text-label text-fg-2" aria-hidden>
                  <span>{low}</span><span>{high}</span>
                </div>
              </div>
            )
          })}

          <Button size="lg" disabled={!touched && !saved} onClick={save} className="w-full">
            {saved ? 'Saved' : 'Save check-in'}
          </Button>

          {showSleep ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label htmlFor="checkin-sleep" className="text-body font-semibold text-fg-1">
                Hours slept
                {metric?.sleep == null && <span className="block font-normal text-fg-2">Not set, usually {usualSleep}</span>}
              </label>
              <Stepper
                value={metric?.sleep ?? usualSleep}
                onChange={(v) => setMetric(date, { sleep: v })}
                step={0.5}
                min={0}
                max={24}
                suffix="h"
                id="checkin-sleep"
                aria-label="Hours slept"
              />
            </div>
          ) : (
            <button type="button" onClick={() => setSleepOpen(true)} className="min-h-11 self-start text-body font-semibold text-sec-text hover:underline">
              Add sleep
            </button>
          )}

          {answered && (
            <div className="border-t border-line pt-3">
              {/* `aria-expanded`, so the a11y gate's `openFolds()` opens it. */}
              <button
                type="button"
                aria-expanded={reasonsOpen}
                onClick={() => setReasonsOpen((o) => !o)}
                className="flex min-h-11 w-full items-baseline justify-between gap-3 text-left"
              >
                <span className="text-body text-fg-1">
                  What shaped today
                  {!reasonsOpen && reasonSummary && <span className="block text-body text-fg-2">{reasonSummary}</span>}
                </span>
                <span className="shrink-0 text-body font-semibold text-sec-text">{reasonsOpen ? 'Done' : reasonSummary ? 'Edit' : 'Add'}</span>
              </button>
              {reasonsOpen && (
                <div className="collapse-in mt-3">
                  <ChipPick
                    label="Pick any that applied"
                    tone="peach"
                    multi
                    value={reasons}
                    onChange={toggleReason}
                    options={MOOD_REASONS.map((r) => ({ value: r, label: MOOD_REASON_LABEL[r] }))}
                  />
                  <label htmlFor="checkin-reason-note" className="field-label mt-2">Something else</label>
                  <Input
                    id="checkin-reason-note"
                    value={metric?.moodReasonNote ?? ''}
                    onChange={(e) => setMetric(date, { moodReasonNote: e.target.value || undefined })}
                    placeholder="Something else?"
                    aria-label="Another reason today went the way it did"
                    className="mt-2"
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </Card>
    </div>
  )
}
