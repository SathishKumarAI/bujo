import { Card } from '../ui'

/**
 * "<year> in books": finished, pages and pace (round two, "Mind: Reading"),
 * and one link to the charts, the streak and the yearly goal.
 *
 * Owns the card. Pace is a word on a chip ("Behind goal"), never the chip's
 * color alone. Without a goal or a pace there is no chip.
 */
export function YearCard({
  year,
  finished,
  goal,
  pages,
  projected,
  moreOpen,
  onMore,
}: {
  year: string
  finished: number
  goal: number
  /** Pages read, across every book. */
  pages: number
  /** Books this pace lands on by year end; `null` with no pace yet. */
  projected: number | null
  moreOpen: boolean
  onMore: () => void
}) {
  const pace = goal > 0 && projected != null ? (projected >= goal ? 'On pace for goal' : 'Behind goal') : null
  return (
    <Card title={`${year} in books`} hideInfo>
      <dl className="flex flex-wrap gap-x-10 gap-y-3">
        <div>
          <dd className="num text-display font-bold text-fg-1">{finished}</dd>
          <dt className="text-body text-fg-2">{goal > 0 ? `of ${goal} finished` : 'finished'}</dt>
        </div>
        <div>
          <dd className="num text-display font-bold text-fg-1">{pages.toLocaleString()}</dd>
          <dt className="text-body text-fg-2">pages</dt>
        </div>
      </dl>
      {pace && <p className="mt-3 inline-block rounded-pill bg-sec-soft px-3 py-1 text-label text-sec-text">{pace}</p>}
      <button
        type="button"
        aria-expanded={moreOpen}
        aria-controls="reading-more"
        onClick={onMore}
        className="mt-3 block min-h-11 text-body font-medium text-sec-text hover:underline"
      >
        Charts, reading streak and goal
      </button>
    </Card>
  )
}
