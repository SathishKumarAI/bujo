import { CaretLeft, CaretRight } from '@/components/icons'
import { Icon } from '@/components/Icon'
import { useJournal } from '../../store'
import { addDays, fromISODay, todayISO } from '../../lib/date'
import { hrefFor } from '../../lib/deepLink'
import { dayHabitSummary } from '../../lib/streak'
import { useState } from 'react'
import { Button } from '../../components/ui/button'
import { PageHeaderSlot } from '../../components/shell/PageHeaderSlot'
import { useCursor } from '../../components/shell/Page'
import { useNav } from '../../components/shell/nav'
import { useDevice } from '../../components/shell/device'
import { nextUps } from './nextUp'

/**
 * TODAY'S PART OF THE COLORED HEADER (redesign brief, Today and 8.2).
 *
 * Owns: the date said once, where the day stands ("1 task open, 8 habits to
 * go"), the habit ring, the day stepper, and the one Next up suggestion with
 * its button and "Not now". Does NOT own the header itself (`PageHeader`,
 * which draws the h1) or the choice of suggestion (`nextUp.ts`).
 *
 * A phone draws it as its own colored band above the cards, with no ring
 * (a phone draws no charts) and no stepper (a phone logs today; CLAUDE.md).
 *
 * "Not now" remembers `day|key,key` under `bujo.ui.today.nextUp`, so a
 * dismissed suggestion stays hidden until tomorrow and the next one shows.
 * Plain localStorage, not `useStickyState`, which restores only values from
 * a fixed list. A view preference, never journal data.
 */
const NOT_NOW_KEY = 'bujo.ui.today.nextUp'

export function TodayHeader() {
  const { data, endFast } = useJournal()
  const { day, setDay } = useCursor()
  const navigate = useNav()
  const phone = useDevice() === 'mobile'
  const isToday = day === todayISO()
  const [hidden, setHiddenState] = useState(() => { try { return localStorage.getItem(NOT_NOW_KEY) ?? '' } catch { return '' } })
  const setHidden = (v: string) => { setHiddenState(v); try { localStorage.setItem(NOT_NOW_KEY, v) } catch { /* private mode: this visit only */ } }

  const dateLabel = fromISODay(day).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })
  const dayEntries = data.entries.filter((e) => e.date === day && !e.collection && e.type === 'task')
  const open = dayEntries.filter((e) => e.status === 'open').length
  const { due, done } = dayHabitSummary(data, day, { includeArchived: data.settings.trackerShowArchived })
  const toGo = due - done
  const standing = [
    `${open} ${open === 1 ? 'task' : 'tasks'} open`,
    due > 0 ? (toGo > 0 ? `${toGo} ${toGo === 1 ? 'habit' : 'habits'} to go` : 'every habit done') : null,
  ].filter(Boolean).join(', ')

  const [hiddenDay, hiddenKeys = ''] = hidden.split('|')
  const dismissed = hiddenDay === todayISO() ? hiddenKeys.split(',') : []
  const next = isToday ? nextUps(data, day, new Date()).find((n) => !dismissed.includes(n.key)) : undefined

  const act = () => {
    if (!next) return
    if (next.action.does === 'end-fast') endFast()
    else if (next.action.does === 'check-in') {
      const card = document.getElementById('today-checkin')
      card?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      card?.querySelector<HTMLElement>('input, button')?.focus({ preventScroll: true })
    } else if (next.action.to) navigate(next.action.to)
  }
  const notNow = () => next && setHidden(`${todayISO()}|${[...dismissed, next.key].filter(Boolean).join(',')}`)

  const step = (delta: number, label: string, glyph: typeof CaretLeft) => (
    <a
      href={hrefFor('today', addDays(day, delta))}
      aria-label={label}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
        e.preventDefault()
        setDay(addDays(day, delta))
      }}
      className="grid size-11 place-items-center rounded-control"
    >
      <Icon as={glyph} size="md" />
    </a>
  )

  const status = (
        <>
          <span className="block text-heading font-semibold">{dateLabel}</span>
          {next ? (
            <span className="mt-1 block">
              <span className="font-semibold">Next up: {next.title}.</span> {next.reason}
            </span>
          ) : isToday && (
            <span className="mt-1 block">You are up to date.</span>
          )}
          <span className="mt-1 block">{standing}</span>
          {next && (
            <button type="button" onClick={notNow} className="min-h-11 font-semibold underline underline-offset-4">
              Not now
            </button>
          )}
        </>
  )
  const action = (
        <span className="flex flex-wrap items-center gap-4">
          {!phone && due > 0 && <HabitRing done={done} due={due} />}
          {next && <Button variant="primary" size="lg" onClick={act}>{next.action.label}</Button>}
          {!phone && (
            <span className="flex items-center gap-2">
              {step(-1, 'Previous day', CaretLeft)}
              {!isToday && (
                <a
                  href={hrefFor('today', todayISO())}
                  onClick={(e) => { if (e.button !== 0 || e.metaKey || e.ctrlKey) return; e.preventDefault(); setDay(todayISO()) }}
                  className="inline-flex min-h-11 items-center rounded-control px-3 font-semibold"
                >
                  Today
                </a>
              )}
              {step(1, 'Next day', CaretRight)}
            </span>
          )}
        </span>
  )

  // A phone draws its own colored band. `PageHeaderSlot` would portal into
  // `PageHeader`'s slot, which is mounted (and `display: none`) below `md`,
  // so on a phone the status and the action vanished (measured at 390px).
  // Same markup as the slot's, on the same `.page-banner` ground.
  if (phone) {
    return (
      <div className="page-banner mb-5 rounded-[1.5rem] p-5">
        {/* Stacked: beside the button the status wrapped every third word. */}
        <div className="flex flex-col items-start gap-3">
          <p className="text-body">{status}</p>
          <div className="banner-action">{action}</div>
        </div>
      </div>
    )
  }
  return <PageHeaderSlot status={status} action={action} />
}

/** "3 of 8 habits" as a ring on the header. The words are the figure; the
 *  ring repeats them, so it is `aria-hidden`. Strokes are the header's own
 *  text colour, the track a quarter of it. */
function HabitRing({ done, due }: { done: number; due: number }) {
  const R = 30
  const C = 2 * Math.PI * R
  return (
    <span className="relative grid size-[4.5rem] shrink-0 place-items-center">
      <svg width="72" height="72" viewBox="0 0 72 72" aria-hidden className="absolute inset-0">
        <circle cx="36" cy="36" r={R} fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="6" />
        <circle
          cx="36" cy="36" r={R} fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round"
          strokeDasharray={C} strokeDashoffset={C * (1 - done / due)} transform="rotate(-90 36 36)"
        />
      </svg>
      <span className="relative text-center text-label leading-tight font-semibold tabular-nums">
        {done} of {due}<span className="block font-normal">habits</span>
      </span>
    </span>
  )
}
