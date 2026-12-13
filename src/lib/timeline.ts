import type { ReactNode } from 'react'
import { prettyMonth } from './date'

/** One group of a `ui/timeline`: a sticky label, a caption, the records. */
export interface TimelineGroup {
  id: string
  /** The sticky label: "December 2026", "Week 48". */
  label: string
  /** A caption under the label: "3 sessions". */
  caption?: string
  /** The group's records, each an `<li>` (`PanelCard` is one); they land in a `<ul>`. */
  items: ReactNode
}

/**
 * Dated records, newest first, into one group per month: the label is the
 * month, the caption counts the records ("3 sessions"), each record drawn
 * by `render`. Every history list in the app groups the same way, so the
 * grouping lives here once rather than in each `History.tsx`.
 */
export function byMonth<T extends { date: string }>(items: T[], noun: string, render: (item: T) => ReactNode): TimelineGroup[] {
  const groups: Array<TimelineGroup & { items: ReactNode[] }> = []
  for (const item of items) {
    const ym = item.date.slice(0, 7)
    let g = groups[groups.length - 1]
    if (!g || g.id !== ym) { g = { id: ym, label: prettyMonth(ym), items: [] }; groups.push(g) }
    g.items.push(render(item))
  }
  for (const g of groups) g.caption = `${g.items.length} ${noun}${g.items.length === 1 ? '' : 's'}`
  return groups
}
