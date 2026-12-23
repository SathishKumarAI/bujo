import { useLayoutEffect, useSyncExternalStore, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { setHeaderTitle, useHeaderActionSlot, useHeaderSlot } from './barSlot'
import { cn } from '../../lib/cn'

/**
 * A page's own part of the colored header (round two redesign): where things
 * stand, and the one next action, drawn under the title on a desktop.
 *
 * Owns only the placement. On a desktop it portals into `PageHeader`'s two
 * slots, the status under the title and the action at the right of the row;
 * where there is no slot (a phone, where `PageHeader` is hidden, and component
 * tests) it draws inline, where the page put it, so nothing is lost.
 *
 * `status` is one short line ("1 task open, 8 habits to go"). `action` is the
 * header's one button, a plain `Button`; `.page-banner .banner-action`
 * (`styles/sections.css`) draws it white with the section's deep color.
 * `title`, when given, replaces the page's static title in the one h1
 * (`PageHeader` and `PhoneTopBar` read it). Drawn inline, it is also the
 * first line, so a phone still sees it; the h1 itself stays one per page.
 */
// `PageHeader` is `hidden md:block`, but its slot element still mounts below
// `md`, so a portal there was in the page and invisible: every phone lost the
// status line and the action (found by the Today redesign). Portal only from
// `md` (48rem) up, the same boundary as the header.
const WIDE = '(min-width: 48rem)'
// jsdom has no `matchMedia`: no slot there anyway, so draw inline.
const subscribe = (f: () => void) => {
  const mq = window.matchMedia?.(WIDE)
  mq?.addEventListener('change', f)
  return () => mq?.removeEventListener('change', f)
}
const wide = () => !!window.matchMedia?.(WIDE).matches

/** `className` is for the inline drawing only (a phone): Today drops the
 *  bottom margin there, so its four tabs fit one screen. */
export function PageHeaderSlot({ status, action, title, className }: { status?: ReactNode; action?: ReactNode; title?: string; className?: string }) {
  const slot = useHeaderSlot()
  const actionSlot = useHeaderActionSlot()
  const isWide = useSyncExternalStore(subscribe, wide, () => false)
  // Layout effect: the h1 changes before paint, so "Today" never flashes.
  useLayoutEffect(() => {
    if (!title) return
    setHeaderTitle(title)
    return () => setHeaderTitle(null)
  }, [title])
  const inline = !(slot && actionSlot && isWide)
  if (!status && !action && !(title && inline)) return null
  // In the header since 2026-12-22: the status under the title on the left,
  // the action at the right of the same row (sub-screen review, "Page header").
  if (!inline) {
    return (
      <>
        {status && createPortal(<p className="text-body">{status}</p>, slot!)}
        {action && createPortal(action, actionSlot!)}
      </>
    )
  }
  const body = (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      {title && inline && <p className="basis-full text-heading font-semibold">{title}</p>}
      {/* A 16rem basis, not `flex-1` alone: beside a wide action (Mindset's
          two buttons) a zero basis squeezed the status to 66px on a phone and
          its words overflowed (CI clipped-text). Now the action wraps below. */}
      {status && <p className="min-w-0 flex-[1_1_16rem] text-body">{status}</p>}
      {action && <div className="banner-action shrink-0">{action}</div>}
    </div>
  )
  return <div className={cn('mb-4 text-fg-1', className)}>{body}</div>
}
