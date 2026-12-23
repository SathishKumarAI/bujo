import type { ReactNode } from 'react'

/**
 * A TAB'S PANELS, AS A TWO-COLUMN GRID OF CARDS.
 *
 * WHAT THIS FILE OWNS: how a set of panels is laid out.
 * WHAT IT DOES NOT OWN: the cards, or which cards there are.
 *
 * It was a carousel: one card at a time in a snap scroller, with previous and
 * next arrows, a "1 of 9" count, a horizontal scroll bar and 10px dots. The
 * sub-screen review (2026-12-22, shared fix 4) measured the cost: seeing two
 * panels took two clicks and they could never be compared. So every panel of
 * the selected tab is on screen, two columns where the column is wide enough
 * (40rem of container), one below that.
 *
 * Still a labelled `role="group"` with one child per card, so
 * `scripts/a11y-panels.mjs` counts the cards the same way; it has no "Next
 * card" button to press any more, so its stepping loop ends at once.
 *
 * Two divs on purpose: an element cannot query itself, so the container is
 * the outer one and the grid the inner one. The phone column is spelled out
 * (`minmax(0,1fr)`), or a wide chart sizes the implicit track and the page
 * scrolls sideways (CLAUDE.md, "the implicit track").
 */
export function CardDeck({ items, label }: {
  /** One entry per card. */
  items: { key: string; title: string; node: ReactNode }[]
  /** Names the group for assistive tech: "Patterns cards". */
  label: string
}) {
  return (
    <div className="@container/deck min-w-0">
      <div role="group" aria-label={label} className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 @min-[40rem]/deck:grid-cols-2">
        {items.map((c) => <div key={c.key} className="deck-item min-w-0">{c.node}</div>)}
      </div>
    </div>
  )
}
