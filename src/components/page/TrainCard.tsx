import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'

/**
 * THE TRAINING PAGES' FRAME, round two (Strength, Cardio, Pickleball,
 * Coaching): one logging card, and where you stand beside or below it.
 *
 * Owns: the page grid (`TrainGrid`), a card (`TrainCard`), and the "more"
 * link's look (`RevealLink`; its open state is `useReveal.ts`).
 * Does NOT own the fields (`PlusMinus.tsx`, `Effort.tsx`) or any page's data.
 *
 * The grid asks its own WRAPPER how wide it is, not the window: the header
 * and the gutters are the shell's, and a container query on the element that
 * declares the container never matches (CLAUDE.md, three times).
 */
export function TrainGrid({ main, aside, below, wideAside }: { main: ReactNode; aside?: ReactNode; below?: ReactNode; wideAside?: boolean }) {
  return (
    <div className="page-shell page-enter shell-fluid @container/train mx-auto w-full">
      {/* `wideAside`: History's editor panel (about 470px in the mockup), so a
          Strength set editor fits without scrolling inside the panel. */}
      <div className={cn('grid grid-cols-[minmax(0,1fr)] gap-5', aside && (wideAside
        ? '@min-[52rem]/train:grid-cols-[minmax(0,1fr)_minmax(18rem,30rem)]'
        : '@min-[52rem]/train:grid-cols-[minmax(0,1fr)_minmax(18rem,22rem)]'))}>
        {/* `min-w-0` on both, or a wide child widens the track (the implicit
            track trap in CLAUDE.md). */}
        <div className="flex min-w-0 flex-col gap-5">{main}</div>
        {aside && <div className="flex min-w-0 flex-col gap-5">{aside}</div>}
        {below && <div className={cn('flex min-w-0 flex-col gap-5', aside && '@min-[52rem]/train:col-span-2')}>{below}</div>}
      </div>
    </div>
  )
}

/** A card: no border, no shadow, one h2. `right` is quiet text or one link. */
export function TrainCard({ title, right, children, className, id }: {
  title: ReactNode
  right?: ReactNode
  children: ReactNode
  className?: string
  id?: string
}) {
  return (
    <section id={id} className={cn('min-w-0 rounded-card bg-card p-6', className)}>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-heading font-bold text-fg-1">{title}</h2>
        {right && <div className="text-body text-fg-2">{right}</div>}
      </div>
      {children}
    </section>
  )
}

/** Section-colored text, no box, a 44px target. For "more" and history links. */
export function RevealLink({ className, children, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" {...rest}
      className={cn('inline-flex min-h-11 items-center text-left text-body font-semibold text-sec-text hover:underline', className)}>
      {children}
    </button>
  )
}
