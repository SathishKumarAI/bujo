import { useState } from 'react'
import { DisclosureRow } from '../page/DisclosureRow'
import { Button } from '../ui/button'
import { VideoLink } from '../VideoLink'
import { howToCard, SAFETY_LINE, SAFETY_URL, type HowToCard } from '../../lib/howTo'
import { cn } from '../../lib/cn'

/**
 * "HOW TO DO IT" (Task 13): the same card under an exercise name in workout
 * mode, in the program lists and in the home exercise library.
 *
 * OWNS: the drawing, in the task list's order: Get ready, Do it, Breathe, You
 * should feel it in, Common mistake, Too hard? / Too easy? with Swap, Watch a
 * video, and the safety line as the last line. No picture: no drawings exist,
 * so the space is left out.
 * DOES NOT OWN which lines are approved (`lib/howTo.ts` `howToCard`), or what
 * Swap does (the page's `onSwap`; only Home workout passes one).
 *
 * An exercise with no approved line draws nothing at all.
 */
export function HowToBody({ card, onSwap, className }: { card: HowToCard; onSwap?: (name: string) => void; className?: string }) {
  const swap = (label: string, name: string) => (
    <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <span><span className="font-semibold">{label}</span> {name}</span>
      {onSwap && <Button variant="secondary" size="sm" onClick={() => onSwap(name)}>Swap{' '}<span className="sr-only">for {name}</span></Button>}
    </p>
  )
  return (
    <div className={cn('flex flex-col gap-2 text-body text-fg-1', className)}>
      {card.ready && <p><span className="font-semibold">Get ready.</span> {card.ready}</p>}
      {card.steps.length > 0 && (
        <div>
          <p><span className="font-semibold">Do it.</span></p>
          <ol className="list-inside list-decimal">
            {card.steps.map((s) => <li key={s}>{s}</li>)}
          </ol>
        </div>
      )}
      {card.breathe && <p><span className="font-semibold">Breathe.</span> {card.breathe}</p>}
      {card.feel && <p><span className="font-semibold">You should feel it in.</span> {card.feel}</p>}
      {card.mistake && <p><span className="font-semibold">Common mistake.</span> {card.mistake}</p>}
      {card.easier && swap('Too hard?', card.easier)}
      {card.harder && swap('Too easy?', card.harder)}
      <VideoLink name={card.name} label="Watch a video (opens YouTube)" className="min-h-11" />
      {/* The section link colour, like `VideoLink`: the raw anchor blue fell to
          3.94:1 on the current lift's `bg-sec-soft` (vscode, axe). */}
      <a href={SAFETY_URL} target="_blank" rel="noreferrer" className="text-label text-sec-text underline underline-offset-2">
        {SAFETY_LINE}<span className="sr-only"> (opens the NHS website)</span>
      </a>
    </div>
  )
}

/**
 * The card behind one line, "How to do it", that opens in place. `defaultOpen`
 * on the first set of an exercise the person has never logged. Remount it
 * (`key`) per exercise so that choice is made again for the next one.
 */
export function HowTo({ name, defaultOpen = false, onSwap, className }: {
  name: string
  defaultOpen?: boolean
  onSwap?: (name: string) => void
  className?: string
}) {
  const [open, setOpen] = useState(defaultOpen)
  const card = howToCard(name)
  if (!card) return null
  return (
    <DisclosureRow label="How to do it" open={open} onOpenChange={setOpen} className={className}>
      <HowToBody card={card} onSwap={onSwap} className="px-1" />
    </DisclosureRow>
  )
}
