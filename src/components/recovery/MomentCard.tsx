import { PencilSimple } from '@/components/icons'
import { useState } from 'react'
import { Card, Input } from '../ui'
import { Button } from '../ui/button'
import { ChipPick } from '../ui/quickpick'
import { DisclosureRow } from '../page/DisclosureRow'
import { URGE_PRESETS, HALT_STATES } from '../../lib/streak'
import { LONELY_KINDS } from '../../lib/recoveryFeedback'
import { INTENSITY_WORD, TECHNIQUES, useUrgeDraft } from './useUrgeDraft'

/**
 * THE ONE STRENGTH CONTROL (sub-screen review, Recovery item 10): five word
 * chips, Faint to Overwhelming, writing the same 1 to 5 `intensity`. The
 * history editor uses it too, in place of a number box. No tap-to-clear: in
 * the editor the value arrives selected, and a confirming tap must not drop it.
 */
export function StrengthPick({ id, value, onChange, label = 'How strong was it?' }: {
  id: string
  value: number | undefined
  onChange: (n: 1 | 2 | 3 | 4 | 5) => void
  label?: string
}) {
  return (
    <div>
      <p id={id} className="mb-1 text-body font-semibold text-fg-1">{label}</p>
      <div role="radiogroup" aria-labelledby={id} className="flex flex-wrap gap-2">
        {([1, 2, 3, 4, 5] as const).map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            onClick={() => onChange(n)}
            className={`min-h-11 rounded-pill px-4 text-body transition-colors ${
              value === n ? 'bg-sec-fill text-sec-on-fill' : 'bg-ink-2 text-fg-1 hover:bg-sec-soft'
            }`}
          >
            {INTENSITY_WORD[n - 1]}
          </button>
        ))}
      </div>
    </div>
  )
}

/** The select's value for "type your own". Not a preset, never stored. */
const OTHER = '__other__'

/**
 * LOG A MOMENT · the desktop's one logging card (round two brief, Body:
 * Recovery). Two large choices, what helped, what it was, Save; strength,
 * feelings and your own words open from one link.
 *
 * Owns: the drawing. Does NOT own the draft or the write: `useUrgeDraft`
 * writes the same `UrgeWin` the old form and the phone write, so the stored
 * shape is unchanged ("I held" is `resisted`, "It was hard" is `followed`,
 * which also logs the lapse day as before).
 *
 * Kind words, and never red: a hard moment logged is information, not a
 * failure. Both tiles are the same soft tile; the chosen one fills.
 *
 * The detailed log (full urge form, count today, restart the counter) is the
 * view's `LogCard`, one link below this card.
 */
export function MomentCard() {
  const {
    urge, setUrge, intensity, setIntensity, technique, setTechnique, halt, setHalt,
    addictionId, setAddictionId, lonelyKind, setLonelyKind, addictions, label, matchedPlan, logUrge,
  } = useUrgeDraft()
  const [outcome, setOutcome] = useState<'resisted' | 'followed' | null>(null)
  const [other, setOther] = useState(false)
  const [saved, setSaved] = useState(false)

  /* Only the topics this person tracks, plus Something else. With nothing
     tracked yet, the common presets stand in for "your list". */
  const topics = addictions.length > 0
    ? addictions.map((a) => ({ value: a.id, label: label(a.name) }))
    : URGE_PRESETS.map((u) => ({ value: u, label: label(u) }))
  /* The longer list the detailed urge form used to hold (sub-screen review,
     Recovery item 1): the common urges this person does not track yet, so one
     form covers every urge. */
  const tracked = new Set(addictions.map((a) => a.name.toLowerCase()))
  const more = addictions.length > 0 ? URGE_PRESETS.filter((u) => !tracked.has(u.toLowerCase())) : []
  const topicValue = other ? OTHER : addictionId || urge

  const save = () => {
    if (!outcome) return
    logUrge(outcome)
    setOutcome(null)
    setOther(false)
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  const tiles = [
    { id: 'resisted' as const, title: 'I held', hint: 'The urge came and passed' },
    { id: 'followed' as const, title: 'It was hard, I gave in', hint: 'Logging it still helps' },
  ]

  return (
    <Card icon={PencilSimple} hideInfo title="Log a moment" right={<span className="text-body text-fg-2">Now</span>}>
      <div role="radiogroup" aria-label="How did it go?" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {tiles.map((t) => {
          const on = outcome === t.id
          return (
            <button
              key={t.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setOutcome(on ? null : t.id)}
              className={`flex min-h-11 flex-col items-start gap-1 rounded-card px-4 py-4 text-left transition-shadow hover:shadow-raise ${
                on ? 'bg-sec-fill text-sec-on-fill' : 'bg-sec-soft text-sec-text'
              }`}
            >
              <span className="text-title font-semibold">{t.title}</span>
              <span className="text-body">{t.hint}</span>
              {on && <span className="sr-only">, chosen</span>}
            </button>
          )
        })}
      </div>

      <div className="mt-5 space-y-4">
        <ChipPick
          label="What helped?"
          value={technique ?? null}
          onChange={(t) => setTechnique(technique === t ? undefined : (t as typeof technique))}
          options={TECHNIQUES.map((t) => ({ value: t.id, label: t.label }))}
        />

        <label className="block">
          <span className="mb-1 block text-body font-semibold text-fg-1">What was it?</span>
          <select
            value={topicValue}
            onChange={(e) => {
              const v = e.target.value
              setOther(v === OTHER)
              if (v === OTHER || v === '') { setAddictionId(''); setUrge(''); return }
              const own = addictions.find((a) => a.id === v)
              // The id binds the streak; the name is what the log reads back.
              setAddictionId(own ? own.id : '')
              setUrge(own ? own.name : v)
            }}
            className="min-h-11 w-full rounded-control border border-line-strong bg-card px-3 text-body text-fg-1"
          >
            <option value="">Choose from your list</option>
            {topics.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            {more.length > 0 && (
              <optgroup label="Other urges">
                {more.map((u) => <option key={u} value={u}>{label(u)}</option>)}
              </optgroup>
            )}
            <option value={OTHER}>Something else</option>
          </select>
        </label>
        {other && (
          <label className="block">
            <span className="mb-1 block text-body font-semibold text-fg-1">In your own words</span>
            <Input value={urge} onChange={(e) => setUrge(e.target.value)} className="min-h-11 w-full" />
          </label>
        )}
        {matchedPlan && (
          <p className="rounded-card bg-sec-soft p-3 text-body text-sec-text">
            <span className="font-semibold">Your plan for “{matchedPlan.trigger}”:</span>{' '}
            {matchedPlan.coping || 'name it and let it pass.'}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <Button variant="primary" size="lg" onClick={save} disabled={!outcome && !saved}>
            {saved ? 'Saved' : 'Save'}
          </Button>
          {!outcome && !saved && <span className="text-body text-fg-2">Choose one of the two above first.</span>}
        </div>

        <DisclosureRow label="Add strength or feelings">
          <StrengthPick id="moment-strength" value={intensity} onChange={setIntensity} />
          <ChipPick
            label="How were you feeling?"
            multi
            value={halt}
            onChange={(id) => setHalt((cur) => cur.includes(id as typeof cur[number]) ? cur.filter((x) => x !== id) : [...cur, id as typeof cur[number]])}
            options={HALT_STATES.map((h) => ({ value: h.id, label: h.label }))}
          />
          {halt.includes('lonely') && (
            <ChipPick
              label="What kind of lonely?"
              value={lonelyKind}
              onChange={(v) => setLonelyKind(lonelyKind === v ? '' : String(v))}
              options={LONELY_KINDS.map((k) => ({ value: k.id, label: k.label, hint: k.why }))}
            />
          )}
        </DisclosureRow>
      </div>
    </Card>
  )
}
