import { isOpenStatus } from '../../lib/bullets'
import { CaretLeft, CaretRight } from '@/components/icons'
import { Icon } from '@/components/Icon'
import { useJournal } from '../../store'
import { addDays, dayDiff, fromISODay, todayISO } from '../../lib/date'
import { hrefFor } from '../../lib/deepLink'
import { dayHabitSummary } from '../../lib/streak'
import { useState } from 'react'
import { Button } from '../../components/ui/button'
import { PageHeaderSlot } from '../../components/shell/PageHeaderSlot'
import { useCursor } from '../../components/shell/Page'
import { useNav } from '../../components/shell/nav'
import { requestSort } from '../../components/plan/overdue'
import { requestReview } from '../../components/insights/reviewRequest'
import { useDevice } from '../../components/shell/device'
import { nextUps, type NextUp } from './nextUp'
import { useBackupNudge } from '../../components/useBackupNudge'
import { useFolderBackup } from '../../components/useFolderBackup'
import { useStickyState } from '../../lib/useStickyState'
import { FinishDayButton } from './FinishDay'
import { finishShows, finishSteps } from './finishPlan'
import { isViewShown } from '../../lib/trackChoices'

/**
 * TODAY'S PART OF THE COLORED HEADER (redesign brief, Today and 8.2).
 *
 * Owns: the date said once (as the page's h1, through `PageHeaderSlot`'s
 * `title`), where the day stands ("1 task open, 8 habits to
 * go"), the habit ring, the day stepper, and the one Next up suggestion with
 * its button and "Not now". On a desktop the status is ONE line (standing,
 * then "Next up: …") so the header stays one ~84px row; the suggestion's
 * reason is the button's description. Does NOT own the header itself (`PageHeader`,
 * which draws the h1) or the choice of suggestion (`nextUp.ts`).
 *
 * Below 48rem `PageHeaderSlot` draws it inline above the cards, with no ring
 * (a phone draws no charts) and no stepper (a phone logs today; CLAUDE.md).
 *
 * "Not now" remembers `day|key,key` under `bujo.ui.today.nextUp`, so a
 * dismissed suggestion stays hidden until tomorrow and the next one shows.
 * Plain localStorage, not `useStickyState`, which restores only values from
 * a fixed list. A view preference, never journal data.
 *
 * The storage offer: a journal kept on this device for 7 days or more is
 * offered a cloud folder ONCE, as Next up. "Not now" or the button ends it
 * for good on this device (`bujo.ui.today.storageOffer`).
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
  const open = dayEntries.filter((e) => isOpenStatus(e.status)).length
  const { due, done } = dayHabitSummary(data, day, { includeArchived: data.settings.trackerShowArchived })
  const toGo = due - done
  // A pick that is off (Settings › What to track) is not counted here either.
  const tasksOn = isViewShown('today-tasks', data.settings)
  const habitsOn = isViewShown('insights-habits', data.settings)
  const standing = [
    tasksOn ? `${open} ${open === 1 ? 'task' : 'tasks'} open` : null,
    habitsOn && due > 0 ? (toGo > 0 ? `${toGo} ${toGo === 1 ? 'habit' : 'habits'} to go` : 'every habit done') : null,
  ].filter(Boolean).join(', ')

  const [hiddenDay, hiddenKeys = ''] = hidden.split('|')
  const dismissed = hiddenDay === todayISO() ? hiddenKeys.split(',') : []
  // A due backup is Next up, after a running fast: it costs the page no
  // height, and "Not now" snoozes it a week (the old row's "Later"). It
  // replaces the generic "export a copy" suggestion from `recommend.ts`.
  const backup = useBackupNudge()
  const ups: NextUp[] = isToday ? nextUps(data, day, new Date()) : []
  if (isToday && backup.due) {
    const at = ups[0]?.key === 'fast' ? 1 : 0
    ups.splice(at, 0, {
      key: 'backup',
      title: 'Save a copy of your journal',
      reason: `${backup.said}. ${backup.records.toLocaleString()} records live only in this browser.`,
      action: { label: 'Save a copy', does: 'backup' },
    })
  }
  // The browser dropped its access to the weekly backup folder: one tap asks again.
  const folder = useFolderBackup()
  if (isToday && folder.needsAllow) {
    ups.unshift({
      key: 'folder',
      title: 'Allow saving to your folder',
      reason: `Your weekly copy goes to ${folder.folderName ?? 'your folder'}. The browser needs one tap to allow it again.`,
      action: { label: 'Allow saving to your folder', does: 'folder' },
    })
  }
  const [offer, setOffer] = useStickyState('today.storageOffer', 'show', ['show', 'done'])
  const s = data.settings
  // Not offered once a weekly backup folder is set: a folder was chosen.
  if (isToday && offer === 'show' && s.storageMode === 'local' && !s.demoSeeded && !folder.folderName && dayDiff(s.startedOn, todayISO()) >= 7) {
    // After the folder ask, a running fast and a due backup; before the rest.
    ups.splice(ups.filter((u) => u.key === 'folder' || u.key === 'fast' || u.key === 'backup').length, 0, {
      key: 'storage',
      title: 'Keep your journal in your own cloud folder too',
      reason: 'It is on this device only. A folder in Drive, Dropbox or OneDrive keeps a copy as you go.',
      action: { label: 'Choose a folder', does: 'storage' },
    })
  }
  const next = ups.find((n) => n.key !== 'rec-backup' && !dismissed.includes(n.key))

  const act = () => {
    if (!next) return
    if (next.action.does === 'backup') void backup.save()
    else if (next.action.does === 'folder') void folder.allow()
    else if (next.action.does === 'storage') {
      setOffer('done')
      // Settings opens a tab only from the URL (`readDeepLink().tab`), and
      // `open=folder` opens the fold that holds the folder control.
      window.location.assign('?view=settings&tab=sync&open=folder')
    }
    else if (next.action.does === 'end-fast') endFast()
    else if (next.action.does === 'check-in') {
      const card = document.getElementById('today-checkin')
      // On another tab the card is not drawn: open the tab that holds it,
      // Day on a desktop and Check-in on a phone (`Today.tsx`).
      if (!card) navigate(phone ? 'today-checkin' : 'today')
      card?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      card?.querySelector<HTMLElement>('input, button')?.focus({ preventScroll: true })
    } else if (next.action.does === 'show-log') {
      // The log is the Tasks tab (`Today.tsx`), first on it, so no scroll.
      navigate('today-tasks')
    } else if (next.action.does === 'weekly-review') {
      requestReview()
      navigate('insights')
    } else if (next.action.does === 'sort-tasks') {
      requestSort()
      navigate('plan')
    } else if (next.action.to) navigate(next.action.to)
  }
  const notNow = () => next && (next.key === 'backup' ? backup.later() : next.key === 'storage' ? setOffer('done') : setHidden(`${todayISO()}|${[...dismissed, next.key].filter(Boolean).join(',')}`))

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

  // One line on a desktop (sub-screen review: the header is one ~84px row):
  // where the day stands, then what Next up is. The reason is the button's
  // description (`aria-describedby`, `title`). A phone does not draw it as a
  // line either: each Today tab is one screen at 390x844 (owner, 2026-12-22).
  const status = (
    <>
      {standing}
      {next ? <>{standing && ' · '}<span className="font-semibold">Next up: {next.title}</span></> : isToday && <>{standing && ' · '}You are up to date</>}
    </>
  )
  // One solid button per page: from 6 pm Finish the day is it, and Next up
  // draws as an underlined link beside its "Not now" (owner, Task 6).
  // No step left to ask (What to track): no Finish button, so Next up stays solid.
  const finishing = finishShows(day, new Date()) && finishSteps(data, day).length > 0
  const nextProps = { onClick: act, title: next?.reason || undefined, 'aria-describedby': next?.reason ? 'today-next-why' : undefined }
  const action = (
        <span className="flex flex-wrap items-center gap-3">
          {!phone && habitsOn && due > 0 && <HabitRing done={done} due={due} />}
          <FinishDayButton date={day} />
          {next && (
            <>
              {finishing ? (
                <button type="button" {...nextProps} className="banner-quiet min-h-11 px-1 font-semibold underline underline-offset-4">
                  {next.action.label}
                </button>
              ) : (
                <Button variant="primary" size="lg" {...nextProps}>{next.action.label}</Button>
              )}
              {next.reason && <span id="today-next-why" className="sr-only">{next.reason}</span>}
              {/* A quiet link, not a second white button (`.banner-quiet`). */}
              <button type="button" onClick={notNow} className="banner-quiet min-h-11 px-1 font-semibold underline underline-offset-4">
                Not now
              </button>
            </>
          )}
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

  // `mb-0` inline (a phone): the page's own gap is the space under it.
  return <PageHeaderSlot title={dateLabel} status={status} action={action} className="mb-0" />
}

/** "3 of 8 habits" as a ring on the header. The words are the figure; the
 *  ring repeats them, so it is `aria-hidden`. Strokes are the header's own
 *  text colour, the track a quarter of it. */
function HabitRing({ done, due }: { done: number; due: number }) {
  // 56px, down from 72: the ring set the header's height once the status was
  // one line (72 + the banner's 28px padding = 100px).
  const R = 24
  const C = 2 * Math.PI * R
  return (
    <span className="relative grid size-14 shrink-0 place-items-center">
      <svg width="56" height="56" viewBox="0 0 56 56" aria-hidden className="absolute inset-0">
        <circle cx="28" cy="28" r={R} fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="5" />
        <circle
          cx="28" cy="28" r={R} fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round"
          strokeDasharray={C} strokeDashoffset={C * (1 - done / due)} transform="rotate(-90 28 28)"
        />
      </svg>
      <span className="relative text-center text-label leading-tight font-semibold tabular-nums">
        {done} of {due}<span className="block font-normal">habits</span>
      </span>
    </span>
  )
}
