import { useState } from 'react'
import { CalendarDot, Flag, Target } from '@/components/icons'
import { Icon } from '@/components/Icon'
import { useJournal } from '../../store'
import { useNav } from '../shell/nav'
import { Card, Input } from '../ui'
import { Button } from '../ui/button'
import { Stepper } from '../fields/Stepper'
import { PageHeaderSlot } from '../shell/PageHeaderSlot'
import { prettyDay, todayISO } from '../../lib/date'
import { goalFraction, goalMet, goalPace } from '../../lib/goals'
import { notify } from '../../lib/notify'
import type { DerivedGoal } from './GoalsPhone'

/**
 * GOALS ON A DESKTOP (round two, Plan: Goals): which goals need attention.
 *
 * OWNS: the drawing. Three cards (Do more this week as rings, Keep under this
 * week as rows, Longer goals as rows), your own goals, and the Add goal form
 * that the header's one button opens in place.
 * DOES NOT OWN: which goals exist and their numbers (`views/Goals.tsx`), the
 * arithmetic (`lib/goals.ts`), the phone (`GoalsPhone.tsx`).
 *
 * "Overall progress" is gone: an average of books, water and workouts has no
 * useful meaning, and the header already says how many are met. Limits and
 * targets sit in different cards, so 0 of 5 under a limit is never read as a
 * miss.
 */
export type GoalGroup = 'week' | 'limit' | 'long'
export type Goal = DerivedGoal & { group: GoalGroup }

export function GoalsDesktop({ goals, status }: { goals: Goal[]; status: string }) {
  const navigate = useNav()
  const [adding, setAdding] = useState(false)
  const week = goals.filter((g) => g.group === 'week')
  const limits = goals.filter((g) => g.group === 'limit')
  const long = goals.filter((g) => g.group === 'long')

  return (
    <div className="flex flex-col gap-5">
      <PageHeaderSlot status={status} action={<Button variant="primary" size="lg" onClick={() => setAdding(true)}>Add goal</Button>} />
      {adding && <AddGoal onClose={() => setAdding(false)} />}

      {goals.length === 0 && (
        <Card title="No goals yet" hideInfo>
          <p className="text-body text-fg-2">Set a weekly goal on a habit, start a challenge or follow a program, and it shows here. Or add your own with Add goal.</p>
        </Card>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        {week.length > 0 && (
          <Card icon={Target} title="Do more this week" hideInfo>
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-3">
              {week.map((g) => (
                <li key={g.label}>
                  <button type="button" onClick={() => navigate(g.to)}
                    className="flex h-full w-full flex-col items-center gap-1 rounded-[1rem] bg-ink-2 p-4 text-center hover:outline-2 hover:outline-sec-text">
                    <GoalRing value={g.value} target={g.target} />
                    <span className="text-body font-semibold text-fg-1">{g.label}</span>
                    <span className="text-label text-fg-2">of {g.target}{goalMet(g.value, g.target) ? ', met' : ''}</span>
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        )}
        {(limits.length > 0 || long.length > 0) && (
          <div className="grid gap-5">
            {limits.length > 0 && (
              <Card icon={Target} title="Keep under this week" hideInfo>
                <ul className="space-y-1">{limits.map((g) => <BarRow key={g.label} g={g} onOpen={() => navigate(g.to)} />)}</ul>
                <p className="mt-2 text-label text-fg-2">Zero is a good result here.</p>
              </Card>
            )}
            {long.length > 0 && (
              <Card icon={Flag} title="Longer goals" hideInfo>
                <ul className="space-y-1">{long.map((g) => <BarRow key={g.label} g={g} onOpen={() => navigate(g.to)} />)}</ul>
              </Card>
            )}
          </div>
        )}
      </div>

      <CustomGoals />
    </div>
  )
}

/** The ring: the section's color over a quiet track, the count in the middle. */
function GoalRing({ value, target }: { value: number; target: number }) {
  const size = 88, stroke = 8, r = (size - stroke) / 2, c = 2 * Math.PI * r
  return (
    <span className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="stroke-ink-3" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - goalFraction(value, target))} className="stroke-sec-text" />
      </svg>
      <span className="absolute text-title font-bold text-fg-1 tabular-nums">{value}</span>
    </span>
  )
}

function BarRow({ g, onOpen }: { g: Goal; onOpen: () => void }) {
  const ok = goalMet(g.value, g.target, g.avoid)
  const value = g.avoid
    ? `${g.value}, at most ${g.target}${ok ? '' : ', over the limit'}`
    : `${g.value} of ${g.target}${ok ? ', met' : ''}`
  return (
    <li>
      <button type="button" onClick={onOpen} className="block min-h-11 w-full py-1.5 text-left">
        <span className="flex items-baseline justify-between gap-3 text-body">
          <span className="min-w-0 font-medium text-fg-1">{g.label}</span>
          <span className="shrink-0 text-fg-2 tabular-nums">{value}</span>
        </span>
        <span className="mt-1.5 block h-2 overflow-hidden rounded-pill bg-ink-3">
          <span className={`block h-full rounded-pill ${ok || !g.avoid ? 'bg-sec-text' : 'bg-danger-text'}`} style={{ width: `${Math.round(goalFraction(g.value, g.target) * 100)}%` }} />
        </span>
      </button>
    </li>
  )
}

function AddGoal({ onClose }: { onClose: () => void }) {
  const { addCustomGoal } = useJournal()
  const [form, setForm] = useState({ label: '', target: '', unit: '' })
  function add() {
    const label = form.label.trim(); const target = Number(form.target)
    if (!label || !target || target <= 0) { notify.info('A goal needs a name and a target', 'The target has to be more than zero.'); return }
    addCustomGoal({ label, target, value: 0, unit: form.unit.trim() || undefined, color: 'mauve' })
    onClose()
  }
  return (
    <Card title="Add a goal" hideInfo>
      <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); add() }}>
        <label className="min-w-[12rem] flex-1 text-label text-fg-2">Goal
          <Input autoFocus value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} className="mt-1" />
        </label>
        <label className="w-28 text-label text-fg-2">Target
          <Input type="number" min={1} value={form.target} onChange={(e) => setForm({ ...form, target: e.target.value })} className="mt-1" />
        </label>
        <label className="w-32 text-label text-fg-2">Unit (optional)
          <Input value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} className="mt-1" />
        </label>
        <Button type="submit" size="lg">Add goal</Button>
        <button type="button" onClick={onClose} className="min-h-11 px-1 text-body font-medium text-sec-text hover:underline">Cancel</button>
      </form>
    </Card>
  )
}

/** Your own goals: the only ones moved by hand, so each keeps its stepper and deadline. */
function CustomGoals() {
  const { data, updateCustomGoal, removeCustomGoal } = useJournal()
  const today = todayISO()
  const custom = data.customGoals ?? []
  if (custom.length === 0) return null
  return (
    <Card title="Your own goals" hideInfo>
      <ul className="grid gap-3 md:grid-cols-2">
        {custom.map((g) => {
          const reached = g.value >= g.target
          const pace = goalPace(g.value, g.target, g.createdAt, g.due, today)
          const unit = g.unit ? ` ${g.unit}` : ''
          return (
            <li key={g.id} className="rounded-[1rem] bg-ink-2 p-4">
              <div className="flex items-center gap-2 text-body">
                <span className="min-w-0 font-medium text-fg-1">{g.label}</span>
                <span className="ml-auto text-fg-2 tabular-nums">{Math.min(g.value, g.target)} of {g.target}{unit}{reached ? ', met' : ''}</span>
              </div>
              <span className="my-2 block h-2 overflow-hidden rounded-pill bg-ink-3">
                <span className="block h-full rounded-pill bg-sec-text" style={{ width: `${Math.round(goalFraction(g.value, g.target) * 100)}%` }} />
              </span>
              <Stepper value={g.value} onChange={(v) => updateCustomGoal(g.id, { value: Math.max(0, v ?? 0) })} step={1} min={0} aria-label={`${g.label} progress`} />
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-label text-fg-2">
                <label className="inline-flex items-center gap-1.5">
                  <Icon as={CalendarDot} size="sm" /> Deadline
                  <input type="date" value={g.due ?? ''} onChange={(e) => updateCustomGoal(g.id, { due: e.target.value || undefined })}
                    className="min-h-11 rounded-control border border-line-strong bg-card px-2 text-body text-fg-1" />
                </label>
                {pace && !reached && (pace.pastDue
                  ? <span className="text-danger-text">Past due ({prettyDay(g.due!)}), {pace.remaining}{unit} short</span>
                  : <span className="text-fg-1">{pace.perDayNeeded}{unit} a day to finish by {prettyDay(g.due!)}. {pace.onTrack ? 'On track.' : 'Behind.'}</span>)}
                <Button variant="danger" size="lg" className="ml-auto" onClick={() => removeCustomGoal(g.id)} aria-label={`Delete ${g.label}`}>Delete</Button>
              </div>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}
