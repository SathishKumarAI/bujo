import { useEffect, useRef, useState, type ComponentProps } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Check } from '@/components/icons'
import { Icon } from '@/components/Icon'
import { Button } from './button'

/**
 * A button that shows its own outcome: tap, a ring while the handler runs, a
 * check that pops in when it is done, then back to rest. Aceternity UI's
 * Stateful Button, drawn with the app's `Button` and tokens (no gradient, no
 * hard-coded colour). The receipt the Log actions never had on the button
 * itself: the form cleared and a toast appeared elsewhere, and on a phone
 * the toast is under the thumb.
 *
 * This file imports `motion`; `./stateful.tsx` is the lazy door every call
 * site uses, so the package stays off the eager path (COD-653).
 *
 * `onClick` may return a promise; a sync handler is awaited as resolved, and
 * the done state still shows for `holdMs` so a 2ms save reads as a save.
 */
export default function StatefulButtonImpl({
  onClick,
  children,
  holdMs = 1200,
  ...props
}: Omit<ComponentProps<typeof Button>, 'onClick'> & {
  /** Return `false` when nothing was saved (a validation bail): the button
   *  goes back to rest with no check, so the receipt never lies. */
  onClick: () => void | boolean | Promise<void | boolean>
  /** How long the check stays before the label returns to rest. */
  holdMs?: number
}) {
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle')
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  async function run() {
    if (state !== 'idle') return
    setState('busy')
    let saved: boolean
    try {
      saved = (await onClick()) !== false
    } catch {
      saved = false
    }
    if (!saved) { setState('idle'); return }
    setState('done')
    timer.current = window.setTimeout(() => setState('idle'), holdMs)
  }

  return (
    <Button {...props} onClick={run} aria-busy={state === 'busy' || undefined} data-state={state}>
      <AnimatePresence mode="popLayout" initial={false}>
        {state === 'busy' && (
          <motion.span
            key="busy"
            aria-hidden
            className="stateful-ring"
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            transition={{ duration: 0.12 /* --dur-quick; motion takes seconds */ }}
          />
        )}
        {state === 'done' && (
          <motion.span
            key="done"
            aria-hidden
            className="inline-flex"
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 500, damping: 28 }}
          >
            <Icon as={Check} size="sm" />
          </motion.span>
        )}
      </AnimatePresence>
      <motion.span layout="position">{children}</motion.span>
      {/* Said, not only drawn: the check is `aria-hidden`, this is the receipt
          a screen reader gets. */}
      <span aria-live="polite" className="sr-only">{state === 'done' ? 'Saved' : ''}</span>
    </Button>
  )
}
