import { useSyncExternalStore, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useHeaderSlot } from './barSlot'

/**
 * A page's own part of the colored header (round two redesign): where things
 * stand, and the one next action, drawn under the title on a desktop.
 *
 * Owns only the placement. On a desktop it portals into `PageHeader`'s slot;
 * where there is no slot (a phone, where `PageHeader` is hidden, and component
 * tests) it draws inline, where the page put it, so nothing is lost.
 *
 * `status` is one short line ("1 task open, 8 habits to go"). `action` is the
 * header's one button, a plain `Button`; `.page-banner .banner-action`
 * (`styles/sections.css`) draws it white with the section's deep color.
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

export function PageHeaderSlot({ status, action }: { status?: ReactNode; action?: ReactNode }) {
  const slot = useHeaderSlot()
  const isWide = useSyncExternalStore(subscribe, wide, () => false)
  if (!status && !action) return null
  const body = (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      {/* A 16rem basis, not `flex-1` alone: beside a wide action (Mindset's
          two buttons) a zero basis squeezed the status to 66px on a phone and
          its words overflowed (CI clipped-text). Now the action wraps below. */}
      {status && <p className="min-w-0 flex-[1_1_16rem] text-body">{status}</p>}
      {action && <div className="banner-action shrink-0">{action}</div>}
    </div>
  )
  return slot && isWide ? createPortal(body, slot) : <div className="mb-4 text-fg-1">{body}</div>
}
