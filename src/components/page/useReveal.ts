import { useId, useRef, useState } from 'react'

const FOCUSABLE = 'input, select, textarea, button, a[href]'

/**
 * A link that opens extra fields IN PLACE, under the same card, and moves
 * focus to the first one (round two brief §6, "More links"). The trigger and
 * the panel are apart because the link sits in the button row and the fields
 * open under it: spread `button` on a `RevealLink` (`TrainCard.tsx`) and
 * `panel` on the fields' wrapper.
 */
export function useReveal(initial = false) {
  const [open, setOpen] = useState(initial)
  const id = useId()
  const ref = useRef<HTMLDivElement>(null)
  const toggle = () => {
    const next = !open
    setOpen(next)
    if (next) requestAnimationFrame(() => ref.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus())
  }
  return { open, setOpen, button: { 'aria-expanded': open, 'aria-controls': id, onClick: toggle }, panel: { id, ref } }
}
