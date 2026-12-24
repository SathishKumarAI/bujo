import { useEffect, useRef } from 'react'
import { Button } from '../ui/button'
import { CYCLE_CAUTION, CYCLE_CAUTION_LINE, CYCLE_CAUTION_RISK } from '../../lib/cycleGuide'
import { CyclePrivacyLine } from './CyclePrivacyLine'

/**
 * THE CAUTION · "Before you use this page".
 *
 * Owns: the notice drawn IN PLACE of the Cycle page until it is accepted, and
 * the one line that stays under the title after. Does not own: when it shows
 * (`views/Cycle.tsx` compares `settings.cycleCaution` with
 * `CYCLE_CAUTION_VERSION`) or the words (`lib/cycleGuide.ts`).
 *
 * It replaces the old first-run welcome. The welcome's privacy promise (on
 * this device only, keep a backup) lives on in `CyclePrivacyLine`, drawn here
 * and under the title, whose popover holds the full text.
 */
export function CautionGate({ onAccept, again = false }: {
  onAccept: () => void
  /** Opened from "Read the full caution": focus the heading, not the button. */
  again?: boolean
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { if (again) heading.current?.focus() }, [again])
  return (
    <section aria-labelledby="cycle-caution-title" className="max-w-[47.5rem] rounded-control border-[3px] border-fg-1 bg-card p-5 sm:p-7">
      <h2 id="cycle-caution-title" ref={heading} tabIndex={-1} className="text-title font-bold text-fg-1 outline-none">
        Before you use this page
      </h2>
      <ul className="mt-3 list-disc space-y-2 pl-6 text-body text-fg-1">
        {CYCLE_CAUTION.map((p) => (
          <li key={p.text}>{p.strong ? <span className="font-bold">{p.text}</span> : p.text}</li>
        ))}
      </ul>
      <p className="mt-4 text-body text-fg-1">{CYCLE_CAUTION_RISK}</p>
      <Button variant="primary" size="lg" onClick={onAccept} className="mt-5">I understand</Button>
      <CyclePrivacyLine />
    </section>
  )
}

/** "Estimates only. Not medical advice. Do not use as birth control." */
export function CautionLine({ onRead }: { onRead?: () => void }) {
  return (
    <p className="flex flex-wrap items-center gap-x-4 gap-y-1 border-l-4 border-fg-1 py-1 pl-4 text-body text-fg-1">
      <span><span className="font-bold">{CYCLE_CAUTION_LINE.strong}</span> {CYCLE_CAUTION_LINE.rest}</span>
      {onRead && (
        <button id="cycle-caution-read" type="button" onClick={onRead} className="inline-flex min-h-11 items-center font-bold text-sec-text underline underline-offset-4">
          Read the full caution
        </button>
      )}
    </p>
  )
}
