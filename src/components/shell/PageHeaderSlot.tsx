import type { ReactNode } from 'react'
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
export function PageHeaderSlot({ status, action }: { status?: ReactNode; action?: ReactNode }) {
  const slot = useHeaderSlot()
  if (!status && !action) return null
  const body = (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      {status && <p className="min-w-0 flex-1 text-body">{status}</p>}
      {action && <div className="banner-action shrink-0">{action}</div>}
    </div>
  )
  return slot ? createPortal(body, slot) : <div className="mb-4 text-fg-1">{body}</div>
}
