import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { CaretDown } from '@/components/icons'
import { Icon } from '@/components/Icon'
import { cn } from '../../lib/cn'

/**
 * THE disclosure row: the one way a page opens more of itself in place
 * (sub-screen review, shared fix 3). Owns the row, the open state, and moving
 * focus into what it opened. Does NOT own what it opens, or where it sits.
 *
 * Full width of its column, white, 56px tall, card corners; the label on the
 * left, an optional quiet count under it ("26 panels"), and "Show" or "Hide"
 * with a chevron on the right. It replaced two components: `MoreLink` (plain
 * section-color text on the gray page, which the review found "easy to miss")
 * and the old quiet `DisclosureRow` (a ▸ and grey text above a rule).
 *
 * "Show" and "Hide" are `aria-hidden`: `aria-expanded` already says the state,
 * and leaving them out of the name keeps the name the label (plus the count),
 * which is what tests and the a11y gate look a row up by. It carries
 * `aria-expanded`, so `npm run a11y`'s `openFolds()` opens it before a scan.
 */
export function DisclosureRow({ label, count, children, className, open: openProp, onOpenChange }: {
  label: ReactNode
  /** A quiet note under the label, such as "26 panels". */
  count?: ReactNode
  children: ReactNode
  className?: string
  /** Drive it from the parent, when another control on the page opens it too. */
  open?: boolean
  onOpenChange?: (open: boolean) => void
}) {
  const [openState, setOpenState] = useState(false)
  const open = openProp ?? openState
  const id = useId()
  const panel = useRef<HTMLDivElement>(null)
  // Focus moves in only after a person opened it, never on a page that loads
  // with the row already open (that would steal focus on arrival).
  const toggled = useRef(false)
  useEffect(() => {
    if (!open || !toggled.current) return
    toggled.current = false
    panel.current?.querySelector<HTMLElement>('input, select, textarea, button, a[href], [tabindex="0"]')?.focus()
  }, [open])
  const toggle = () => {
    toggled.current = true
    setOpenState(!open)
    onOpenChange?.(!open)
  }
  return (
    <div className={className}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={toggle}
        className="flex min-h-14 w-full items-center gap-3 rounded-card bg-card px-5 py-2 text-left transition-colors hover:bg-ink-1"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-body font-semibold text-fg-1">{label}</span>
          {count != null && <span className="block text-label text-fg-2">{count}</span>}
        </span>
        <span aria-hidden="true" className="inline-flex shrink-0 items-center gap-1.5 text-body font-semibold text-sec-text">
          {open ? 'Hide' : 'Show'}
          <Icon as={CaretDown} size="sm" className={cn('transition-transform', open && 'rotate-180')} />
        </span>
      </button>
      {open && <div id={id} ref={panel} className="collapse-in mt-3 space-y-3">{children}</div>}
    </div>
  )
}
