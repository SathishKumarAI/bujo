import { Suspense, lazy, type ReactNode } from 'react'

/**
 * A history read down a spine: a sticky label per group on the left (a
 * month, a week), the group's records on the right, a node on the spine for
 * each group, and a line that fills as you scroll. Aceternity UI's Timeline,
 * drawn with the app's tokens; the scroll-driven fill is the part that needs
 * `motion`, so it lives in `./timeline-impl.tsx` behind the lazy door below
 * and this file draws everything else. Until the chunk lands the frame draws
 * with a plain track, same markup, so nothing jumps.
 *
 * Not for a list whose fill already means something: Coaching's twelve-week
 * spine is green up to the last week DONE, and a line that filled with the
 * scroll instead would contradict it. A timeline is for what happened, in
 * order, newest first.
 */
export interface TimelineGroup {
  id: string
  /** The sticky label: "December 2026", "Week 48". */
  label: string
  /** A caption under the label: "3 sessions". */
  caption?: string
  /** The group's records, each an `<li>` (`PanelCard` is one); they land in a `<ul>`. */
  items: ReactNode
}

export function TimelineFrame({ groups, label, line }: {
  groups: TimelineGroup[]
  /** The list's accessible name. */
  label: string
  /** The fill drawn over the track; the lazy implementation passes it. */
  line?: ReactNode
}) {
  return (
    // The spine is a sibling of the list, not a child: axe's `list` rule
    // allows only list items inside a list, and a decorative div among them
    // was one serious violation per theme on the first scan.
    <div className="timeline relative">
      <ol aria-label={label}>
      {groups.map((g) => (
        <li key={g.id} className="relative flex gap-5 pb-6 last:pb-0">
          {/* Sticky under the header, so the month you are reading stays
              named while its sessions scroll past. `--header-h` is what every
              other sticky edge in the app reads. */}
          <div className="sticky top-[calc(var(--header-h)+1rem)] z-10 flex w-32 shrink-0 items-start gap-3 self-start">
            <span aria-hidden className="timeline-node mt-1 size-3 shrink-0 rounded-pill bg-ink-3 ring-4 ring-ink-0" />
            <div className="min-w-0">
              <h3 className="text-label font-medium leading-5 text-fg-1">{g.label}</h3>
              {g.caption && <p className="num text-caption text-fg-2">{g.caption}</p>}
            </div>
          </div>
          <ul className="min-w-0 flex-1 space-y-3">{g.items}</ul>
        </li>
      ))}
      </ol>
      {/* The spine: a quiet track the whole height, the fill on top of it.
          Behind the nodes (`z-10` above) and the cards. */}
      <div aria-hidden className="pointer-events-none absolute top-1 bottom-0 left-[5px] w-0.5 overflow-hidden rounded-pill bg-line">
        {line}
      </div>
    </div>
  )
}

const Impl = lazy(() => import('./timeline-impl'))

export function Timeline(props: { groups: TimelineGroup[]; label: string }) {
  return (
    <Suspense fallback={<TimelineFrame {...props} />}>
      <Impl {...props} />
    </Suspense>
  )
}
