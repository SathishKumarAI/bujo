import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from 'react'
import { useJournal } from '../../store'
import { Button } from '../../components/ui/button'
import { Input } from '../../components/ui'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../../components/ui/dialog'
import { Sheet } from '../../components/ui/sheet'
import { Stepper } from '../../components/fields/Stepper'
import { HabitRows } from '../../components/trackers/HabitRows'
import { useCursor } from '../../components/shell/Page'
import { useDevice } from '../../components/shell/device'
import { readDeepLink } from '../../lib/deepLink'
import { isViewShown } from '../../lib/trackChoices'
import { habitDoneOn, habitSkippedOn, habitTarget } from '../../lib/stats'
import { dayHabitSummary } from '../../lib/streak'
import { isScheduledOn } from '../../lib/schedule'
import { prettyDay, todayISO } from '../../lib/date'
import { promptForDay } from '../../lib/prompts'
import { ScaleRow } from './CheckInCard'
import { SCALES, usualSleepBefore, type Scale } from './checkIn'
import { finishShows, finishSteps, onOpenFinishDay, openFinishDay } from './finishPlan'

/**
 * FINISH THE DAY · the evening's blanks, one question at a time.
 *
 * Owns: the button, the dialog (a desktop) or sheet (a phone), and the walk
 * through the plan from `finishPlan.ts`. Every write goes through the store's
 * own helpers, the same ones the Today cards call: `toggleHabit` and
 * `setHabitValue` (a tile tap), `setMetric` (the check-in's Save and its
 * sleep stepper), `setMemory` (Notes' one line). Skip calls none of them.
 *
 * The last screen is the day's habit tiles, read only (`inert`), and the
 * Habits card's own count. No score and no celebration (update document,
 * Task 6).
 *
 * Keyboard: focus goes to each new question's heading; Tab reaches its
 * controls, the arrow keys move along the answer buttons (a slider keeps its
 * own arrows), Enter answers, Escape closes.
 */
export function FinishDayButton({ date }: { date: string }) {
  const { data } = useJournal()
  // `new Date()` in render, as `TodayHeader` passes it to `nextUps`: the
  // button can appear late by one render after 6 pm, never early. Nothing
  // left to ask (What to track can take every step away): no button.
  if (!finishShows(date, new Date()) || finishSteps(data, date).length === 0) return null
  return (
    // The page's one solid button while it shows: Next up turns into a link
    // (`TodayHeader.tsx`).
    <Button variant="primary" size="lg" aria-haspopup="dialog" onClick={openFinishDay}>
      Finish the day
    </Button>
  )
}

/** Mounted once by `Today`; opens on the event and on `?finish=1`. */
export function FinishDay() {
  const { day } = useCursor()
  const { data } = useJournal()
  const phone = useDevice() === 'mobile'
  // Nothing left to ask (a full day, or What to track took every step
  // away): `?finish=1` opens Today as it is. Decided once, on arrival, so
  // answering the last question does not close the flow before its stamps.
  const [open, setOpen] = useState(() => readDeepLink().finish && finishSteps(data, day).length > 0)
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => onOpenFinishDay(() => setOpen(true)), [])

  const close = (o: boolean) => {
    if (o) return
    setOpen(false)
    // A reload must not ask again: drop the one-arrival parameter.
    const p = new URLSearchParams(window.location.search)
    if (p.has('finish')) {
      p.delete('finish')
      window.history.replaceState(null, '', `${window.location.pathname}?${p}${window.location.hash}`)
    }
  }
  // `data-finish-day`: `MilestoneToast` stays quiet while this is open (no celebration).
  const flow = open && <div data-finish-day><FinishFlow date={day} heading={heading} onClose={() => close(false)} /></div>
  const title = 'Finish the day'
  const description = 'Only what is still blank. Skip writes nothing.'

  if (phone) return <Sheet open={open} onOpenChange={close} title={title} description={description} initialFocus={heading}>{flow}</Sheet>
  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent
        // Its own scroll: the stamps of a long habit list ran off the screen.
        className="max-h-[90dvh] overflow-y-auto sm:max-w-xl"
        onOpenAutoFocus={(e) => { if (heading.current) { e.preventDefault(); heading.current.focus() } }}
      >
        <DialogTitle className="text-heading font-semibold">{title}</DialogTitle>
        <DialogDescription className="-mt-2 text-body text-fg-2">{description}</DialogDescription>
        {flow}
      </DialogContent>
    </Dialog>
  )
}

function FinishFlow({ date, heading, onClose }: { date: string; heading: RefObject<HTMLHeadingElement | null>; onClose: () => void }) {
  const { data, toggleHabit, setHabitValue, setMetric, setMemory } = useJournal()
  // Taken once: answering one question must not reshuffle the rest.
  const [steps] = useState(() => finishSteps(data, date))
  const [at, setAt] = useState(0)
  const next = () => setAt((a) => a + 1)
  // The first heading is focused by the dialog's own open; later ones here.
  useEffect(() => { if (at > 0) heading.current?.focus() }, [at, heading])

  const step = steps[at]
  const when = date === todayISO() ? 'today' : `on ${prettyDay(date)}`
  const count = step && <p className="text-body text-fg-2">Question {at + 1} of {steps.length}</p>
  const title = (text: ReactNode) => (
    <h3 key={at} ref={heading} tabIndex={-1} className="text-title leading-tight font-semibold text-fg-1 outline-none">{text}</h3>
  )

  if (!step) return <Summary date={date} title={title} onClose={onClose} />

  if (step.kind === 'habit') {
    const h = step.habit
    const counted = (h.type ?? 'check') !== 'check'
    const done = () => { if (counted) setHabitValue(date, h.id, habitTarget(h)); else toggleHabit(date, h.id); next() }
    return (
      <Step>
        {count}
        {title(<>{h.emoji && <span aria-hidden className="mr-2">{h.emoji}</span>}{h.name}</>)}
        <p className="text-body text-fg-1">Did you do it {when}?{counted && ` Done marks ${habitTarget(h)}${h.unit ? ` ${h.unit}` : ''}.`}</p>
        <Answers><Button variant="primary" size="lg" onClick={done}>
          {/* The sheet's own Done closes it; this one answers. Extra words
              BEFORE the visible one (axe 2.5.3). */}
          <span className="sr-only">{h.name}:</span> Done
        </Button><Skip onClick={next} /></Answers>
      </Step>
    )
  }
  if (step.kind === 'scales') return <ScalesStep key={at} keys={step.keys} count={count} title={title} onSave={(d) => { setMetric(date, d); next() }} onSkip={next} />
  if (step.kind === 'sleep') return <SleepStep key={at} start={usualSleepBefore(data.metrics, date)} count={count} title={title} onSave={(v) => { setMetric(date, { sleep: v }); next() }} onSkip={next} />
  return <LineStep key={at} date={date} count={count} title={title} onSave={(text) => { setMemory(date, { text }); next() }} onSkip={next} />
}

type Title = (text: ReactNode) => ReactNode

function Step({ children, onSubmit }: { children: ReactNode; onSubmit?: () => void }) {
  return (
    <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); onSubmit?.() }}>
      {children}
    </form>
  )
}

/** The answer buttons. Left and right (or up and down) move between them. */
function Answers({ children }: { children: ReactNode }) {
  const move = (e: KeyboardEvent<HTMLDivElement>) => {
    const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
    if (!d) return
    const all = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')]
    const i = all.indexOf(document.activeElement as HTMLButtonElement)
    if (i < 0) return
    e.preventDefault()
    all[(i + d + all.length) % all.length]?.focus()
  }
  return <div role="group" aria-label="Answer" className="flex flex-wrap gap-3" onKeyDown={move}>{children}</div>
}

function Skip({ onClick }: { onClick: () => void }) {
  return <Button type="button" variant="secondary" size="lg" onClick={onClick}>Skip</Button>
}

function ScalesStep({ keys, count, title, onSave, onSkip }: {
  keys: Scale[]; count: ReactNode; title: Title; onSave: (d: Partial<Record<Scale, number>>) => void; onSkip: () => void
}) {
  // The check-in's rule: Save writes only the scales you touched.
  const [draft, setDraft] = useState<Partial<Record<Scale, number>>>({})
  const touched = Object.keys(draft).length > 0
  return (
    <Step onSubmit={() => touched && onSave(draft)}>
      {count}
      {title('How was the day?')}
      {SCALES.filter((s) => keys.includes(s.key)).map((s) => (
        <ScaleRow key={s.key} scale={s} idPrefix="finish" value={draft[s.key]} onSet={(n) => setDraft((d) => ({ ...d, [s.key]: n }))} />
      ))}
      <Answers><Button type="submit" variant="primary" size="lg" disabled={!touched}>Save</Button><Skip onClick={onSkip} /></Answers>
    </Step>
  )
}

function SleepStep({ start, count, title, onSave, onSkip }: {
  start: number; count: ReactNode; title: Title; onSave: (v: number) => void; onSkip: () => void
}) {
  const [v, setV] = useState(start)
  return (
    <Step onSubmit={() => onSave(v)}>
      {count}
      {title('Hours slept')}
      <p className="text-body text-fg-1">Usually {start} hours. Change it, then Save.</p>
      <Stepper value={v} onChange={(n) => setV(n ?? 0)} step={0.5} min={0} max={24} suffix="h" aria-label="Hours slept" />
      <Answers><Button type="submit" variant="primary" size="lg">Save {v} h</Button><Skip onClick={onSkip} /></Answers>
    </Step>
  )
}

function LineStep({ date, count, title, onSave, onSkip }: {
  date: string; count: ReactNode; title: Title; onSave: (text: string) => void; onSkip: () => void
}) {
  const [text, setText] = useState('')
  const line = text.trim()
  return (
    <Step onSubmit={() => line && onSave(line)}>
      {count}
      {title('One line about the day')}
      <label htmlFor="finish-line" className="text-body text-fg-1">{promptForDay(date)}</label>
      <Input id="finish-line" value={text} onChange={(e) => setText(e.target.value)} placeholder="A few honest words" />
      <Answers><Button type="submit" variant="primary" size="lg" disabled={!line}>Save</Button><Skip onClick={onSkip} /></Answers>
    </Step>
  )
}

/** The day's stamps: the same tiles as the Habits card, read only. */
function Summary({ date, title, onClose }: { date: string; title: Title; onClose: () => void }) {
  const { data } = useJournal()
  const { due, done } = dayHabitSummary(data, date, { includeArchived: data.settings.trackerShowArchived })
  // Habits switched off (What to track): no stamps to show.
  const habits = isViewShown('insights-habits', data.settings) ? data.habits.filter((h) => data.settings.trackerShowArchived || !h.archived) : []
  return (
    <div className="flex flex-col gap-4">
      {title('The day so far')}
      {habits.length > 0 && due > 0 && <p className="text-body text-fg-1">{done} of {due} done</p>}
      {/* `inert`: the tiles show the stamps and take no tap. Their names go
          to a screen reader in the list beside them. */}
      {/* `finish-stamps`: Cadence draws the page's stamps here too
          (`styles/cadence-day-ink.css`, scoped to `main` and this). */}
      <div inert className="finish-stamps"><HabitRows habits={habits} data={data} today={date} onToggle={() => {}} onSetValue={() => {}} first={habits.length} /></div>
      <ul className="sr-only">
        {habits.filter((h) => isScheduledOn(h, date)).map((h) => {
          const on = habitDoneOn(data, h, date)
          const state = h.avoid ? (on ? 'slipped' : 'kept so far') : on ? 'done' : habitSkippedOn(data, h, date) ? 'skipped this day' : 'not done'
          return <li key={h.id}>{h.name}: {state}</li>
        })}
      </ul>
      <div><Button variant="primary" size="lg" onClick={onClose}>Finish</Button></div>
    </div>
  )
}
