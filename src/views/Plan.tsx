import { CalendarBlank } from '@/components/icons'
import { useRef, useState } from 'react'
import { useJournal } from '../store'
import { Card } from '../components/ui'
import { Button } from '../components/ui/button'
import { Page } from '../components/shell/Page'
import { PageHeaderSlot } from '../components/shell/PageHeaderSlot'
import { prettyDay, todayISO, weekDaysOf, WEEKDAYS } from '../lib/date'
import { hrefFor } from '../lib/deepLink'
import { parseICS } from '../lib/ics'
import { isOpenStatus, isOverdueTask } from '../lib/bullets'
import type { Entry } from '../lib/types'
import { useDevice } from '../components/shell/device'
import { PlanPhone } from '../components/plan/PlanPhone'
import { OverdueCard } from '../components/plan/OverdueCard'
import { RepeatsCard } from '../components/plan/RepeatsCard'
import { SortOldTasks } from '../components/plan/SortOldTasks'
import { takeSortRequest } from '../components/plan/overdue'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

/**
 * PLAN · WEEK (round two redesign): see the week and clear old tasks.
 *
 * OWNS: the header status ("4 open, 28 overdue"), the seven day tiles, Coming
 * up, the .ics import (desktop and phone share it), and the page's layout.
 * DOES NOT OWN: the overdue decisions (`plan/OverdueCard.tsx`, and one at a
 * time in `plan/SortOldTasks.tsx`, which replaces the page while open), the repeats
 * (`plan/RepeatsCard.tsx`), the phone drawing (`plan/PlanPhone.tsx`).
 *
 * What went, and where it went:
 * - The number strip is the header's status line.
 * - "Migration" is "Decide on N overdue tasks": a checkbox a row, one set of
 *   actions. The age histogram became the card's age groups. "Chronically
 *   deferred" became "Moved 3 times" on the row.
 * - The star on every overdue row is gone from this page. Important still
 *   sorts ("Important first") and reads on the row; it is set on the day.
 */
export function Plan() {
  const { data, bulkAddEvents } = useJournal()
  const today = todayISO()
  const fileRef = useRef<HTMLInputElement>(null)
  const [icsNote, setIcsNote] = useState<string | null>(null)
  const phone = useDevice() === 'mobile'
  // Sort old tasks, one at a time: opened here, from Today's Next up or the weekly review.
  const [sorting, setSorting] = useState(takeSortRequest)

  function onIcs(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      const added = bulkAddEvents(parseICS(String(reader.result)))
      setIcsNote(`Imported ${added} event${added === 1 ? '' : 's'} from the calendar.`)
    }
    reader.readAsText(file)
    if (fileRef.current) fileRef.current.value = ''
  }
  const fileInput = <input ref={fileRef} type="file" accept=".ics,text/calendar" onChange={onIcs} className="hidden" aria-label="Calendar file" />
  const importIcs = () => fileRef.current?.click()

  if (sorting) {
    return (
      <Page width="wide" className="gap-5 sm:gap-5">
        <SortOldTasks today={today} onClose={() => setSorting(false)} />
      </Page>
    )
  }

  if (phone) {
    return (
      <>
        <PlanPhone today={today} onImport={importIcs} importNote={icsNote} onSort={() => setSorting(true)} />
        {fileInput}
      </>
    )
  }

  const weekDays = weekDaysOf(today, data.settings.weekStart)
  const onDay = (iso: string) => data.entries.filter((e) => e.date === iso)
  const isOpen = (e: Entry) => e.type === 'task' && isOpenStatus(e.status)
  const weekOpen = weekDays.reduce((n, d) => n + onDay(d).filter(isOpen).length, 0)
  const overdue = data.entries.filter((e) => isOverdueTask(e, today)).length
  const first = new Date(weekDays[0] + 'T00:00')
  const last = new Date(weekDays[6] + 'T00:00')
  const range = first.getMonth() === last.getMonth()
    ? `${MONTHS[first.getMonth()]} ${first.getDate()} to ${last.getDate()}`
    : `${MONTHS[first.getMonth()]} ${first.getDate()} to ${MONTHS[last.getMonth()]} ${last.getDate()}`
  const ahead = data.entries
    .filter((e) => e.date > today && (isOpen(e) || e.type === 'event'))
    .sort((a, b) => (a.date < b.date ? -1 : 1))
    .slice(0, 6)

  return (
    <Page width="wide" className="gap-5 sm:gap-5">
      <PageHeaderSlot
        status={`${weekOpen} open this week, ${overdue} overdue.`}
        action={overdue > 0 && (
          <Button variant="primary" size="lg" onClick={() => setSorting(true)}>Sort old tasks</Button>
        )}
      />

      <Card title={range} hideInfo>
        <ul className="grid grid-cols-7 gap-2">
          {weekDays.map((d) => {
            const items = onDay(d)
            const open = items.filter(isOpen)
            const dt = new Date(d + 'T00:00')
            const isToday = d === today
            const shown = (open.length ? open : items).slice(0, 3)
            return (
              <li key={d}>
                <a href={hrefFor('today', d)} aria-current={isToday ? 'date' : undefined}
                  className={`flex h-full min-h-32 flex-col gap-1 rounded-[1rem] p-3 no-underline hover:outline-2 hover:outline-sec-text ${isToday ? 'bg-sec-soft' : 'bg-ink-2'}`}>
                  <span className={`text-body font-semibold ${isToday ? 'text-sec-text' : 'text-fg-1'}`}>
                    {WEEKDAYS[dt.getDay()]} {dt.getDate()}{isToday ? ', today' : ''}
                  </span>
                  <span className="text-label text-fg-2">{open.length ? `${open.length} open` : 'Clear'}</span>
                  {shown.map((e) => (
                    <span key={e.id} className={`line-clamp-2 text-label ${e.status === 'done' ? 'text-fg-2 line-through' : 'text-fg-1'}`}>{e.text}</span>
                  ))}
                  {items.length > shown.length && open.length > 3 && <span className="text-label text-fg-2">{open.length - 3} more</span>}
                </a>
              </li>
            )
          })}
        </ul>
      </Card>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <OverdueCard today={today} />
        <div className="grid gap-5">
          <Card icon={CalendarBlank} title="Coming up" hideInfo>
            {ahead.length === 0 ? (
              <p className="text-body text-fg-2">Nothing dated ahead. Add a task to a day above.</p>
            ) : (
              <ul className="divide-y divide-line">
                {ahead.map((e) => (
                  <li key={e.id} className="flex min-h-11 items-center justify-between gap-3 py-2 text-body">
                    <span className="min-w-0 text-fg-1">{e.text}</span>
                    <span className="shrink-0 text-fg-2">{prettyDay(e.date)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <RepeatsCard today={today} onImport={importIcs} importNote={icsNote} />
        </div>
      </div>
      {fileInput}
    </Page>
  )
}
