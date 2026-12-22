import { useEffect, useId, useRef, useState, type ReactNode } from 'react'

/**
 * A "more" LINK that opens extra fields in place (round two brief, section 6).
 *
 * Owns: the link, the open state, and moving focus to the first control in
 * what it opened. Does NOT own what it opens, or where on the page it sits.
 *
 * A link, not a fold: section color text, no box, 44px tall. It carries
 * `aria-expanded`, so `npm run a11y`'s `openFolds()` opens it before a scan
 * (a raw `<details>` would be invisible to the gate).
 */
export function MoreLink({ label, openLabel, children, className = '', open: openProp, onOpenChange }: {
  label: ReactNode
  /** What the link says while open. Defaults to `label`. */
  openLabel?: ReactNode
  children: ReactNode
  className?: string
  /** Drive it from the parent, when another control on the page opens it too. */
  open?: boolean
  onOpenChange?: (open: boolean) => void
}) {
  const [openState, setOpenState] = useState(false)
  const open = openProp ?? openState
  const setOpen = (next: boolean) => { setOpenState(next); onOpenChange?.(next) }
  const id = useId()
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    panel.current?.querySelector<HTMLElement>('input, select, textarea, button, a[href]')?.focus()
  }, [open])
  return (
    <div className={className}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
        className="inline-flex min-h-11 items-center text-left text-body font-semibold text-sec-text underline-offset-4 hover:underline"
      >
        {open ? openLabel ?? label : label}
      </button>
      {open && <div id={id} ref={panel} className="mt-2 space-y-3">{children}</div>}
    </div>
  )
}
