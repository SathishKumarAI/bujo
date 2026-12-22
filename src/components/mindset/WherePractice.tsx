import { Card } from '../ui'
import { categoryCounts, practiceData, type PracticeLog } from '../../lib/mindsetPractice'

/**
 * "Where you practice": the top three categories with their days, and two
 * links, Practice history and All principles (round two, "Mind: Mindset").
 *
 * Owns the card. The 26-week calendar and the full balance chart moved behind
 * Practice history (`PracticeBand`), and the library behind All principles;
 * the view owns which of those is open.
 *
 * Each bar's length is the category's share of the busiest one, and the day
 * count is printed beside it, so the bar is never the only sign of the value.
 */
export function WherePractice({
  log,
  historyOpen,
  libraryOpen,
  onHistory,
  onLibrary,
}: {
  log: PracticeLog
  historyOpen: boolean
  libraryOpen: boolean
  /** Absent on a phone, which draws no charts. */
  onHistory?: () => void
  onLibrary: () => void
}) {
  const top = categoryCounts(log).filter((c) => c.count > 0).sort((a, b) => b.count - a.count).slice(0, 3)
  const days = practiceData(log).length
  const link = 'min-h-11 text-body font-medium text-sec-text hover:underline'

  return (
    <Card
      title="Where you practice"
      right={days > 0 ? <span className="text-label text-fg-2">{days} {days === 1 ? 'day' : 'days'} in all</span> : undefined}
      hideInfo
    >
      {top.length === 0 ? (
        <p className="text-body text-fg-2">Mark a principle practiced and its category shows here.</p>
      ) : (
        <ul className="space-y-3">
          {top.map((c) => (
            <li key={c.name}>
              <div className="flex items-baseline justify-between gap-3 text-body">
                <span className="min-w-0 text-fg-1">{c.name}</span>
                <span className="num shrink-0 text-fg-2">{c.count} {c.count === 1 ? 'day' : 'days'}</span>
              </div>
              <span className="mt-1.5 block h-2.5 rounded-pill bg-ink-2" aria-hidden>
                <span className="block h-full rounded-pill bg-sec-fill" style={{ width: `${Math.round(c.share * 100)}%` }} />
              </span>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-4 flex flex-wrap gap-x-5">
        {onHistory && (
          <button type="button" className={link} aria-expanded={historyOpen} aria-controls="mindset-history" onClick={onHistory}>
            Practice history
          </button>
        )}
        <button type="button" className={link} aria-expanded={libraryOpen} aria-controls="mindset-library" onClick={onLibrary}>
          All principles
        </button>
      </div>
    </Card>
  )
}
