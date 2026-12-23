import { useEffect } from 'react'
import { hrefFor } from '../../lib/deepLink'
import { useStickyState } from '../../lib/useStickyState'
import { PROGRAM_PICKS, PROGRAM_PICK_KEY, TRAIN, isTrainView, rememberTrain, type TrainKind } from './training'
import type { ViewId } from './viewChrome'

/**
 * BODY'S ROW OF TRAINING BUTTONS, desktop, under the colored header (round two
 * redesign, step 3b). Data and the remembered choice: `training.ts`.
 *
 * Shown on a training page, on Coaching, and on History and Guides (where
 * the far-end link of the page you are on draws selected), with History and
 * Guides at the far end. On Pickleball and Coaching it
 * adds a Coaching link: the brief keeps coaching "one link away" from
 * Pickleball rather than a peer tab.
 *
 * Real links in a `nav`, so Ctrl-click opens a tab and the a11y gate finds
 * each by its exact name. The current one is filled with the section color;
 * the rest are card pills.
 */
export function TrainRow({ view, onNavigate }: { view: ViewId; onNavigate: (id: ViewId) => void }) {
  const [pick, setPick] = useStickyState<(typeof PROGRAM_PICKS)[number]>(PROGRAM_PICK_KEY, 'hyper12', PROGRAM_PICKS)
  const current = TRAIN.find((t) => t.view === view && (!t.pick || t.pick === pick))

  // Arriving on a training page by any door counts as choosing it.
  useEffect(() => {
    if (current) rememberTrain(current.id)
  }, [current])

  if (!isTrainView(view) && view !== 'coaching' && view !== 'history' && view !== 'guides') return null
  const items: (TrainKind | { id: 'coaching'; label: string; view: ViewId })[] =
    view === 'pickleball' || view === 'coaching' ? [...TRAIN, { id: 'coaching', label: 'Coaching', view: 'coaching' }] : TRAIN

  return (
    <nav aria-label="Training" className="shell-fluid mx-auto mt-4 flex w-full flex-wrap gap-2">
      {items.map((t) => {
        const active = t.id === 'coaching' ? view === 'coaching' : current?.id === t.id
        return (
          <a
            key={t.id}
            href={hrefFor(t.view)}
            aria-current={active ? 'page' : undefined}
            onClick={(e) => {
              if ('pick' in t && t.pick) setPick(t.pick)
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
              e.preventDefault()
              if (t.id !== 'coaching') rememberTrain(t.id)
              onNavigate(t.view)
            }}
            className={`inline-flex min-h-11 items-center rounded-pill px-4 font-medium whitespace-nowrap transition-colors ${
              active ? 'bg-sec-fill text-sec-on-fill' : 'bg-card text-fg-1 shadow-[inset_0_0_0_1px_var(--color-line)] hover:bg-sec-soft hover:text-sec-text'
            }`}
          >
            {t.label}
          </a>
        )
      })}
      {/* Round two 8.6: every sport's past sessions and every guide, one
          page each (`views/History.tsx`, `views/Guides.tsx`). Text links at
          the far end: they leave training rather than pick a kind of it. */}
      <span className="ml-auto flex gap-4">
        {(['history', 'guides'] as const).map((v) => (
          <a key={v} href={hrefFor(v)} aria-current={view === v ? 'page' : undefined}
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
              e.preventDefault()
              onNavigate(v)
            }}
            className={`inline-flex min-h-11 items-center font-semibold whitespace-nowrap ${
              view === v ? 'rounded-pill bg-sec-fill px-4 text-sec-on-fill' : 'px-2 text-sec-text underline-offset-2 hover:underline'
            }`}>
            {v === 'history' ? 'History' : 'Guides'}
          </a>
        ))}
      </span>
    </nav>
  )
}
